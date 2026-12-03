'use client';

import {
  PhoneIcon,
  ServicePartnerModal,
  VerifiedBadge,
} from '@/components/service-partners/ServicePartnerModal';
import {
  categoryLabel,
  telHref,
  wardName,
  zaloHref,
  type PublicServicePartner,
  type ServiceCategory,
} from '@/lib/service-partners';
import { useCallback, useState } from 'react';

/** Tham số URL mở sẵn hồ sơ đối tác — chia sẻ được, đóng modal không tải lại trang */
export const PARTNER_PARAM = 'doi-tac';

function setPartnerParam(id: number | null) {
  const url = new URL(window.location.href);
  if (id) url.searchParams.set(PARTNER_PARAM, String(id));
  else url.searchParams.delete(PARTNER_PARAM);
  window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
}

/** Lưới đối tác + modal hồ sơ / bản đồ khu vực hoạt động */
export function ServiceDirectoryResults({
  items,
  categories,
  initialOpen,
  focusWardId,
}: {
  items: PublicServicePartner[];
  categories: ServiceCategory[];
  /** Đối tác mở sẵn từ ?doi-tac= */
  initialOpen: PublicServicePartner | null;
  /** Xã/phường đang lọc — đưa lên đầu dòng khu vực của thẻ */
  focusWardId?: number | null;
}) {
  const [open, setOpen] = useState<PublicServicePartner | null>(initialOpen);

  const show = useCallback((p: PublicServicePartner) => {
    setOpen(p);
    setPartnerParam(p.id);
  }, []);
  const close = useCallback(() => {
    setOpen(null);
    setPartnerParam(null);
  }, []);

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((p) => (
          <PartnerCard key={p.id} partner={p} categories={categories} focusWardId={focusWardId} onOpen={() => show(p)} />
        ))}
      </div>
      {open ? <ServicePartnerModal partner={open} categories={categories} onClose={close} /> : null}
    </>
  );
}

function PartnerCard({
  partner,
  categories,
  focusWardId,
  onOpen,
}: {
  partner: PublicServicePartner;
  categories: ServiceCategory[];
  focusWardId?: number | null;
  onOpen: () => void;
}) {
  const cover = partner.storePhotoUrls[0];
  const firstCat = categories.find((c) => c.id === partner.categoryIds[0]);
  const cats = partner.categoryIds;
  const unique = [...new Set(partner.wardIds)];
  // Xã/phường đang lọc lên đầu
  const wards =
    focusWardId && unique.includes(focusWardId) ? [focusWardId, ...unique.filter((w) => w !== focusWardId)] : unique;
  const wardText =
    wards.length === 0
      ? '—'
      : wards
          .slice(0, 2)
          .map(wardName)
          .join(', ') + (wards.length > 2 ? ` +${wards.length - 2}` : '');

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-[0_14px_36px_-12px_rgba(15,23,42,0.25)]">
      <button
        type="button"
        onClick={onOpen}
        className="relative aspect-[16/10] overflow-hidden bg-gradient-to-br from-teal-50 via-slate-100 to-amber-50 text-left"
        aria-label={`Xem hồ sơ ${partner.businessName}`}
      >
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={cover}
            alt={partner.businessName}
            loading="lazy"
            className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]"
          />
        ) : (
          <span className="flex h-full w-full items-center justify-center text-5xl" aria-hidden>
            {firstCat?.icon || '🛠️'}
          </span>
        )}
        <span className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/35 to-transparent" aria-hidden />
        <VerifiedBadge className="absolute left-2.5 top-2.5 bg-white/95 shadow-sm" />
        {partner.storePhotoUrls.length > 1 ? (
          <span className="absolute bottom-2 right-2.5 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-semibold text-white">
            {partner.storePhotoUrls.length} ảnh
          </span>
        ) : null}
      </button>

      <div className="flex flex-1 flex-col gap-2.5 p-4">
        <div>
          <button type="button" onClick={onOpen} className="block max-w-full text-left">
            <h3 className="line-clamp-1 text-[15px] font-bold text-slate-900 transition group-hover:text-teal-700">
              {partner.businessName}
            </h3>
          </button>
          <p className="text-xs text-slate-500">{partner.partnerTypeLabel}</p>
        </div>

        <div className="flex flex-wrap gap-1">
          {cats.slice(0, 3).map((id) => (
            <span key={id} className="max-w-full truncate rounded-full bg-slate-100 px-2 py-0.5 text-[11.5px] text-slate-700">
              {categoryLabel(categories, id)}
            </span>
          ))}
          {cats.length > 3 ? (
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11.5px] text-slate-500">+{cats.length - 3}</span>
          ) : null}
        </div>

        {partner.description ? <p className="line-clamp-2 text-[13px] leading-relaxed text-slate-600">{partner.description}</p> : null}

        <button
          type="button"
          onClick={onOpen}
          className="mt-auto flex items-center gap-2 rounded-lg bg-yellow-50 px-2.5 py-1.5 text-left text-[12px] text-amber-900 ring-1 ring-yellow-200 transition hover:bg-yellow-100"
          title="Xem bản đồ khu vực hoạt động"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-amber-600" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z" strokeLinejoin="round" />
            <circle cx="12" cy="9.5" r="2.5" />
          </svg>
          <span className="min-w-0 flex-1 truncate">
            <b className="font-semibold">{wards.length} xã/phường</b> · {wardText}
          </span>
        </button>

        <div className="flex items-center gap-2 pt-0.5">
          <button
            type="button"
            onClick={onOpen}
            className="h-9 flex-1 rounded-xl text-sm font-semibold text-teal-800 ring-1 ring-teal-200 transition hover:bg-teal-50"
          >
            Xem hồ sơ
          </button>
          <a
            href={telHref(partner.phone)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm transition hover:bg-teal-800"
            aria-label={`Gọi ${partner.phone}`}
            title={`Gọi ${partner.phone}`}
          >
            <PhoneIcon className="h-4 w-4" />
          </a>
          {partner.zalo ? (
            <a
              href={zaloHref(partner.zalo)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 items-center justify-center rounded-xl bg-[#0068FF] px-2.5 text-[12px] font-extrabold tracking-tight text-white shadow-sm transition hover:brightness-95"
              aria-label="Nhắn Zalo"
              title={`Zalo ${partner.zalo}`}
            >
              Zalo
            </a>
          ) : null}
        </div>
      </div>
    </article>
  );
}
