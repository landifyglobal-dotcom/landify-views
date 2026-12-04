'use client';

import { cn } from '@/lib/cn';
import { telHref } from '@/lib/service-partners';
import {
  formatDistanceKm,
  PUBLIC_SERVICE_MAP_PATH,
  formatSupportPhone,
  SOS_HOTLINES,
  supportAreaLabel,
  supportHoursLabel,
} from '@/lib/support-contacts';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { NearestEmergencyModal } from './NearestEmergencyModal';
import type { EmergencyLayer, EmergencyRow } from './useEmergencyLayer';
import { LIST_PAGE_SIZE, useMapPanelList } from './usePagedList';

/** Panel danh sách của bản đồ khẩn cấp /maps/dich-vu-cong/khan-cap (dịch vụ công: PublicServiceListPanel) */
export function EmergencyListPanel({ layer }: { layer: EmergencyLayer }) {
  const {
    typeById,
    types,
    typeCounts,
    activeTypes,
    toggleType,
    clearTypes,
    q,
    setQ,
    me,
    locate,
    locating,
    locError,
    visible,
    visibleCityWide,
    selectedId,
    select,
    nearestOpen,
    closeNearest,
    nearestGroups,
    myWard,
  } = layer;
  const listRef = useRef<HTMLDivElement>(null);

  // Danh sách tải từng trang 10 điểm từ máy chủ; lướt tới cuối mới tải trang kế
  const { paged, rows, pinned } = useMapPanelList(layer, {
    typeIds: activeTypes.size ? [...activeTypes] : types.map((t) => t.id),
    rootRef: listRef,
  });

  // Chọn trên bản đồ → cuộn tới mục trong danh sách (chưa tải tới → ghim ở đầu danh sách)
  useEffect(() => {
    if (selectedId === null) return;
    listRef.current
      ?.querySelector(`[data-emergency-id="${selectedId}"]`)
      ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [selectedId]);

  const hasAdminTypes = types.some((t) => !t.isEmergency);
  const totalCount = [...typeCounts.values()].reduce((a, b) => a + b, 0);
  /** Loại đang chọn mà chưa có đơn vị nào — để báo rõ thay vì "không có đơn vị phù hợp" */
  const emptyTypeNames = types.filter((t) => activeTypes.has(t.id) && !typeCounts.get(t.id)).map((t) => t.name);

  /** Từ modal "Gần tôi": đơn vị đang bị bộ lọc / ô tìm ẩn → bỏ lọc để marker hiện lại */
  const showOnMap = (id: number) => {
    closeNearest();
    if (!visible.some((v) => v.c.id === id)) {
      clearTypes();
      setQ('');
    }
    select(id);
  };

  const renderCard = ({ c, dist }: EmergencyRow) => {
    const type = typeById.get(c.typeId);
    const active = c.id === selectedId;
    return (
      <div
        key={c.id}
        data-emergency-id={c.id}
        className={cn(
          'rounded-2xl border p-3 transition',
          active ? 'border-rose-300 bg-rose-50/50 ring-1 ring-rose-200' : 'border-slate-200 hover:border-slate-300',
        )}
      >
        <button type="button" onClick={() => select(c.id)} className="block w-full text-left">
          <div className="flex items-start gap-2">
            <span
              className={cn(
                'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 bg-white text-sm',
                type?.isEmergency ? 'border-rose-500' : 'border-slate-300',
              )}
              aria-hidden
            >
              {type?.icon || '🏢'}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm leading-snug font-bold text-slate-900">{c.name}</p>
              {c.address ? <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-500">{c.address}</p> : null}
            </div>
            {dist !== null ? (
              <span className="shrink-0 rounded-full bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-white">
                {formatDistanceKm(dist)}
              </span>
            ) : null}
          </div>
        </button>
        <div className="mt-2 flex gap-2 pl-10">
          <a
            href={telHref(c.phone)}
            className={cn(
              'inline-flex flex-1 items-center justify-center rounded-lg px-2 py-1.5 text-xs font-bold transition',
              active
                ? 'bg-rose-600 text-white shadow-sm hover:bg-rose-700'
                : 'border border-rose-200 bg-white text-rose-700 hover:bg-rose-50',
            )}
          >
            📞 {formatSupportPhone(c.phone)}
          </a>
          {c.phoneAlt ? (
            <a
              href={telHref(c.phoneAlt)}
              className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              {formatSupportPhone(c.phoneAlt)}
            </a>
          ) : null}
        </div>
      </div>
    );
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      {nearestOpen ? (
        <NearestEmergencyModal
          groups={nearestGroups}
          wardName={myWard?.name}
          onClose={closeNearest}
          onShowOnMap={showOnMap}
        />
      ) : null}
      <div className="space-y-2.5 border-b border-slate-100 px-3 py-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h1 className="flex items-center gap-1.5 text-[15px] font-extrabold text-slate-900">
              <span className="rounded-md bg-rose-600 px-1.5 py-0.5 text-[10px] font-black text-white">SOS</span>
              Bản đồ khẩn cấp
            </h1>
            <p className="mt-0.5 text-[11px] text-slate-500">Chỉ hiện Công an và Cứu hộ · TP. Cần Thơ</p>
          </div>
          <Link
            href={PUBLIC_SERVICE_MAP_PATH}
            className="shrink-0 pt-0.5 text-[11px] font-semibold text-rose-700 hover:underline"
          >
            ← Dịch vụ công
          </Link>
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          {SOS_HOTLINES.map((h) => (
            <a
              key={h.number}
              href={`tel:${h.number}`}
              title={`Gọi ${h.number} — ${h.title}`}
              className="flex flex-col items-center rounded-xl bg-rose-50 px-1.5 py-1.5 ring-1 ring-rose-100 transition hover:bg-rose-100/70 active:scale-95"
            >
              <span className="text-base leading-none font-black text-rose-600">{h.number}</span>
              <span className="mt-0.5 text-center text-[9.5px] leading-tight font-semibold text-slate-600">
                {h.label}
              </span>
            </a>
          ))}
        </div>

        <div className="flex gap-2">
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Tìm đơn vị, phường, địa chỉ…"
            className="h-10 min-w-0 flex-1 rounded-full border border-slate-200 bg-slate-50 px-4 text-sm outline-none placeholder:text-slate-400 focus:border-rose-300 focus:bg-white"
          />
          <button
            type="button"
            onClick={() => locate()}
            disabled={locating}
            className="inline-flex h-10 shrink-0 items-center gap-1 rounded-full bg-slate-900 px-3 text-xs font-bold text-white disabled:opacity-60"
          >
            📍 {locating ? 'Đang định vị…' : me ? 'Cập nhật' : 'Gần tôi'}
          </button>
        </div>
        {locError ? <p className="text-xs text-rose-700">{locError}</p> : null}

        <div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={clearTypes}
              className={cn(
                'rounded-full px-3 py-1.5 text-xs font-semibold',
                !activeTypes.size
                  ? 'bg-rose-600 text-white'
                  : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:ring-rose-200',
              )}
            >
              Tất cả
              <span className={cn('ml-1 text-[10px]', !activeTypes.size ? 'text-rose-100' : 'text-slate-400')}>
                {totalCount}
              </span>
            </button>
            {types.map((t) => {
              const on = activeTypes.has(t.id);
              const count = typeCounts.get(t.id) ?? 0;
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleType(t.id)}
                  title={count ? undefined : 'Chưa có đơn vị thuộc loại này'}
                  className={cn(
                    'rounded-full px-3 py-1.5 text-xs font-semibold whitespace-nowrap',
                    on
                      ? 'bg-rose-600 text-white'
                      : count
                        ? 'bg-white text-slate-700 ring-1 ring-slate-200 hover:ring-rose-200'
                        : 'border border-dashed border-slate-300 bg-slate-50 text-slate-400 hover:text-slate-500',
                  )}
                >
                  {t.icon ? `${t.icon} ` : ''}
                  {t.name}
                  <span className={cn('ml-1 text-[10px]', on ? 'text-rose-100' : 'text-slate-400')}>{count}</span>
                </button>
              );
            })}
          </div>
        </div>
        <p className="text-[11px] text-slate-500">
          {visible.length.toLocaleString('vi-VN')} điểm trên bản đồ{me ? ' · sắp theo khoảng cách tới bạn' : ''}
        </p>
      </div>

      <div ref={listRef} className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain p-3">
        {visibleCityWide.length ? (
          <div className="space-y-2 rounded-2xl bg-rose-50/50 p-2">
            <p className="px-1 text-[10px] font-bold tracking-[0.1em] text-rose-700 uppercase">Toàn thành phố</p>
            {visibleCityWide.map((c) => (
              <div key={c.id} className="flex items-center gap-2 rounded-xl bg-white p-2.5 ring-1 ring-rose-100">
                <span className="text-lg" aria-hidden>
                  {typeById.get(c.typeId)?.icon || '🏢'}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-slate-900">{c.name}</p>
                  <p className="truncate text-[11px] text-slate-500">{supportHoursLabel(c) ?? supportAreaLabel(c)}</p>
                </div>
                <a
                  href={telHref(c.phone)}
                  className="shrink-0 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50"
                >
                  📞 {formatSupportPhone(c.phone)}
                </a>
              </div>
            ))}
          </div>
        ) : null}

        {pinned ? (
          <div className="space-y-1.5 border-b border-dashed border-slate-200 pb-2">
            <p className="px-1 text-[10px] font-bold tracking-[0.1em] text-slate-400 uppercase">
              Đang chọn trên bản đồ
            </p>
            {renderCard(pinned)}
          </div>
        ) : null}
        {rows.map(renderCard)}

        {paged.error ? (
          <div className="rounded-xl bg-slate-50 px-3 py-3 text-center text-xs text-slate-600">
            {paged.error}{' '}
            <button type="button" onClick={paged.retry} className="font-bold underline">
              Thử lại
            </button>
          </div>
        ) : paged.hasMore || (paged.loading && !paged.loaded) ? (
          <div ref={paged.sentinelRef} className="py-3 text-center text-[11px] text-slate-400" aria-live="polite">
            {paged.loading ? 'Đang tải…' : 'Lướt để tải thêm'}
            {paged.loaded ? ` (${rows.length}/${paged.total})` : ''}
          </div>
        ) : paged.total > LIST_PAGE_SIZE ? (
          <p className="py-2 text-center text-[11px] text-slate-400">Đã hiện hết {paged.total} điểm</p>
        ) : null}
        {paged.loaded && !paged.error && paged.total === 0 && !pinned && visibleCityWide.length === 0 ? (
          <div className="px-2 py-8 text-center">
            {emptyTypeNames.length && !q.trim() ? (
              <>
                <p className="text-sm font-semibold text-slate-700">Chưa có đơn vị: {emptyTypeNames.join(', ')}</p>
                <p className="mt-1 text-xs text-slate-500">
                  Dữ liệu đang được cập nhật. Trường hợp khẩn cấp hãy gọi 113 · 114 · 115 · 111.
                </p>
              </>
            ) : (
              <p className="text-sm text-slate-500">Không có đơn vị phù hợp.</p>
            )}
          </div>
        ) : null}

        <div className="flex items-center gap-3 px-1 pt-2 pb-1 text-[10.5px] text-slate-500">
          <span className="flex items-center gap-1">
            <span className="h-3 w-3 rounded-full border-2 border-rose-500 bg-white" aria-hidden /> Khẩn cấp
          </span>
          {hasAdminTypes ? (
            <span className="flex items-center gap-1">
              <span className="h-3 w-3 rounded-full border-2 border-slate-400 bg-white" aria-hidden /> Hành chính
            </span>
          ) : null}
          <span className="flex items-center gap-1">
            <span
              className="h-3 w-3 rounded-full border-2 border-rose-600 bg-rose-100 ring-2 ring-rose-200"
              aria-hidden
            />{' '}
            Đang chọn
          </span>
          <span className="flex items-center gap-1">
            <span className="h-3 w-3 rounded-full border-2 border-white bg-blue-600 shadow" aria-hidden /> Bạn
          </span>
        </div>
      </div>
    </div>
  );
}
