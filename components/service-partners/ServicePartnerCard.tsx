import {
  categoryLabel,
  telHref,
  wardSummary,
  zaloHref,
  type PublicServicePartner,
  type ServiceCategory,
} from '@/lib/service-partners';

export function ServicePartnerCard({
  partner,
  categories,
  compact = false,
}: {
  partner: PublicServicePartner;
  categories: ServiceCategory[];
  compact?: boolean;
}) {
  const cover = partner.storePhotoUrls[0];
  return (
    <article className="flex gap-3 rounded-xl border border-slate-200 bg-white p-3">
      <div className="h-20 w-24 shrink-0 overflow-hidden rounded-lg bg-slate-100">
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cover} alt={partner.businessName} loading="lazy" className="h-full w-full object-cover" />
        ) : null}
      </div>
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <h3 className="truncate text-sm font-bold text-slate-900">{partner.businessName}</h3>
          <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-800" title="Hồ sơ đã được LANDIFY kiểm duyệt">
            ✓ Đối tác LANDIFY
          </span>
        </div>
        <p className="text-xs text-slate-500">{partner.partnerTypeLabel}</p>
        <div className="flex flex-wrap gap-1">
          {partner.categoryIds.slice(0, compact ? 2 : 6).map((id) => (
            <span key={id} className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700">
              {categoryLabel(categories, id)}
            </span>
          ))}
        </div>
        {!compact && partner.description ? (
          <p className="line-clamp-2 text-xs text-slate-600">{partner.description}</p>
        ) : null}
        {!compact ? <p className="text-[11px] text-slate-500">Khu vực: {wardSummary(partner.wardIds)}</p> : null}
        <div className="flex flex-wrap gap-2 pt-1">
          <a
            href={telHref(partner.phone)}
            className="rounded-lg bg-teal-700 px-3 py-1 text-xs font-semibold text-white hover:bg-teal-800"
          >
            Gọi {partner.phone}
          </a>
          {partner.zalo ? (
            <a
              href={zaloHref(partner.zalo)}
              target="_blank"
              rel="noreferrer"
              className="rounded-lg border border-sky-300 px-3 py-1 text-xs font-semibold text-sky-700 hover:bg-sky-50"
            >
              Zalo
            </a>
          ) : null}
        </div>
      </div>
    </article>
  );
}
