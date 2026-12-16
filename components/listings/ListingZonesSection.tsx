'use client';

import { formatDeposit } from '@/lib/deposit';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ROOM_STATUS_META,
  ROOM_STATUS_ORDER,
  type ListingRoomItem,
  type ListingRoomStatus,
  type ListingZoneItem,
} from '@/lib/listing-zones';
import { formatVnd } from '@/lib/sample-room-listings';

/** 2500000 → "2,5tr" (ô phòng nhỏ) */
function compactPrice(value: number) {
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}tr`;
  }
  return `${Math.round(value / 1000).toLocaleString('vi-VN')}k`;
}

const TILE: Record<ListingRoomStatus, string> = {
  vacant: 'border-teal-200 bg-[#F0FDFA] text-[#115E59]',
  occupied: 'border-transparent bg-slate-100 text-slate-400',
  maintenance: 'border-amber-200 bg-amber-50 text-amber-800',
};

function RoomTile({ room }: { room: ListingRoomItem }) {
  const meta = ROOM_STATUS_META[room.status];
  const sub =
    room.status === 'maintenance'
      ? 'Đang sửa'
      : room.status === 'vacant' && room.price != null
        ? compactPrice(room.price)
        : null;
  return (
    <li
      title={`${room.code} · ${meta.label}${room.price != null ? ` · ${formatVnd(room.price)}` : ''}`}
      className={`flex min-h-11 flex-col items-center justify-center rounded-lg border px-1 py-1 text-center ${TILE[room.status]}`}
    >
      <span className={`text-xs font-bold tabular-nums ${room.status === 'occupied' ? 'line-through' : ''}`}>{room.code}</span>
      {sub ? <span className="text-[10px] leading-tight font-medium opacity-80">{sub}</span> : null}
      <span className="sr-only">{meta.label}</span>
    </li>
  );
}

function VacancyPill({ zone }: { zone: ListingZoneItem }) {
  if (zone.totalRooms <= 0) {
    return <span className="text-xs font-medium text-slate-500">Liên hệ</span>;
  }
  if (zone.vacantRooms <= 0) {
    return <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500">Hết phòng</span>;
  }
  return (
    <span className="rounded-full bg-[#CCFBF1] px-2 py-0.5 text-[11px] font-semibold text-[#115E59] tabular-nums">
      {zone.vacantRooms}/{zone.totalRooms} trống
    </span>
  );
}

/**
 * Trang chi tiết: các khu của cơ sở dạng xếp gọn + sơ đồ phòng.
 * `?khu=A` trên URL (mở từ chế độ "Theo khu") → mở sẵn khu đó.
 */
export function ListingZonesSection({
  zones,
  totalRooms,
  vacantRooms,
}: {
  zones: ListingZoneItem[];
  totalRooms?: number;
  vacantRooms?: number;
}) {
  const defaultOpen = useMemo(
    () => (zones.find((z) => z.vacantRooms > 0) ?? zones[0])?.code ?? null,
    [zones],
  );
  const [openCode, setOpenCode] = useState<string | null>(defaultOpen);
  const total = totalRooms ?? zones.reduce((sum, z) => sum + z.totalRooms, 0);
  const vacant = vacantRooms ?? zones.reduce((sum, z) => sum + z.vacantRooms, 0);
  // Người thuê quan tâm phòng trống; hết phòng thì hiện cả sơ đồ
  const [onlyVacant, setOnlyVacant] = useState(vacant > 0);
  const rowRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    try {
      const khu = new URLSearchParams(window.location.search).get('khu')?.trim().toUpperCase();
      if (khu && zones.some((z) => z.code === khu)) {
        setOpenCode(khu);
        rowRefs.current[khu]?.scrollIntoView({ block: 'center' });
      }
    } catch {
      // ignore
    }
  }, [zones]);

  if (!zones.length) return null;

  const hasRooms = zones.some((z) => (z.rooms?.length ?? 0) > 0);
  const vacantPct = total > 0 ? Math.round((vacant / total) * 100) : 0;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_2px_14px_rgba(15,23,42,0.04)] sm:p-5">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <div>
          <h2 className="detail-h2">Các khu &amp; phòng trống</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {zones.length} khu{total > 0 ? ` · ${total} phòng` : ''}
          </p>
        </div>
        {total > 0 ? (
          <p className="text-sm text-slate-500">
            {vacant > 0 ? (
              <>
                Còn <b className="text-base font-bold text-[#0F766E] tabular-nums">{vacant}</b> phòng trống
              </>
            ) : (
              <b className="font-semibold text-slate-600">Hiện đã hết phòng</b>
            )}
          </p>
        ) : null}
      </div>

      {total > 0 ? (
        <div
          className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100"
          role="img"
          aria-label={`${vacant} trên ${total} phòng còn trống`}
        >
          <div className="h-full rounded-full bg-[#0F766E]" style={{ width: `${vacantPct}%` }} />
        </div>
      ) : null}

      <div className="mt-4 divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200">
        {zones.map((zone) => {
          const open = openCode === zone.code;
          const rooms = zone.rooms ?? [];
          const visibleRooms = onlyVacant ? rooms.filter((r) => r.status === 'vacant') : rooms;
          const panelId = `zone-panel-${zone.id}`;
          const cover = zone.images[0];
          const meta = [zone.roomType, zone.area != null ? `${zone.area} m²` : null].filter(Boolean).join(' · ');
          return (
            <div
              key={zone.id}
              ref={(el) => {
                rowRefs.current[zone.code] = el;
              }}
              className={open ? 'bg-slate-50/50' : 'bg-white'}
            >
              <button
                type="button"
                onClick={() => setOpenCode(open ? null : zone.code)}
                aria-expanded={open}
                aria-controls={panelId}
                className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition hover:bg-slate-50"
              >
                <span className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#0F766E] font-display text-lg font-bold text-white">
                  {cover ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={cover} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                      <span className="absolute bottom-0 left-0 rounded-tr-md bg-[#115E59] px-1.5 text-[11px] leading-4 font-bold">
                        {zone.code}
                      </span>
                    </>
                  ) : (
                    zone.code
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate text-sm font-semibold text-slate-900">
                      Khu {zone.code}
                      {zone.name && zone.name.trim().toLowerCase() !== `khu ${zone.code}`.toLowerCase() ? (
                        <span className="font-normal text-slate-500"> · {zone.name}</span>
                      ) : null}
                    </span>
                    <span className="shrink-0">
                      <VacancyPill zone={zone} />
                    </span>
                  </span>
                  <span className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
                    {zone.price != null ? (
                      <span className="text-sm font-bold whitespace-nowrap text-[#115E59] tabular-nums">
                        {formatVnd(zone.price)}
                        <span className="text-[11px] font-medium text-slate-500">/tháng</span>
                      </span>
                    ) : null}
                    {meta ? <span className="text-xs whitespace-nowrap text-slate-500">{meta}</span> : null}
                  </span>
                </span>
                <svg
                  viewBox="0 0 20 20"
                  className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden
                >
                  <path d="m5 7.5 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>

              {open ? (
                <div id={panelId} className="space-y-3 px-3 pt-1 pb-3.5">
                  {zone.deposit != null || zone.depositMonths != null || zone.description ? (
                    <div className="text-sm text-slate-600">
                      {zone.deposit != null || zone.depositMonths != null ? (
                        <p>
                          Tiền cọc{' '}
                          <b className="font-semibold text-slate-800">{formatDeposit(zone, zone.price, formatVnd)}</b>
                        </p>
                      ) : null}
                      {zone.description ? <p className="mt-1 whitespace-pre-line">{zone.description}</p> : null}
                    </div>
                  ) : null}

                  {zone.images.length > 0 ? (
                    <div className="flex gap-2 overflow-x-auto pb-1">
                      {zone.images.map((url, i) => (
                        <a key={url} href={url} target="_blank" rel="noreferrer" className="shrink-0">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={url}
                            alt={`Khu ${zone.code} — ảnh ${i + 1}`}
                            loading="lazy"
                            className="h-16 w-24 rounded-lg object-cover"
                          />
                        </a>
                      ))}
                    </div>
                  ) : null}

                  {rooms.length > 0 ? (
                    visibleRooms.length > 0 ? (
                      <ul className="grid grid-cols-[repeat(auto-fill,minmax(3.5rem,1fr))] gap-1.5">
                        {visibleRooms.map((room) => (
                          <RoomTile key={room.id} room={room} />
                        ))}
                      </ul>
                    ) : (
                      <p className="rounded-lg bg-slate-100 px-3 py-2 text-center text-xs text-slate-500">
                        Khu này hiện không còn phòng trống.
                      </p>
                    )
                  ) : null}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      {hasRooms ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-500">
            {ROOM_STATUS_ORDER.map((s) => (
              <span key={s} className="inline-flex items-center gap-1">
                <span className={`h-2 w-2 rounded-full ${ROOM_STATUS_META[s].dot}`} aria-hidden />
                {ROOM_STATUS_META[s].label}
              </span>
            ))}
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600">
            <input
              type="checkbox"
              className="peer sr-only"
              checked={onlyVacant}
              onChange={(e) => setOnlyVacant(e.target.checked)}
            />
            <span
              className="relative h-5 w-9 rounded-full bg-slate-200 transition peer-checked:bg-[#0F766E] peer-focus-visible:ring-2 peer-focus-visible:ring-teal-300 after:absolute after:top-0.5 after:left-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow after:transition-all peer-checked:after:left-[18px]"
              aria-hidden
            />
            Chỉ phòng trống
          </label>
        </div>
      ) : null}
    </section>
  );
}
