'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  deleteSearchAlertAction,
  getSearchAlertMatchesAction,
  listSearchAlertsAction,
  updateSearchAlertAction,
} from '@/app/actions/search-alerts.actions';
import {
  describeSearchAlert,
  formatPriceCompact,
  MAX_SEARCH_ALERTS,
  type SearchAlert,
  type SearchAlertListing,
} from '@/lib/search-alerts';

import {
  D,
  draftFromAlert,
  draftFromFilters,
  Icon,
  SearchAlertForm,
  type MapFiltersSnapshot,
  type SearchAlertDraft,
} from '@/components/search-alerts/SearchAlertForm';

export { draftFromFilters, type MapFiltersSnapshot, type SearchAlertDraft };

type Props = {
  isLoggedIn: boolean;
  onClose: () => void;
  wardOptions: Array<{ code: string; name: string }>;
  roomTypeOptions: string[];
  amenityGroups: Array<{ id: string; label: string; items: string[] }>;
  /** Bộ lọc đang áp dụng trên bản đồ (để "Lấy theo bộ lọc hiện tại") */
  currentFilters: MapFiltersSnapshot;
  getWardGeometry: (code: string) => Record<string, unknown> | null;
  /** Bật công cụ ghim; bản đồ ghi điểm vào draft rồi mở lại panel */
  onPickPoint: () => void;
  draft: SearchAlertDraft | null;
  onDraftChange: (draft: SearchAlertDraft | null) => void;
  /** Mở thẳng danh sách phòng của 1 yêu cầu (từ link email / thông báo) */
  focusAlertId?: string | null;
  onFocusHandled?: () => void;
  /** Chọn tin: có trên bản đồ → mở chi tiết; không có → mở trang tin */
  onSelectListing: (item: SearchAlertListing) => void;
  onApplyToMap: (alert: SearchAlert) => void;
};


/* ------------------------------------------------------------- list rows */

function ListingRow({ item, onSelect }: { item: SearchAlertListing; onSelect: (item: SearchAlertListing) => void }) {
  const price =
    item.priceMax && item.priceMax > item.price
      ? `${formatPriceCompact(item.price)} – ${formatPriceCompact(item.priceMax)}`
      : formatPriceCompact(item.price);
  return (
    <li>
      <button type="button" onClick={() => onSelect(item)} className="flex w-full gap-2.5 px-3 py-2 text-left transition hover:bg-slate-50">
        {item.coverImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.coverImage} alt="" className="h-12 w-14 shrink-0 rounded-md object-cover" loading="lazy" />
        ) : (
          <span className="h-12 w-14 shrink-0 rounded-md bg-slate-100" />
        )}
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold text-slate-900">{item.title}</span>
            {item.isNew ? (
              <span className="shrink-0 rounded bg-rose-50 px-1 text-[9.5px] font-bold text-rose-600">MỚI</span>
            ) : null}
          </span>
          <span className="block text-[12px] font-bold text-[#0F766E]">
            {price}
            <span className="font-medium text-slate-500">
              {' '}
              · {item.area} m² · {item.roomType}
            </span>
          </span>
          {item.address ? <span className="block truncate text-[11px] text-slate-400">{item.address}</span> : null}
        </span>
      </button>
    </li>
  );
}

/* ----------------------------------------------------------------- panel */

/**
 * Panel "Tìm trọ" trên bản đồ: đăng ký yêu cầu (bộ lọc + phường hoặc điểm + bán kính),
 * xem phòng đang phù hợp; hệ thống tự gửi thông báo / email khi có phòng mới khớp.
 */
