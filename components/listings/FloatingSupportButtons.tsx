'use client';

import { SearchAlertIcon } from '@/components/icons/SearchAlertIcon';
import { SearchAlertModal } from '@/components/listings/SearchAlertModal';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  loadPublicSiteContactCached,
  PUBLIC_SITE_CONTACT_FALLBACK,
  type PublicSiteContact,
} from '@/lib/public-site-settings';

/** Link Zalo: ưu tiên Zalo OA cấu hình admin, không có thì zalo.me/<hotline> */
function zaloHref(contact: PublicSiteContact) {
  const configured = contact.zalo.trim();
  if (/^https?:\/\//i.test(configured)) return configured;
  const digits = contact.hotline.replace(/[^\d+]/g, '').replace(/^\+84/, '0').replace(/\D/g, '');
  return digits ? `https://zalo.me/${digits}` : '';
}

/** Trang không hiện nút nổi: bản đồ (đã có panel Tìm trọ + Zalo trong menu tài khoản), trang bảo trì */
const HIDDEN_PATH_PREFIXES = ['/maps', '/bao-tri'];

/**
 * Nút nổi góc dưới bên phải — mọi trang phía khách (layout (marketing)) trừ /maps:
 * - Đăng ký tìm trọ → mở modal đăng ký ngay trên trang (chưa đăng nhập → mời đăng nhập, quay lại tự mở modal
 *   nhờ ?timTro=1).
 * - Zalo hỗ trợ → Zalo OA / hotline (ẩn nếu admin chưa cấu hình).
 */
export function FloatingSupportButtons({
  isLoggedIn,
  roomTypeOptions = [],
  amenityGroups = [],
}: {
  isLoggedIn: boolean;
  /** Loại phòng / nhóm tiện nghi cho form đăng ký tìm trọ */
  roomTypeOptions?: string[];
  amenityGroups?: Array<{ id: string; label: string; items: string[] }>;
}) {
  const pathname = usePathname() || '';
  const hidden = HIDDEN_PATH_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  const [contact, setContact] = useState<PublicSiteContact>(PUBLIC_SITE_CONTACT_FALLBACK);
  const [alertOpen, setAlertOpen] = useState(false);

  // Quay lại sau đăng nhập (/tin-dang-tro?timTro=1) → tự mở modal, xoá tham số khỏi URL
  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has('timTro')) return;
    setAlertOpen(true);
    url.searchParams.delete('timTro');
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void loadPublicSiteContactCached().then((next) => {
      if (!cancelled) setContact(next);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const zalo = zaloHref(contact);

  if (hidden) return null;

  const item =
    'group flex items-center justify-end gap-2 focus-visible:outline-none';
  const label =
    'pointer-events-none hidden rounded-full bg-white px-3 py-1.5 text-[12.5px] font-semibold text-slate-800 shadow-md ring-1 ring-slate-200 sm:block sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:group-focus-visible:opacity-100';
  const circle =
    'inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-white shadow-lg ring-2 ring-white transition-transform group-hover:scale-105 group-focus-visible:ring-4 group-focus-visible:ring-teal-200';

  return (
    <div
      className="fixed right-4 z-40 flex flex-col items-end gap-3 sm:right-6"
      style={{ bottom: 'calc(1.25rem + env(safe-area-inset-bottom, 0px))' }}
    >
      <button
        type="button"
        onClick={() => setAlertOpen(true)}
        className={item}
        aria-label="Đăng ký tìm trọ"
        aria-haspopup="dialog"
        title="Đăng ký tìm trọ"
      >
        <span className={label}>Đăng ký tìm trọ</span>
        <span className={`${circle} bg-[#0F766E]`}>
          {/* Cùng icon "Tìm trọ" trên bản đồ /maps */}
          <SearchAlertIcon className="h-6 w-6" strokeWidth={2} />
        </span>
      </button>

      {zalo ? (
        <a
          href={zalo}
          target="_blank"
          rel="noopener noreferrer"
          className={item}
          aria-label="Hỗ trợ 24/7"
          title="Hỗ trợ 24/7"
        >
          <span className={label}>Hỗ trợ 24/7</span>
          <span className={`${circle} relative bg-[#0068FF]`}>
            <span className="absolute inset-0 animate-ping rounded-full bg-[#0068FF] opacity-25 motion-reduce:hidden" aria-hidden />
            <span className="relative text-[13px] font-extrabold tracking-tight">Zalo</span>
          </span>
        </a>
      ) : null}

      {alertOpen ? (
        <SearchAlertModal
          isLoggedIn={isLoggedIn}
          onClose={() => setAlertOpen(false)}
          roomTypeOptions={roomTypeOptions}
          amenityGroups={amenityGroups}
        />
      ) : null}
    </div>
  );
}
