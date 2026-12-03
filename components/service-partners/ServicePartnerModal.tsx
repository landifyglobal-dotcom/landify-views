'use client';

import { PartnerAreaMap } from '@/components/service-partners/PartnerAreaMap';
import { cn } from '@/lib/cn';
import {
  categoryLabel,
  formatDate,
  telHref,
  wardName,
  zaloHref,
  type PublicServicePartner,
  type ServiceCategory,
} from '@/lib/service-partners';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

type Tab = 'profile' | 'area';

/**
 * Modal hồ sơ đối tác dịch vụ: ảnh, dịch vụ, giới thiệu, liên hệ + bản đồ khu vực hoạt động
 * (xã/phường phục vụ tô nền vàng). Kích thước cố định; màn nhỏ chia 2 tab Hồ sơ / Khu vực.
 */
export function ServicePartnerModal({
  partner,
  categories,
  onClose,
}: {
  partner: PublicServicePartner;
  categories: ServiceCategory[];
  onClose: () => void;
}) {
  const [mounted, setMounted] = useState(false);
  const [tab, setTab] = useState<Tab>('profile');
  const [photo, setPhoto] = useState(0);
  const [focusWard, setFocusWard] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const photos = partner.storePhotoUrls;

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (photos.length > 1 && e.key === 'ArrowRight') setPhoto((i) => (i + 1) % photos.length);
      if (photos.length > 1 && e.key === 'ArrowLeft') setPhoto((i) => (i - 1 + photos.length) % photos.length);
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose, photos.length]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* trình duyệt chặn clipboard */
    }
  };

  if (!mounted) return null;

  const wards = [...new Set(partner.wardIds)].sort((a, b) => wardName(a).localeCompare(wardName(b), 'vi'));
  const firstCat = categories.find((c) => c.id === partner.categoryIds[0]);

  const profile = (
    <div className="space-y-5 p-4 sm:p-5">
      {/* Ảnh cửa hàng */}
      <div className="space-y-2">
        <div className="relative aspect-[16/10] overflow-hidden rounded-xl bg-gradient-to-br from-teal-50 via-slate-100 to-amber-50">
          {photos.length ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photos[photo]} alt={`${partner.businessName} — ảnh ${photo + 1}`} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-6xl" aria-hidden>
              {firstCat?.icon || '🛠️'}
            </div>
          )}
          {photos.length > 1 ? (
            <>
              <GalleryArrow dir="prev" onClick={() => setPhoto((i) => (i - 1 + photos.length) % photos.length)} />
              <GalleryArrow dir="next" onClick={() => setPhoto((i) => (i + 1) % photos.length)} />
              <span className="absolute bottom-2 right-2 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-semibold text-white tabular-nums">
                {photo + 1}/{photos.length}
              </span>
            </>
          ) : null}
        </div>
        {photos.length > 1 ? (
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {photos.map((src, i) => (
              <button
                key={src}
                type="button"
                onClick={() => setPhoto(i)}
                aria-label={`Xem ảnh ${i + 1}`}
                className={cn(
                  'h-14 w-20 shrink-0 overflow-hidden rounded-lg ring-2 transition',
                  i === photo ? 'ring-teal-600' : 'ring-transparent opacity-70 hover:opacity-100',
                )}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <section>
        <SectionTitle>Dịch vụ cung cấp</SectionTitle>
        <div className="flex flex-wrap gap-1.5">
          {partner.categoryIds.map((id) => (
            <span key={id} className="rounded-full bg-teal-50 px-2.5 py-1 text-[12.5px] font-medium text-teal-800 ring-1 ring-teal-100">
              {categoryLabel(categories, id)}
            </span>
          ))}
        </div>
      </section>

      {partner.description ? (
        <section>
          <SectionTitle>Giới thiệu</SectionTitle>
          <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">{partner.description}</p>
        </section>
      ) : null}

      <section>
        <SectionTitle>Thông tin liên hệ</SectionTitle>
        <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200 px-3 text-sm">
          <InfoRow label="Loại hình" value={partner.partnerTypeLabel || '—'} />
          <InfoRow
            label="Điện thoại"
            value={
              <a href={telHref(partner.phone)} className="font-semibold text-teal-700 hover:underline">
                {partner.phone}
              </a>
            }
          />
          {partner.zalo ? (
            <InfoRow
              label="Zalo"
              value={
                <a href={zaloHref(partner.zalo)} target="_blank" rel="noreferrer" className="font-semibold text-[#0068FF] hover:underline">
                  {partner.zalo}
                </a>
              }
            />
          ) : null}
          {partner.address ? <InfoRow label="Địa chỉ" value={partner.address} /> : null}
          <InfoRow label="Khu vực" value={`${wards.length} xã / phường`} />
        </dl>
      </section>

      <p className="flex gap-2 rounded-xl bg-emerald-50 px-3 py-2.5 text-[12.5px] leading-relaxed text-emerald-900">
        <ShieldIcon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
        <span>
          Hồ sơ và giấy tờ hoạt động đã được LANDIFY kiểm duyệt
          {partner.verifiedAt ? ` (${formatDate(partner.verifiedAt)})` : ''}. Hãy thoả thuận rõ chi phí, thời gian
          trước khi sử dụng dịch vụ.
        </span>
      </p>
    </div>
  );

  const area = (
    <div className="flex h-full min-h-0 flex-col">
      <PartnerAreaMap wardIds={wards} focusWardId={focusWard} className="min-h-[260px] flex-1" />
      <div className="shrink-0 border-t border-slate-100 p-3">
        <p className="mb-2 text-[12px] font-semibold text-slate-600">
          Phục vụ {wards.length} xã / phường <span className="font-normal text-slate-400">· bấm để xem trên bản đồ</span>
        </p>
        <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
          <WardChip active={focusWard == null} onClick={() => setFocusWard(null)}>
            Tất cả
          </WardChip>
          {wards.map((id) => (
            <WardChip key={id} active={focusWard === id} onClick={() => setFocusWard(focusWard === id ? null : id)}>
              {wardName(id)}
            </WardChip>
          ))}
        </div>
      </div>
    </div>
  );

  return createPortal(
    <div className="fixed inset-0 z-[1000] flex items-end justify-center sm:items-center sm:p-4" role="presentation">
      <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-[2px]" onClick={onClose} aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Hồ sơ đối tác ${partner.businessName}`}
        className="relative flex h-[92svh] w-full max-w-5xl flex-col overflow-hidden rounded-t-2xl bg-white text-slate-900 shadow-[0_24px_64px_rgba(15,23,42,0.4)] sm:h-[min(86svh,720px)] sm:rounded-2xl"
      >
        {/* Tiêu đề */}
        <header className="flex shrink-0 items-center gap-3 border-b border-slate-100 px-4 py-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-teal-50 text-2xl">
            {photos[0] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photos[0]} alt="" className="h-full w-full object-cover" />
            ) : (
              <span aria-hidden>{firstCat?.icon || '🛠️'}</span>
            )}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <h2 className="truncate text-base font-bold sm:text-lg">{partner.businessName}</h2>
              <VerifiedBadge />
            </div>
            <p className="truncate text-xs text-slate-500">
              {partner.partnerTypeLabel}
              {partner.address ? ` · ${partner.address}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
            aria-label="Đóng"
          >
            <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
              <path d="M5 5l10 10M15 5 5 15" strokeLinecap="round" />
            </svg>
          </button>
        </header>

        {/* Tab — chỉ màn nhỏ */}
        <nav className="grid shrink-0 grid-cols-2 border-b border-slate-100 text-sm font-semibold lg:hidden" aria-label="Nội dung">
          {(
            [
              ['profile', 'Hồ sơ'],
              ['area', 'Khu vực hoạt động'],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              aria-current={tab === k ? 'page' : undefined}
              className={cn(
                'border-b-2 py-2.5 transition',
                tab === k ? 'border-teal-600 text-teal-700' : 'border-transparent text-slate-500 hover:text-slate-800',
              )}
            >
              {label}
            </button>
          ))}
        </nav>

        {/* Nội dung: lg = 2 cột, nhỏ = theo tab */}
        <div className="grid min-h-0 flex-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
          <div className={cn('min-h-0 overflow-y-auto overscroll-contain', tab !== 'profile' && 'hidden lg:block')}>
            {profile}
          </div>
          <div className={cn('min-h-0 border-slate-100 lg:border-l', tab !== 'area' && 'hidden lg:block')}>{area}</div>
        </div>

        {/* Liên hệ */}
        <footer className="flex shrink-0 flex-wrap items-center gap-2 border-t border-slate-100 bg-slate-50/80 px-4 py-3">
          <a
            href={telHref(partner.phone)}
            className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white shadow-sm hover:bg-teal-800 sm:flex-none"
          >
            <PhoneIcon className="h-4 w-4" />
            Gọi {partner.phone}
          </a>
          {partner.zalo ? (
            <a
              href={zaloHref(partner.zalo)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-[#0068FF] px-4 text-sm font-semibold text-white shadow-sm hover:brightness-95 sm:flex-none"
            >
              <span className="text-[12px] font-extrabold tracking-tight">Zalo</span>
              Nhắn tin
            </a>
          ) : null}
          <button
            type="button"
            onClick={() => void copyLink()}
            className="ml-auto inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-slate-600 ring-1 ring-slate-200 hover:bg-white"
          >
            <LinkIcon className="h-4 w-4" />
            {copied ? 'Đã sao chép' : 'Sao chép liên kết'}
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="mb-2 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">{children}</h3>;
}

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2">
      <dt className="shrink-0 text-slate-500">{label}</dt>
      <dd className="min-w-0 text-right text-slate-800">{value}</dd>
    </div>
  );
}

function WardChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'rounded-full px-2.5 py-1 text-[12px] font-medium ring-1 transition',
        active
          ? 'bg-yellow-300 text-amber-950 ring-amber-500'
          : 'bg-yellow-50 text-amber-900 ring-yellow-200 hover:bg-yellow-100',
      )}
    >
      {children}
    </button>
  );
}

function GalleryArrow({ dir, onClick }: { dir: 'prev' | 'next'; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={dir === 'prev' ? 'Ảnh trước' : 'Ảnh sau'}
      className={cn(
        'absolute top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-slate-700 shadow hover:bg-white',
        dir === 'prev' ? 'left-2' : 'right-2',
      )}
    >
      <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
        <path d={dir === 'prev' ? 'M12.5 4.5 7 10l5.5 5.5' : 'M7.5 4.5 13 10l-5.5 5.5'} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}

export function VerifiedBadge({ className }: { className?: string }) {
  return (
    <span
      title="Hồ sơ đã được LANDIFY kiểm duyệt"
      className={cn(
        'inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-700 ring-1 ring-emerald-200',
        className,
      )}
    >
      <ShieldIcon className="h-3 w-3" />
      Đã kiểm duyệt
    </span>
  );
}

export function ShieldIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M12 3.5 5 6.5v5c0 4.4 3 7.9 7 9 4-1.1 7-4.6 7-9v-5l-7-3Z" strokeLinejoin="round" />
      <path d="m9 12 2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function PhoneIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path
        d="M5 4h3l2 5-2.5 1.5a11 11 0 0 0 6 6L15 14l5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function LinkIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1" strokeLinecap="round" />
      <path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1" strokeLinecap="round" />
    </svg>
  );
}