export function MapSearchAlertsPanel({
  isLoggedIn,
  onClose,
  wardOptions,
  roomTypeOptions,
  amenityGroups,
  currentFilters,
  getWardGeometry,
  onPickPoint,
  draft,
  onDraftChange,
  focusAlertId,
  onFocusHandled,
  onSelectListing,
  onApplyToMap,
}: Props) {
  const [alerts, setAlerts] = useState<SearchAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [matchesFor, setMatchesFor] = useState<SearchAlert | null>(null);
  const [matches, setMatches] = useState<{ total: number; items: SearchAlertListing[] } | null>(null);
  const [matchesLoading, setMatchesLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const r = await listSearchAlertsAction().catch(() => ({ data: null, error: 'Không tải được danh sách.' }));
    setAlerts(r.data ?? []);
    setError(r.error);
    setLoading(false);
    return r.data ?? [];
  }, []);

  useEffect(() => {
    if (!isLoggedIn) {
      setLoading(false);
      return;
    }
    void load();
  }, [isLoggedIn, load]);

  const openMatches = useCallback(async (alert: SearchAlert) => {
    setMatchesFor(alert);
    setMatches(null);
    setMatchesLoading(true);
    const r = await getSearchAlertMatchesAction(alert.id).catch(() => ({ data: null, error: 'Không tải được phòng phù hợp.' }));
    setMatches(r.data ?? { total: 0, items: [] });
    if (r.error) setError(r.error);
    setMatchesLoading(false);
  }, []);

  // Link từ email / thông báo: /maps?searchAlert=<id>
  const focusRef = useRef(focusAlertId);
  useEffect(() => {
    const id = focusRef.current;
    if (!id || loading) return;
    focusRef.current = null;
    const found = alerts.find((a) => a.id === id);
    if (found) void openMatches(found);
    onFocusHandled?.();
  }, [alerts, loading, openMatches, onFocusHandled]);

  const wardName = (code: string) => wardOptions.find((w) => w.code === code)?.name ?? '';


  const toggle = async (alert: SearchAlert, patch: Partial<Pick<SearchAlert, 'emailEnabled' | 'isActive'>>) => {
    setAlerts((prev) => prev.map((a) => (a.id === alert.id ? { ...a, ...patch } : a)));
    const r = await updateSearchAlertAction(alert.id, patch);
    if (r.error) {
      setError(r.error);
      setAlerts((prev) => prev.map((a) => (a.id === alert.id ? alert : a)));
    }
  };

  const remove = async (alert: SearchAlert) => {
    if (!confirm(`Xoá yêu cầu "${alert.name}"?`)) return;
    const r = await deleteSearchAlertAction(alert.id);
    if (r.error) setError(r.error);
    else setAlerts((prev) => prev.filter((a) => a.id !== alert.id));
  };

  const startCreate = () => {
    setError(null);
    onDraftChange(draftFromFilters(currentFilters, currentFilters.wardCode ? wardName(currentFilters.wardCode) : null));
  };


  /* ---------------------------------------------------------- render */

  const header = (title: string, onBack?: () => void) => (
    <div className="flex shrink-0 items-center gap-2 border-b border-slate-100 px-3 py-2">
      {onBack ? (
        <button
          type="button"
          onClick={onBack}
          className="-ml-1 inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
          aria-label="Quay lại"
        >
          <Icon d={D.back} />
        </button>
      ) : (
        <span className="text-[#0F766E]">
          <Icon d={D.radar} />
        </span>
      )}
      <h2 className="min-w-0 flex-1 truncate text-[15px] font-bold text-slate-900">{title}</h2>
      <button
        type="button"
        onClick={onClose}
        className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
        aria-label="Đóng Tìm trọ"
      >
        <Icon d={D.close} />
      </button>
    </div>
  );

  const errorBar = error ? (
    <p className="mx-3 mt-2 rounded-lg bg-rose-50 px-2.5 py-1.5 text-[12px] text-rose-700">{error}</p>
  ) : null;

  if (!isLoggedIn) {
    return (
      <div className="flex h-full min-h-0 flex-col bg-white">
        {header('Tìm trọ')}
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#CCFBF1] text-[#0F766E]">
            <Icon d={D.radar} className="h-6 w-6" />
          </span>
          <p className="text-[14px] font-bold text-slate-900">Đăng ký tìm trọ phù hợp</p>
          <p className="text-[12.5px] leading-relaxed text-slate-600">
            Chọn khu vực (phường/xã hoặc một điểm và bán kính), giá, diện tích, tiện nghi. Khi có phòng{' '}
            <b>đăng mới sau khi bạn đăng ký</b> và phù hợp nhu cầu, hệ thống tự lọc và gửi thông báo qua email.
          </p>
          <Link href="/login?next=%2Fmaps" className="rounded-full bg-[#115E59] px-4 py-1.5 text-[12.5px] font-semibold text-white">
            Đăng nhập để đăng ký
          </Link>
        </div>
      </div>
    );
  }

  /* ----- form ----- */
  if (draft) {
    return (
      <div className="flex h-full min-h-0 flex-col bg-white">
        {header(draft.editingId ? 'Sửa yêu cầu tìm trọ' : 'Yêu cầu tìm trọ mới', () => onDraftChange(null))}
        <SearchAlertForm
          draft={draft}
          onDraftChange={onDraftChange}
          onCancel={() => onDraftChange(null)}
          onSaved={() => {
            onDraftChange(null);
            void load();
          }}
          wardOptions={wardOptions}
          roomTypeOptions={roomTypeOptions}
          amenityGroups={amenityGroups}
          getWardGeometry={getWardGeometry}
          currentFilters={currentFilters}
          filtersHint="Lấy theo bộ lọc đang áp dụng trên bản đồ"
          pointPicker={{ kind: 'map', onPickPoint }}
        />
      </div>
    );
  }


  /* ----- matches ----- */
  if (matchesFor) {
    return (
      <div className="flex h-full min-h-0 flex-col bg-white">
        {header(matchesFor.name, () => setMatchesFor(null))}
        <div className="flex shrink-0 items-center gap-2 px-3 py-1.5">
          <p className="min-w-0 flex-1 truncate text-[11.5px] text-slate-500">{describeSearchAlert(matchesFor).join(' · ')}</p>
          <button
            type="button"
            onClick={() => onApplyToMap(matchesFor)}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#F0FDFA] px-2 py-1 text-[11.5px] font-semibold text-[#0F766E] hover:bg-[#CCFBF1]"
          >
            <Icon d={D.map} className="h-3.5 w-3.5" />
            Lọc trên bản đồ
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto border-t border-slate-100" style={{ scrollbarGutter: 'stable' }}>
          {matchesLoading ? (
            <p className="px-3 py-8 text-center text-[12px] text-slate-400">Đang tải phòng phù hợp…</p>
          ) : !matches || matches.items.length === 0 ? (
            <p className="px-4 py-10 text-center text-[12.5px] text-slate-500">
              Chưa có phòng phù hợp. Hệ thống sẽ báo cho bạn ngay khi có phòng mới.
            </p>
          ) : (
            <>
              <p className="px-3 pt-2 text-[11px] text-slate-400">
                <b className="font-semibold">{matches.total} phòng đang phù hợp</b> · nhãn{' '}
                <b className="text-rose-600">MỚI</b> = đăng sau khi đăng ký, đã gửi cho bạn
              </p>
              <ul className="divide-y divide-slate-100">
                {matches.items.map((item) => (
                  <ListingRow key={item.id} item={item} onSelect={onSelectListing} />
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
    );
  }

  /* ----- list ----- */
  const canCreate = alerts.length < MAX_SEARCH_ALERTS;
  return (
    <div className="flex h-full min-h-0 flex-col bg-white">
      {header('Tìm trọ')}
      {errorBar}
      <div className="flex shrink-0 items-center gap-2 px-3 py-2">
        <p className="min-w-0 flex-1 text-[11.5px] leading-snug text-slate-500">
          Chỉ gửi <b className="text-slate-700">tin đăng sau khi bạn đăng ký</b> và phù hợp — qua thông báo &amp; email.
        </p>
        <button
          type="button"
          disabled={!canCreate}
          onClick={startCreate}
          title={canCreate ? 'Tạo yêu cầu tìm trọ' : `Tối đa ${MAX_SEARCH_ALERTS} yêu cầu`}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#115E59] px-2.5 py-1.5 text-[12px] font-bold text-white transition hover:brightness-110 disabled:opacity-40"
        >
          <Icon d={D.plus} className="h-3.5 w-3.5" />
          Tạo yêu cầu
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto border-t border-slate-100" style={{ scrollbarGutter: 'stable' }}>
        {loading ? (
          <p className="px-3 py-8 text-center text-[12px] text-slate-400">Đang tải…</p>
        ) : alerts.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <span className="mx-auto inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#CCFBF1] text-[#0F766E]">
              <Icon d={D.radar} className="h-5 w-5" />
            </span>
            <p className="mt-2 text-[13px] font-semibold text-slate-800">Chưa có yêu cầu tìm trọ</p>
            <p className="mt-1 text-[12px] text-slate-500">
              Bấm <b>Tạo yêu cầu</b> — form tự lấy theo bộ lọc &amp; điểm ghim đang dùng trên bản đồ.
            </p>
          </div>
        ) : (
          <ul className="space-y-2 p-3">
            {alerts.map((a) => (
              <li key={a.id} className={`rounded-xl border p-2.5 ${a.isActive ? 'border-slate-200' : 'border-dashed border-slate-200 opacity-70'}`}>
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-bold text-slate-900">{a.name}</p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {describeSearchAlert(a).map((chip) => (
                        <span key={chip} className="rounded bg-slate-100 px-1.5 py-px text-[10.5px] font-medium text-slate-600">
                          {chip}
                        </span>
                      ))}
                    </div>
                  </div>
                  {!a.isActive ? (
                    <span className="shrink-0 rounded bg-slate-100 px-1.5 py-px text-[10px] font-semibold text-slate-500">Tạm dừng</span>
                  ) : null}
                </div>
                <div className="mt-2 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => void openMatches(a)}
                    className="mr-auto rounded-lg bg-[#F0FDFA] px-2 py-1 text-[11.5px] font-semibold text-[#0F766E] hover:bg-[#CCFBF1]"
                  >
                    {a.matchCount} phòng phù hợp ›
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggle(a, { emailEnabled: !a.emailEnabled })}
                    className={`inline-flex h-7 w-7 items-center justify-center rounded-lg ${a.emailEnabled ? 'text-[#0F766E] hover:bg-[#F0FDFA]' : 'text-slate-300 hover:bg-slate-100'}`}
                    title={a.emailEnabled ? 'Đang gửi email — bấm để tắt' : 'Đã tắt email — bấm để bật'}
                    aria-pressed={a.emailEnabled}
                  >
                    <Icon d={D.mail} />
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggle(a, { isActive: !a.isActive })}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                    title={a.isActive ? 'Tạm dừng' : 'Tiếp tục theo dõi'}
                  >
                    <Icon d={a.isActive ? D.pause : D.play} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      onDraftChange(draftFromAlert(a));
                    }}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                    title="Sửa"
                  >
                    <Icon d={D.edit} />
                  </button>
                  <button
                    type="button"
                    onClick={() => void remove(a)}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    title="Xoá"
                  >
                    <Icon d={D.trash} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
