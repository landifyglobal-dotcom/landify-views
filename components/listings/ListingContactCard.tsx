'use client';

import Link from 'next/link';
import { useEffect, useId, useMemo, useRef, useState, useTransition } from 'react';

import { ReportListingButton } from '@/components/listings/ReportListingButton';
import { ListingAppointmentForm } from '@/components/listings/ListingAppointmentForm';
import { ListingNoticeBox } from '@/components/listings/ListingNoticeBox';
import type { ListingZoneFields } from '@/lib/listing-zones';
import {
  digitsOnlyPhone,
  isContactPhoneRevealed,
  maskContactPhone,
} from '@/lib/contact-phone';
import { buildPosterPublicPath } from '@/lib/poster-public-path';
import { revealListingContact } from '@/lib/listing-contact.client';
import { ensureSecureSession } from '@/lib/security/secure-fetch';
import { TurnstileWidget, type TurnstileHandle } from '@/components/security/TurnstileWidget';
import { TURNSTILE_ACTION_CONTACT_SELLER, TURNSTILE_SITE_KEY } from '@/lib/turnstile';
import { POSTER_TYPE_LABEL, type SampleRoomListing } from '@/lib/sample-room-listings';

type ListingContactCardProps = {
  listing: Pick<
    SampleRoomListing,
    | 'id'
    | 'contactName'
    | 'contactPhone'
    | 'contactAvatarUrl'
    | 'posterType'
    | 'ownerListingCount'
    | 'ownerPublicCode'
    | 'ownerAccountId'
    | 'ownerBrokerLevel'
  > &
    Pick<ListingZoneFields, 'zoneCode' | 'isExpired' | 'isFull'> & {
      listingSource?: 'user' | 'scraped';
    };
  isLoggedIn?: boolean;
  /** Nhúng trong panel bản đồ — padding gọn hơn */
  compact?: boolean;
  className?: string;
};

const PhoneIcon = () => (
  <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0" fill="none" aria-hidden>
    <path
      d="M6.6 2.8 4.9 3.3c-.9.3-1.5 1.1-1.4 2 .4 5.6 5.6 10.8 11.2 11.2.9.1 1.7-.5 2-1.4l.5-1.7a1 1 0 0 0-.6-1.2l-2.6-1a1 1 0 0 0-1.1.3l-.8.9a9 9 0 0 1-4.3-4.3l.9-.8a1 1 0 0 0 .3-1.1l-1-2.6a1 1 0 0 0-1.2-.6Z"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
  </svg>
);

const ChatIcon = () => (
  <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0" fill="none" aria-hidden>
    <path
      d="M4 4.5h12a1.5 1.5 0 0 1 1.5 1.5v6.5A1.5 1.5 0 0 1 16 14h-6.5L6 16.8V14H4a1.5 1.5 0 0 1-1.5-1.5V6A1.5 1.5 0 0 1 4 4.5Z"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
  </svg>
);

const LockIcon = () => (
  <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0" fill="none" aria-hidden>
    <rect x="4" y="9" width="12" height="8" rx="1.8" stroke="currentColor" strokeWidth="1.6" />
    <path d="M7 9V6.5a3 3 0 0 1 6 0V9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

const NOTICE_HIDDEN_KEY = 'landifi-listing-notice-hidden';

/** Nút gọn dùng chung trong card liên hệ (cao 36px, chữ 13px) */
const BTN = 'inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-3 text-[13px] font-semibold transition';

function contactInitials(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') || '?'
  );
}

