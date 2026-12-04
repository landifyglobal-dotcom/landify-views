'use client';

import { cn } from '@/lib/cn';
import { telHref } from '@/lib/service-partners';
import { formatDistanceKm, formatSupportPhone, supportAreaLabel, supportHoursLabel } from '@/lib/support-contacts';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import type { EmergencyLayer, EmergencyRow } from './useEmergencyLayer';
import { LIST_PAGE_SIZE, useMapPanelList } from './usePagedList';

/**
 * Panel danh sách của bản đồ dịch vụ công /maps/dich-vu-cong — giao diện gọn, vàng chủ đạo,
 * không có phần khẩn cấp (SOS, 113/114/115/111…). Mỗi loại thông tin có công tắc bật/tắt trên bản đồ.
 */
export function PublicServiceListPanel({ layer }: { layer: EmergencyLayer }) {
  const {
    typeById,
    types,
    typeCounts,
    hiddenTypes,
    toggleTypeVisible,
    setAllTypesVisible,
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
  } = layer;
  const listRef = useRef<HTMLDivElement>(null);

  // Danh sách tải từng trang 10 điểm từ máy chủ; lướt tới cuối mới tải trang kế
  const { paged, rows, pinned } = useMapPanelList(layer, {
    typeIds: hiddenTypes.size ? types.filter((t) => !hiddenTypes.has(t.id)).map((t) => t.id) : undefined,
    rootRef: listRef,
    scrollTopOnReset: false,
  });

  // Chọn trên bản đồ → cuộn tới mục trong danh sách (chưa tải tới → ghim ở đầu danh sách)
  useEffect(() => {
    if (selectedId === null) return;
    listRef.current
      ?.querySelector(`[data-emergency-id="${selectedId}"]`)
      ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [selectedId]);

  const onCount = types.filter((t) => !hiddenTypes.has(t.id)).length;
  const allOn = onCount === types.length;

  const renderCard = ({ c, dist }: EmergencyRow) => {
    const type = typeById.get(c.typeId);
    const active = c.id === selectedId;
    return (
      <div
        key={c.id}
        data-emergency-id={c.id}
        className={cn(
          'rounded-2xl border p-3 transition',
          active
            ? 'border-amber-300 bg-amber-50/70 ring-1 ring-amber-200'
            : 'border-slate-200 bg-white hover:border-amber-200',
        )}
      >
        <button type="button" onClick={() => select(c.id)} className="block w-full text-left">
          <div className="flex items-start gap-2">
            <span
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-amber-400 bg-white text-sm"
              aria-hidden
            >
              {type?.icon || '🏢'}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm leading-snug font-bold text-slate-900">{c.name}</p>
              <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-500">
                {[type?.name, c.address].filter(Boolean).join(' · ')}
              </p>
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
                ? 'bg-[#F0CA22] text-slate-900 shadow-sm hover:brightness-95'
                : 'border border-amber-300 bg-white text-amber-800 hover:bg-amber-50',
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
      <div className="space-y-2.5 border-b border-amber-100 bg-gradient-to-b from-[#FEF9E1] to-white px-3 py-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h1 className="flex items-center gap-1.5 text-[15px] font-extrabold text-slate-900">
              <span
                className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-[#F0CA22] text-[13px]"
                aria-hidden
              >
                🏛️
              </span>
              Bản đồ dịch vụ công
            </h1>
            <p className="mt-0.5 text-[11px] text-slate-500">Cơ quan, đơn vị phục vụ người dân · TP. Cần Thơ</p>
          </div>
          <Link href="/maps" className="shrink-0 pt-0.5 text-[11px] font-semibold text-amber-700 hover:underline">
            ← Bản đồ tin đăng
          </Link>
        </div>

        <div className="flex gap-2">
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Tìm đơn vị, phường, địa chỉ…"
            className="h-10 min-w-0 flex-1 rounded-full border border-slate-200 bg-white px-4 text-sm outline-none placeholder:text-slate-400 focus:border-amber-400"
          />
          <button
            type="button"
            onClick={() => locate()}
            disabled={locating}
            className="inline-flex h-10 shrink-0 items-center gap-1 rounded-full bg-[#F0CA22] px-3 text-xs font-bold text-slate-900 shadow-sm transition hover:brightness-95 disabled:opacity-60"
          >
            📍 {locating ? 'Đang định vị…' : me ? 'Cập nhật' : 'Gần tôi'}
          </button>
        </div>
        {locError ? <p className="text-xs text-amber-800">{locError}</p> : null}
      </div>

      <div ref={listRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-3">
        {/* Loại thông tin — công tắc bật / tắt trên bản đồ */}
        <section aria-label="Loại thông tin" className="rounded-2xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between px-3 pt-2.5 pb-1.5">
            <h2 className="text-[11px] font-bold tracking-[0.1em] text-slate-500 uppercase">
              Loại thông tin
              <span className="ml-1.5 font-semibold tracking-normal text-slate-400 normal-case">
                {onCount}/{types.length} đang bật
              </span>
            </h2>
            <button
              type="button"
              onClick={() => setAllTypesVisible(!allOn)}
              className="text-[11px] font-semibold text-amber-700 hover:underline"
            >
              {allOn ? 'Tắt hết' : 'Bật hết'}
            </button>
          </div>
          <ul className="divide-y divide-slate-100">
            {types.map((t) => {
              const on = !hiddenTypes.has(t.id);
              const count = typeCounts.get(t.id) ?? 0;
              return (
                <li key={t.id}>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={on}
                    onClick={() => toggleTypeVisible(t.id)}
                    className="flex w-full items-center gap-2.5 px-3 py-2 text-left transition hover:bg-amber-50/60"
                  >
                    <span
                      className={cn(
                        'inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-sm',
                        on ? 'border-amber-300 bg-amber-50' : 'border-slate-200 bg-slate-50 grayscale',
                      )}
                      aria-hidden
                    >
                      {t.icon || '🏢'}
                    </span>
                    <span
                      className={cn(
                        'min-w-0 flex-1 truncate text-[13px] font-semibold',
                        on ? 'text-slate-800' : 'text-slate-400',
                      )}
                    >
                      {t.name}
                    </span>
                    <span className="shrink-0 text-[11px] text-slate-400">{count}</span>
                    <span
                      className={cn(
                        'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition',
                        on ? 'bg-[#F0CA22]' : 'bg-slate-200',
                      )}
                      aria-hidden
                    >
                      <span
                        className={cn(
                          'absolute h-4 w-4 rounded-full bg-white shadow transition-all',
                          on ? 'left-[18px]' : 'left-0.5',
                        )}
                      />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <p className="px-1 text-[11px] text-slate-500">
          {visible.length.toLocaleString('vi-VN')} điểm trên bản đồ{me ? ' · gần bạn trước' : ''}
        </p>

        {visibleCityWide.length ? (
          <div className="space-y-2 rounded-2xl bg-amber-50/60 p-2">
            <p className="px-1 text-[10px] font-bold tracking-[0.1em] text-amber-800 uppercase">Toàn thành phố</p>
            {visibleCityWide.map((c) => (
              <div key={c.id} className="flex items-center gap-2 rounded-xl bg-white p-2.5 ring-1 ring-amber-100">
                <span className="text-lg" aria-hidden>
                  {typeById.get(c.typeId)?.icon || '🏢'}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-slate-900">{c.name}</p>
                  <p className="truncate text-[11px] text-slate-500">{supportHoursLabel(c) ?? supportAreaLabel(c)}</p>
                </div>
                <a
                  href={telHref(c.phone)}
                  className="shrink-0 rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-50"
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
          <div className="px-2 py-6 text-center">
            {onCount === 0 ? (
              <>
                <p className="text-sm font-semibold text-slate-700">Đang tắt tất cả loại thông tin</p>
                <button
                  type="button"
                  onClick={() => setAllTypesVisible(true)}
                  className="mt-2 rounded-full bg-[#F0CA22] px-3 py-1.5 text-xs font-bold text-slate-900"
                >
                  Bật lại tất cả
                </button>
              </>
            ) : (
              <p className="text-sm text-slate-500">
                {q.trim() ? 'Không có đơn vị phù hợp.' : 'Chưa có đơn vị thuộc các loại đang bật.'}
              </p>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
