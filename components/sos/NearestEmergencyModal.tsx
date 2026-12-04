'use client';

import { telHref } from '@/lib/service-partners';
import {
  formatDistanceKm,
  formatSupportPhone,
  mapsHref,
  SOS_HOTLINES,
  supportAreaLabel,
  supportHoursLabel,
  type PublicSupportContact,
} from '@/lib/support-contacts';
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { LocatedContact } from './emergency-markers';
import type { NearestGroup } from './useEmergencyLayer';

/**
 * Modal "Gần tôi": Công an và Cứu hộ gần vị trí người dùng nhất (nếu có dữ liệu),
 * kèm gọi trực ban, chỉ đường, xem trên bản đồ. Không có đơn vị → gợi ý số khẩn cấp quốc gia.
 */
export function NearestEmergencyModal({
  groups,
  wardName,
  onClose,
  onShowOnMap,
}: {
  groups: NearestGroup[];
  /** Xã/phường chứa vị trí người dùng (đang tô vàng trên bản đồ) */
  wardName?: string | null;
  onClose: () => void;
  onShowOnMap: (id: number) => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (typeof document === 'undefined') return null;
  const found = groups.some((g) => g.nearest.length || g.others.length);

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-4 min-[1180px]:justify-end min-[1180px]:pr-20">
      <button type="button" aria-label="Đóng" onClick={onClose} className="absolute inset-0 bg-slate-900/15" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="nearest-emergency-title"
        className="relative flex max-h-[88svh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:max-w-md sm:rounded-3xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 pt-4 pb-3">
          <div>
            <p className="text-[10px] font-bold tracking-[0.12em] text-rose-600 uppercase">📍 Gần vị trí của bạn</p>
            <h2 id="nearest-emergency-title" className="mt-0.5 text-base font-extrabold text-slate-900">
              {found ? 'Đơn vị hỗ trợ gần nhất' : 'Chưa có đơn vị gần bạn'}
            </h2>
            {wardName ? (
              <p className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-600">
                Bạn đang ở
                <span className="rounded-md bg-yellow-300/80 px-1.5 py-0.5 font-bold text-slate-900 ring-1 ring-yellow-500/60">
                  {wardName}
                </span>
              </p>
            ) : null}
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
          >
            ✕
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4">
          {groups.map(({ group, nearest, others }) => (
            <section key={group.key} aria-label={group.label}>
              <h3 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-slate-800">
                <span aria-hidden>{group.icon}</span> {group.label} gần nhất
              </h3>

              {nearest.length ? (
                <div className="space-y-2">
                  <PrimaryCard c={nearest[0].c} dist={nearest[0].dist} onShowOnMap={onShowOnMap} />
                  {nearest.slice(1).map(({ c, dist }) => (
                    <CompactRow key={c.id} c={c} dist={dist} onShowOnMap={onShowOnMap} />
                  ))}
                </div>
              ) : null}

              {others.length ? (
                <div className="mt-2 space-y-2">
                  {others.map((c) => (
                    <CompactRow key={c.id} c={c} dist={null} />
                  ))}
                </div>
              ) : null}

              {!nearest.length && !others.length ? (
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-dashed border-slate-200 px-3 py-3">
                  <p className="text-xs text-slate-500">Chưa có dữ liệu đơn vị {group.label.toLowerCase()} gần bạn.</p>
                  <a
                    href={`tel:${group.hotline.number}`}
                    className="shrink-0 rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50"
                  >
                    📞 Gọi {group.hotline.number}
                  </a>
                </div>
              ) : null}
            </section>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-1.5 border-t border-slate-100 bg-slate-50/70 px-4 py-3 sm:grid-cols-4">
          {SOS_HOTLINES.map((h) => (
            <a
              key={h.number}
              href={`tel:${h.number}`}
              title={`Gọi ${h.number} — ${h.title}`}
              className="flex flex-col items-center justify-center rounded-xl bg-white px-1.5 py-1.5 text-xs ring-1 ring-rose-100 hover:bg-rose-50"
            >
              <span className="font-black text-rose-600">{h.number}</span>
              <span className="text-center text-[10px] leading-tight font-semibold text-slate-500">{h.label}</span>
            </a>
          ))}
        </div>
      </div>
    </div>,
    document.body,
  );
}

function PrimaryCard({ c, dist, onShowOnMap }: { c: LocatedContact; dist: number; onShowOnMap: (id: number) => void }) {
  const hours = supportHoursLabel(c);
  const dir = mapsHref(c);
  return (
    <div className="rounded-2xl border border-rose-200 bg-rose-50/40 p-3">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-sm leading-snug font-bold text-slate-900">{c.name}</p>
          {c.address ? <p className="mt-0.5 text-[11px] leading-snug text-slate-500">{c.address}</p> : null}
          {hours || c.contactName ? (
            <p className="mt-0.5 text-[11px] text-slate-500">{[c.contactName, hours].filter(Boolean).join(' · ')}</p>
          ) : null}
        </div>
        <span className="shrink-0 rounded-full bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-white">
          {formatDistanceKm(dist)}
        </span>
      </div>
      <a
        href={telHref(c.phone)}
        className="mt-3 flex items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3 py-2.5 text-sm font-extrabold text-white shadow-sm hover:bg-rose-700"
      >
        📞 Gọi trực ban {formatSupportPhone(c.phone)}
      </a>
      <div className="mt-2 flex gap-2">
        {c.phoneAlt ? (
          <a
            href={telHref(c.phoneAlt)}
            className="flex-1 rounded-lg border border-rose-200 bg-white px-2 py-1.5 text-center text-xs font-semibold text-rose-700 hover:bg-rose-50"
          >
            {formatSupportPhone(c.phoneAlt)}
          </a>
        ) : null}
        {dir ? (
          <a
            href={dir}
            target="_blank"
            rel="noreferrer"
            className="flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-center text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Chỉ đường
          </a>
        ) : null}
        <button
          type="button"
          onClick={() => onShowOnMap(c.id)}
          className="flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          Xem trên bản đồ
        </button>
      </div>
    </div>
  );
}

function CompactRow({
  c,
  dist,
  onShowOnMap,
}: {
  c: PublicSupportContact;
  dist: number | null;
  onShowOnMap?: (id: number) => void;
}) {
  const sub = dist !== null ? formatDistanceKm(dist) : (supportHoursLabel(c) ?? supportAreaLabel(c));
  const body = (
    <>
      <p className="truncate text-[13px] font-semibold text-slate-800">{c.name}</p>
      <p className="truncate text-[11px] text-slate-500">{sub}</p>
    </>
  );
  return (
    <div className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2">
      {onShowOnMap ? (
        <button type="button" onClick={() => onShowOnMap(c.id)} className="min-w-0 flex-1 text-left">
          {body}
        </button>
      ) : (
        <div className="min-w-0 flex-1">{body}</div>
      )}
      <a
        href={telHref(c.phone)}
        className="shrink-0 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50"
      >
        📞 {formatSupportPhone(c.phone)}
      </a>
    </div>
  );
}
