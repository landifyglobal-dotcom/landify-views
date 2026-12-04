'use client';

import { cn } from '@/lib/cn';
import { telHref } from '@/lib/service-partners';
import { formatDistanceKm, formatSupportPhone, type SupportContactType } from '@/lib/support-contacts';
import { useEffect } from 'react';
import type { MarkerTheme } from './emergency-markers';
import type { WardInfo } from './useEmergencyLayer';

const NUM = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 });
const AREA = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });

const TONE = {
  service: {
    stat: 'bg-amber-50 ring-amber-100',
    statValue: 'text-amber-900',
    call: 'border-amber-300 text-amber-800 hover:bg-amber-50',
    title: 'text-amber-800',
  },
  emergency: {
    stat: 'bg-rose-50/60 ring-rose-100',
    statValue: 'text-rose-900',
    call: 'border-rose-200 text-rose-700 hover:bg-rose-50',
    title: 'text-rose-700',
  },
} as const;

/**
 * Thẻ thông tin xã/phường (bấm vào nền bản đồ): dân số, diện tích, mật độ, đơn vị sáp nhập, trụ sở
 * và các điểm hỗ trợ trong xã/phường. Máy tính: góc phải trên bản đồ · điện thoại: phía trên màn hình.
 */
export function WardInfoCard({
  info,
  theme,
  typeById,
  isMobile,
  onClose,
  onSelectPoint,
}: {
  info: WardInfo;
  theme: MarkerTheme;
  typeById: Map<number, SupportContactType>;
  isMobile: boolean;
  onClose: () => void;
  onSelectPoint: (id: number) => void;
}) {
  const tone = TONE[theme];
  // "Phường" + "Ninh Kiều" → "Phường Ninh Kiều" (tên đã có sẵn loại thì giữ nguyên)
  const fullName =
    info.kind && !info.name.toLowerCase().startsWith(info.kind.toLowerCase()) ? `${info.kind} ${info.name}` : info.name;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const stats = [
    { label: 'Dân số', value: info.population !== null ? NUM.format(info.population) : '—', unit: 'người' },
    { label: 'Diện tích', value: info.areaKm2 !== null ? AREA.format(info.areaKm2) : '—', unit: 'km²' },
    { label: 'Mật độ', value: info.density !== null ? NUM.format(info.density) : '—', unit: 'người/km²' },
  ];

  return (
    <section
      aria-label={`Thông tin ${fullName}`}
      className={cn(
        'pointer-events-auto z-[35] flex flex-col overflow-hidden rounded-2xl bg-white shadow-[0_12px_32px_rgba(15,23,42,0.25)]',
        isMobile
          ? 'fixed top-[72px] right-3 left-3 max-h-[46svh]'
          : 'absolute top-3 right-16 max-h-[calc(100%-1.5rem)] w-[340px]',
      )}
    >
      <div className="flex items-start gap-2 border-b border-slate-100 px-3.5 pt-3 pb-2.5">
        <h2 className="min-w-0 flex-1 truncate pt-1 text-base font-extrabold text-slate-900">{fullName}</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng thông tin xã/phường"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
        >
          ✕
        </button>
      </div>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-3.5 py-3">
        <div className="grid grid-cols-3 gap-1.5">
          {stats.map((s) => (
            <div key={s.label} className={cn('rounded-xl px-2 py-1.5 ring-1', tone.stat)}>
              <p className="text-[10px] font-semibold text-slate-500">{s.label}</p>
              <p className={cn('text-sm leading-tight font-extrabold', tone.statValue)}>{s.value}</p>
              <p className="text-[9.5px] text-slate-400">{s.unit}</p>
            </div>
          ))}
        </div>

        {info.mergedFrom || info.office ? (
          <dl className="space-y-1 text-[11px] leading-snug">
            {info.mergedFrom ? (
              <div>
                <dt className="inline font-semibold text-slate-600">Sáp nhập từ: </dt>
                <dd className="inline text-slate-500">{info.mergedFrom}</dd>
              </div>
            ) : null}
            {info.office ? (
              <div>
                <dt className="inline font-semibold text-slate-600">Trụ sở: </dt>
                <dd className="inline text-slate-500">{info.office}</dd>
              </div>
            ) : null}
          </dl>
        ) : null}

        <div>
          <h3 className={cn('mb-1.5 text-[11px] font-bold tracking-[0.08em] uppercase', tone.title)}>
            Điểm hỗ trợ ({info.points.length})
          </h3>
          {info.points.length ? (
            <ul className="space-y-1.5">
              {info.points.map(({ c, dist }) => {
                const type = typeById.get(c.typeId);
                const canLocate = c.lat !== null && c.lng !== null;
                return (
                  <li key={c.id} className="flex items-center gap-2 rounded-xl border border-slate-200 px-2.5 py-2">
                    <span className="text-base" aria-hidden>
                      {type?.icon || '🏢'}
                    </span>
                    <button
                      type="button"
                      disabled={!canLocate}
                      onClick={() => onSelectPoint(c.id)}
                      className="min-w-0 flex-1 text-left disabled:cursor-default"
                      title={canLocate ? 'Xem trên bản đồ' : 'Chưa có vị trí trên bản đồ'}
                    >
                      <span className="block truncate text-[13px] font-semibold text-slate-800">{c.name}</span>
                      <span className="block truncate text-[10.5px] text-slate-500">
                        {[type?.name, dist !== null ? formatDistanceKm(dist) : null, canLocate ? null : 'phụ trách']
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </button>
                    <a
                      href={telHref(c.phone)}
                      className={cn('shrink-0 rounded-lg border px-2 py-1 text-[11px] font-bold', tone.call)}
                    >
                      📞 {formatSupportPhone(c.phone)}
                    </a>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="rounded-xl border border-dashed border-slate-200 px-3 py-3 text-center text-xs text-slate-500">
              Chưa có điểm hỗ trợ trong khu vực này.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