export function ListingContactCard({
  listing,
  isLoggedIn = false,
  compact = false,
  className = '',
}: ListingContactCardProps) {
  // API công khai đã che số → số đầy đủ lấy qua POST /listings/:id/contact (đăng nhập + Turnstile).
  // Số không che sẵn trong props (vd. chủ tin xem tin của mình) thì dùng luôn.
  const canRevealPhone = isLoggedIn && Boolean(listing.contactPhone);
  // Tin cào web không có chủ thật; tin hết hạn / hết phòng không còn gì để xem
  const canBook = listing.listingSource !== 'scraped' && !listing.isExpired && !listing.isFull;
  const preRevealed = isContactPhoneRevealed(listing.contactPhone) ? listing.contactPhone : null;
  const [revealed, setRevealed] = useState<{ phone: string | null; zalo: string | null } | null>(
    preRevealed ? { phone: preRevealed, zalo: null } : null,
  );
  const [phoneRevealed, setPhoneRevealed] = useState(false);
  const [verifying, setVerifying] = useState<null | 'phone' | 'zalo'>(null);
  const [revealError, setRevealError] = useState<string | null>(null);
  const [revealPending, startReveal] = useTransition();
  const turnstileRef = useRef<TurnstileHandle>(null);

  useEffect(() => {
    setPhoneRevealed(false);
    setVerifying(null);
    setRevealError(null);
    setRevealed(isContactPhoneRevealed(listing.contactPhone) ? { phone: listing.contactPhone, zalo: null } : null);
  }, [listing.id, listing.contactPhone]);

  const realPhone = revealed?.phone ?? null;
  const displayPhone = phoneRevealed && realPhone ? realPhone : maskContactPhone(listing.contactPhone, false);
  const phoneDigits = realPhone ? digitsOnlyPhone(realPhone) : '';
  const zaloDigits = revealed ? digitsOnlyPhone(revealed.zalo || realPhone || '') : '';

  /** Nhận token Turnstile → gọi API lấy số thật */
  const onTurnstileToken = (token: string | null) => {
    if (!token || !verifying) return;
    const target = verifying;
    setRevealError(null);
    startReveal(async () => {
      const res = await revealListingContact(String(listing.id), token);
      if (!res.ok) {
        setRevealError(res.error);
        if (res.needLogin) setVerifying(null);
        else turnstileRef.current?.reset(); // token đã dùng → lấy token mới
        return;
      }
      setRevealed({ phone: res.phone, zalo: res.zalo });
      setVerifying(null);
      setPhoneRevealed(true);
      if (target === 'zalo') {
        const digits = digitsOnlyPhone(res.zalo || res.phone || '');
        if (digits) window.open(`https://zalo.me/${digits}`, '_blank', 'noopener,noreferrer');
      }
    });
  };

  const requestReveal = (target: 'phone' | 'zalo') => {
    if (revealed) {
      if (target === 'phone') setPhoneRevealed((v) => !v);
      return;
    }
    setRevealError(null);
    setVerifying(target);
    // Bắt tay kênh mã hoá song song lúc người dùng làm Turnstile → lúc gọi API không phải chờ
    void ensureSecureSession().catch(() => undefined);
  };

  const posterHref = useMemo(
    () =>
      buildPosterPublicPath({
        publicCode: listing.ownerPublicCode,
        accountId: listing.ownerAccountId,
      }),
    [listing.ownerAccountId, listing.ownerPublicCode],
  );
  const hasPosterPage =
    Boolean(listing.ownerPublicCode) ||
    (listing.ownerAccountId != null && Number(listing.ownerAccountId) > 0);

  // Lưu ý an toàn: người xem đã đọc có thể thu gọn; nhớ lựa chọn trên trình duyệt cho mọi tin
  const noticeId = useId();
  const [noticeHidden, setNoticeHidden] = useState(false);
  useEffect(() => {
    try {
      setNoticeHidden(window.localStorage.getItem(NOTICE_HIDDEN_KEY) === '1');
    } catch {
      // ignore
    }
  }, []);
  const toggleNotice = () => {
    setNoticeHidden((v) => {
      const next = !v;
      try {
        if (next) window.localStorage.setItem(NOTICE_HIDDEN_KEY, '1');
        else window.localStorage.removeItem(NOTICE_HIDDEN_KEY);
      } catch {
        // ignore
      }
      return next;
    });
  };

  const avatarSize = compact ? 'h-12 w-12' : 'h-14 w-14';
  const shellClass = compact
    ? 'rounded-2xl border border-slate-200 bg-white p-3 shadow-[0_2px_12px_rgba(15,23,42,0.04)]'
    : 'rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_2px_14px_rgba(15,23,42,0.06)] sm:p-5';

  const avatarNode = listing.contactAvatarUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={listing.contactAvatarUrl}
      alt={listing.contactName}
      className="h-full w-full object-cover"
    />
  ) : (
    <span
      className={`flex h-full w-full items-center justify-center font-bold text-white ${
        compact ? 'text-xs' : 'text-sm'
      }`}
    >
      {contactInitials(listing.contactName)}
    </span>
  );

  return (
    <div className={`${shellClass} ${className}`.trim()}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-3">
          {hasPosterPage ? (
            <Link
              href={posterHref}
              className={`relative ${avatarSize} shrink-0 overflow-hidden rounded-full border border-slate-200 bg-[#115E59] shadow-sm transition hover:ring-2 hover:ring-[#115E59]/35`}
              aria-label={`Xem tin đăng của ${listing.contactName}`}
            >
              {avatarNode}
            </Link>
          ) : (
            <div
              className={`relative ${avatarSize} shrink-0 overflow-hidden rounded-full border border-slate-200 bg-[#115E59] shadow-sm`}
            >
              {avatarNode}
            </div>
          )}
          <div className="min-w-0">
            <p className="detail-eyebrow">Liên hệ người đăng</p>
            {hasPosterPage ? (
              <Link
                href={posterHref}
                className={`mt-0.5 line-clamp-2 font-display leading-snug font-bold text-slate-900 transition hover:text-[#115E59] ${
                  compact ? 'text-[15px]' : 'text-base'
                }`}
              >
                {listing.contactName}
              </Link>
            ) : (
              <p
                className={`mt-0.5 line-clamp-2 font-display leading-snug font-bold text-slate-900 ${
                  compact ? 'text-[15px]' : 'text-base'
                }`}
              >
                {listing.contactName}
              </p>
            )}
            {/* Môi giới đã xác thực: huy hiệu thay cho dòng vai trò để không lặp chữ "Môi giới" */}
            {!listing.ownerBrokerLevel ? (
              <p className={`text-slate-600 ${compact ? 'mt-0.5 text-xs' : 'mt-0.5 text-sm'}`}>
                {POSTER_TYPE_LABEL[listing.posterType]}
              </p>
            ) : null}
            {listing.ownerBrokerLevel ? (
              <p
                className={`mt-1.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  listing.ownerBrokerLevel >= 2 ? 'bg-indigo-100 text-indigo-800' : 'bg-emerald-100 text-emerald-800'
                }`}
                title={
                  listing.ownerBrokerLevel >= 2
                    ? 'Đã xác thực CCCD và chứng chỉ hành nghề môi giới bất động sản'
                    : 'Đã xác thực căn cước công dân'
                }
              >
                ✓ {listing.ownerBrokerLevel >= 2 ? 'Môi giới chuyên nghiệp' : 'Môi giới'}
              </p>
            ) : null}
          </div>
        </div>
        {hasPosterPage ? (
          <Link
            href={posterHref}
            className="shrink-0 rounded-xl px-1.5 py-0.5 text-right transition hover:bg-[#CCFBF1]"
            title="Xem tất cả tin của người đăng"
          >
            <span className="block text-lg font-bold tabular-nums text-[#115E59]">
              {Math.max(1, Number(listing.ownerListingCount) || 1)}
            </span>
            <span className="block text-[10px] font-semibold text-[#115E59]/80 underline-offset-2 hover:underline">
              tin đăng →
            </span>
          </Link>
        ) : (
          <p className="shrink-0 text-right">
            <span className="block text-lg font-bold tabular-nums text-[#115E59]">
              {Math.max(1, Number(listing.ownerListingCount) || 1)}
            </span>
            <span className="block text-[10px] font-medium text-slate-400">tin đăng</span>
          </p>
        )}
      </div>

      {canRevealPhone ? (
        <div className={`flex gap-2 ${compact ? 'mt-3' : 'mt-4'}`}>
          <div className="flex h-9 min-w-0 flex-1 overflow-hidden rounded-lg bg-[#115E59] shadow-sm">
            <a
              href={phoneRevealed && phoneDigits ? `tel:${phoneDigits}` : undefined}
              onClick={(e) => {
                if (!phoneRevealed) e.preventDefault();
              }}
              className={`flex min-w-0 flex-1 items-center justify-center gap-1.5 px-2.5 text-[13px] font-semibold text-white tabular-nums transition hover:brightness-110 ${
                phoneRevealed ? 'cursor-pointer' : 'cursor-default'
              }`}
              aria-label={phoneRevealed ? `Gọi ${displayPhone}` : 'Số điện thoại đang ẩn'}
            >
              <PhoneIcon />
              <span className="truncate">{displayPhone}</span>
            </a>
            <button
              type="button"
              onClick={() => requestReveal('phone')}
              disabled={revealPending}
              className="flex w-9 shrink-0 items-center justify-center border-l border-white/20 text-white transition hover:bg-white/10"
              aria-label={phoneRevealed ? 'Ẩn số điện thoại' : 'Hiện số điện thoại'}
              title={phoneRevealed ? 'Ẩn số' : 'Hiện số'}
            >
              {phoneRevealed ? (
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden>
                  <path
                    d="M3 3l18 18"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                  />
                  <path
                    d="M10.5 10.6a2.5 2.5 0 003.5 3.5M9.5 5.6A10.5 10.5 0 0112 5.25c4.8 0 8.9 3.1 10.5 7.25a11.4 11.4 0 01-2.1 3.5M6.2 6.4C4.4 7.7 3 9.5 2.1 11.7c1.6 4.15 5.7 7.25 10.5 7.25 1.3 0 2.5-.2 3.7-.6"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden>
                  <path
                    d="M2.1 12C3.7 7.85 7.8 4.75 12.6 4.75S21.5 7.85 23.1 12c-1.6 4.15-5.7 7.25-10.5 7.25S3.7 16.15 2.1 12Z"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinejoin="round"
                  />
                  <circle cx="12.6" cy="12" r="2.6" stroke="currentColor" strokeWidth="1.7" />
                </svg>
              )}
            </button>
          </div>
          <a
            href={zaloDigits ? `https://zalo.me/${zaloDigits}` : undefined}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => {
              if (!zaloDigits) {
                e.preventDefault();
                requestReveal('zalo');
              }
            }}
            className={`${BTN} shrink-0 cursor-pointer border border-slate-200 bg-white text-slate-800 hover:border-[#0068FF]/40 hover:bg-[#F0F6FF] hover:text-[#0068FF]`}
            title="Nhắn tin qua Zalo"
          >
            <ChatIcon />
            Zalo
          </a>
        </div>
      ) : (
        <div className={`flex gap-2 ${compact ? 'mt-3' : 'mt-4'}`}>
          <p className="flex h-9 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg bg-slate-100 px-2.5 text-[13px] font-bold tracking-wide text-slate-700 tabular-nums">
            <PhoneIcon />
            <span className="truncate">{displayPhone || maskContactPhone(listing.contactPhone, false)}</span>
          </p>
          <Link
            href="/login"
            className={`${BTN} shrink-0 bg-[#115E59] text-white shadow-sm hover:brightness-110`}
            title="Đăng nhập để xem số điện thoại và nhắn Zalo"
          >
            <LockIcon />
            Đăng nhập
          </Link>
        </div>
      )}

      {canRevealPhone && verifying ? (
        <div className="mt-3 rounded-xl border border-teal-100 bg-[#F0FDFA] p-3">
          <p className="mb-2 text-xs font-medium text-[#115E59]">
            {revealPending ? 'Đang lấy số liên hệ…' : 'Xác minh bạn không phải robot để xem số liên hệ'}
          </p>
          <TurnstileWidget
            ref={turnstileRef}
            siteKey={TURNSTILE_SITE_KEY}
            action={TURNSTILE_ACTION_CONTACT_SELLER}
            onToken={onTurnstileToken}
          />
          <button
            type="button"
            onClick={() => setVerifying(null)}
            className="mt-1 text-xs font-semibold text-slate-500 hover:underline"
          >
            Huỷ
          </button>
        </div>
      ) : null}
      {revealError ? <p className="mt-2 text-xs font-medium text-rose-600">{revealError}</p> : null}

      {canBook ? (
        <ListingAppointmentForm
          listingId={String(listing.id)}
          zoneCode={listing.zoneCode}
          isLoggedIn={isLoggedIn}
        />
      ) : null}

      <div className={`border-t border-slate-100 ${compact ? 'mt-3 pt-3' : 'mt-4 pt-3'}`}>
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={toggleNotice}
            aria-expanded={!noticeHidden}
            aria-controls={noticeId}
            className="group inline-flex min-w-0 items-center gap-1.5 rounded-md py-1 text-[12px] font-semibold text-amber-800 transition hover:text-amber-900"
            title={noticeHidden ? 'Hiện lưu ý an toàn' : 'Ẩn lưu ý an toàn'}
          >
            <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0 text-amber-500" fill="none" aria-hidden>
              <path
                d="M10 3.2 17.4 16a.9.9 0 0 1-.8 1.4H3.4a.9.9 0 0 1-.8-1.4L10 3.2Z"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              <path d="M10 8.2v3.6M10 14.4v.1" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <span className="truncate">Lưu ý an toàn khi thuê</span>
            <span className="shrink-0 text-[11px] font-medium text-slate-400 group-hover:text-slate-500">
              {noticeHidden ? 'Hiện' : 'Ẩn'}
            </span>
            <svg
              viewBox="0 0 20 20"
              className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition ${noticeHidden ? '' : 'rotate-180'}`}
              fill="none"
              aria-hidden
            >
              <path d="m5.5 8 4.5 4.5L14.5 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
          {/* Thu gọn vẫn giữ lối báo cáo tin — hành động an toàn không nên bị ẩn theo */}
          {noticeHidden ? (
            <span className="shrink-0 text-[11px]">
              <ReportListingButton
                listingId={listing.id}
                isLoggedIn={isLoggedIn}
                variant="text-emphasis"
                label="Báo cáo tin"
              />
            </span>
          ) : null}
        </div>
        <div id={noticeId} hidden={noticeHidden} className="mt-2 space-y-3">
          <ListingNoticeBox>
            <span className="font-semibold">Lưu ý:</span> Chỉ đặt cọc khi xác định được chủ nhà và có
            thỏa thuận biên nhận rõ ràng. Kiểm tra mọi điều khoản và yêu cầu liệt kê tất cả chi phí
            hàng tháng vào hợp đồng.{' '}
            <Link
              href="/ho-tro"
              className="font-semibold text-amber-800 underline-offset-2 hover:underline"
            >
              Xem thêm
            </Link>
          </ListingNoticeBox>
          <ListingNoticeBox>
            Mọi thông tin liên quan đến tin đăng này chỉ mang tính chất tham khảo. Nếu bạn thấy rằng tin
            đăng này không đúng hoặc có dấu hiệu lừa đảo, hãy{' '}
            <ReportListingButton
              listingId={listing.id}
              isLoggedIn={isLoggedIn}
              variant="text-emphasis"
              label="Báo cáo tin này"
            />
            .
          </ListingNoticeBox>
        </div>
      </div>
    </div>
  );
}
