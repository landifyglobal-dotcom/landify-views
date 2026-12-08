'use client';

import { categoryLabel, telHref, zaloHref, type PublicServicePartner, type ServiceCategory } from '@/lib/service-partners';
import {
  formatSupportPhone,
  mapsHref,
  supportHoursLabel,
  supportTypeLabel,
  type PublicSupportContact,
  type SupportContactType,
} from '@/lib/support-contacts';

/** Thẻ đối tác dịch vụ (vận chuyển, sửa chữa, lắp đặt…) — dùng trong các panel dịch vụ của bản đồ */
export function PartnerCard({ p, categories }: { p: PublicServicePartner; categories: ServiceCategory[] }) {
  return (
    <li className="rounded-xl border border-slate-200 bg-white p-2.5">
      <p className="text-[13px] font-bold text-slate-900">{p.businessName}</p>
      <p className="text-[11px] text-slate-500">{p.partnerTypeLabel}</p>
      {p.categoryIds.length ? (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {p.categoryIds.slice(0, 4).map((id) => (
            <span key={id} className="rounded-full bg-teal-50 px-2 py-0.5 text-[10.5px] font-medium text-teal-800">
              {categoryLabel(categories, id)}
            </span>
          ))}
        </div>
      ) : null}
      {p.address ? <p className="mt-1.5 text-[11.5px] text-slate-600">{p.address}</p> : null}
      <div className="mt-2 flex flex-wrap gap-1.5">
        <a
          href={telHref(p.phone)}
          className="inline-flex items-center gap-1 rounded-lg bg-[#115E59] px-2.5 py-1 text-[11.5px] font-semibold text-white hover:brightness-110"
        >
          📞 {formatSupportPhone(p.phone)}
        </a>
        {p.zalo ? (
          <a
            href={zaloHref(p.zalo)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center rounded-lg bg-sky-50 px-2.5 py-1 text-[11.5px] font-semibold text-sky-700 ring-1 ring-sky-100 hover:bg-sky-100"
          >
            Zalo
          </a>
        ) : null}
      </div>
    </li>
  );
}

/** Thẻ đơn vị dịch vụ công / khẩn cấp (công an, cứu hộ…) */
export function SupportCard({ c, types }: { c: PublicSupportContact; types: SupportContactType[] }) {
  const isEmergency = types.find((t) => t.id === c.typeId)?.isEmergency;
  const hours = supportHoursLabel(c);
  const map = mapsHref(c);
  return (
    <li className={`rounded-xl border p-2.5 ${isEmergency ? 'border-rose-100 bg-rose-50/40' : 'border-slate-200 bg-white'}`}>
      <p className="text-[11px] font-semibold text-slate-500">{supportTypeLabel(types, c.typeId)}</p>
      <p className="text-[13px] font-bold text-slate-900">{c.name}</p>
      {c.contactName ? <p className="text-[11.5px] text-slate-600">{c.contactName}</p> : null}
      {c.address ? <p className="mt-0.5 text-[11.5px] text-slate-600">{c.address}</p> : null}
      {hours ? <p className="mt-0.5 text-[11px] text-slate-500">🕒 {hours}</p> : null}
      <div className="mt-2 flex flex-wrap gap-1.5">
        <a
          href={telHref(c.phone)}
          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11.5px] font-semibold text-white hover:brightness-110 ${
            isEmergency ? 'bg-rose-600' : 'bg-[#115E59]'
          }`}
        >
          📞 {formatSupportPhone(c.phone)}
        </a>
        {c.phoneAlt ? (
          <a
            href={telHref(c.phoneAlt)}
            className="inline-flex items-center rounded-lg bg-slate-100 px-2.5 py-1 text-[11.5px] font-semibold text-slate-700 hover:bg-slate-200"
          >
            {formatSupportPhone(c.phoneAlt)}
          </a>
        ) : null}
        {map ? (
          <a
            href={map}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center rounded-lg bg-slate-100 px-2.5 py-1 text-[11.5px] font-semibold text-slate-700 hover:bg-slate-200"
          >
            Chỉ đường
          </a>
        ) : null}
      </div>
    </li>
  );
}
