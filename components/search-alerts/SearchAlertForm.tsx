'use client';

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  createSearchAlertAction,
  previewSearchAlertAction,
  updateSearchAlertAction,
} from '@/app/actions/search-alerts.actions';
import { PointPickerMap } from '@/components/search-alerts/PointPickerMap';
import { SEARCH_ALERT_ICON_PATH } from '@/components/icons/SearchAlertIcon';
import {
  formatPriceCompact,
  MAX_SEARCH_ALERT_WARDS,
  SEARCH_ALERT_RADIUS_OPTIONS,
  type SearchAlert,
  type SearchAlertAreaMode,
  type SearchAlertCriteria,
  type SearchAlertInput,
  type SearchAlertServiceFee,
} from '@/lib/search-alerts';
import { AmenityGroupIcon, AmenityIcon, FilterIcon, FilterLabel, RoomTypeIcon, type FilterSection } from '@/components/icons/FilterIcons';

/**
 * Form đăng ký / sửa yêu cầu Tìm trọ — dùng chung cho panel bản đồ (/maps) và modal trang /tin-dang-tro.
 * Gồm: khu vực (toàn TP / nhiều phường / điểm + bán kính), giá (thanh trượt), diện tích, phí dịch vụ,
 * loại phòng, tiện nghi theo mục, email; chân form xem trước số phòng đang phù hợp.
 */

/* ------------------------------------------------------------------ types */

/** Bản nháp form — giữ ở bản đồ để không mất khi tạm đóng panel đi ghim điểm. */
export type SearchAlertDraft = {
  editingId: string | null;
  name: string;
  areaMode: SearchAlertAreaMode;
  /** Nhiều phường/xã (khớp 1 trong số đó) */
  wardCodes: string[];
  pin: { lat: number; lng: number } | null;
  radiusKm: number;
  roomTypes: string[];
  amenities: string[];
  serviceFee: SearchAlertServiceFee;
  /** Giá (VND) — 0 = không giới hạn đầu đó (kéo về mút thanh trượt) */
  priceMin: number;
  priceMax: number;
  areaMin: string;
  emailEnabled: boolean;
};

export type MapFiltersSnapshot = {
  criteria: SearchAlertCriteria;
  wardCode: string | null;
  pin: { lat: number; lng: number } | null;
  radiusKm: number;
};

/* ---------------------------------------------------------------- helpers */

/** Thanh trượt giá thuê: 500.000 – 12.000.000, mút trái / phải = không giới hạn. */
const PRICE_SLIDER_MIN = 500_000;
const PRICE_SLIDER_MAX = 12_000_000;
const PRICE_SLIDER_STEP = 100_000;

/** Đưa giá về thang trượt: ≤ 500k → 0 (không giới hạn dưới), ≥ 12 tr → 0 (không giới hạn trên). */
function normalizePriceRange(min: number, max: number) {
  let lo = min > PRICE_SLIDER_MIN ? Math.min(min, PRICE_SLIDER_MAX - PRICE_SLIDER_STEP) : 0;
  const hi = max > 0 && max < PRICE_SLIDER_MAX ? Math.max(max, PRICE_SLIDER_MIN + PRICE_SLIDER_STEP) : 0;
  if (hi > 0 && lo >= hi) lo = Math.max(0, hi - PRICE_SLIDER_STEP);
  return { priceMin: lo, priceMax: hi };
}

function nearestRadius(km: number) {
  return SEARCH_ALERT_RADIUS_OPTIONS.reduce(
    (best, r) => (Math.abs(r - km) < Math.abs(best - km) ? r : best),
    SEARCH_ALERT_RADIUS_OPTIONS[1] as number,
  );
}

export function draftFromFilters(f: MapFiltersSnapshot, wardName?: string | null): SearchAlertDraft {
  const areaMode: SearchAlertAreaMode = f.pin ? 'radius' : f.wardCode ? 'ward' : 'all';
  const c = f.criteria;
  const parts = [
    f.pin ? `Bán kính ${f.radiusKm} km` : wardName || null,
    c.priceMax > 0 ? `dưới ${formatPriceCompact(c.priceMax)}` : null,
  ].filter(Boolean);
  return {
    editingId: null,
    name: parts.length ? `Tìm trọ ${parts.join(', ')}` : 'Tìm trọ phù hợp',
    areaMode,
    wardCodes: f.wardCode ? [f.wardCode] : [],
    pin: f.pin,
    radiusKm: nearestRadius(f.radiusKm || 3),
    roomTypes: [...c.roomTypes],
    amenities: [...c.amenities],
    serviceFee: c.serviceFeeFilter,
    ...normalizePriceRange(c.priceMin, c.priceMax),
    areaMin: c.areaMin > 0 ? String(c.areaMin) : '',
    emailEnabled: true,
  };
}

export function draftFromAlert(a: SearchAlert): SearchAlertDraft {
  return {
    editingId: a.id,
    name: a.name,
    areaMode: a.areaMode,
    wardCodes: a.wardCodes?.length ? [...a.wardCodes] : a.wardCode ? [a.wardCode] : [],
    pin: a.centerLat != null && a.centerLng != null ? { lat: a.centerLat, lng: a.centerLng } : null,
    radiusKm: nearestRadius(a.radiusKm ?? 3),
    roomTypes: [...a.criteria.roomTypes],
    amenities: [...a.criteria.amenities],
    serviceFee: a.criteria.serviceFeeFilter,
    ...normalizePriceRange(a.criteria.priceMin, a.criteria.priceMax),
    areaMin: a.criteria.areaMin > 0 ? String(a.criteria.areaMin) : '',
    emailEnabled: a.emailEnabled,
  };
}

/* ------------------------------------------------------------------ icons */
// Icon mục lọc / tiện nghi / loại phòng: '@/components/icons/FilterIcons'

export function Icon({ d, className = 'h-4 w-4' }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

export const D = {
  radar: SEARCH_ALERT_ICON_PATH,
  close: 'M6 6l12 12M18 6 6 18',
  back: 'm14.5 6-6 6 6 6',
  plus: 'M12 5v14M5 12h14',
  mail: 'M3.5 6.5h17v11h-17zM4.5 7.5l7.5 6 7.5-6',
  pause: 'M9 6v12M15 6v12',
  play: 'm8 5.5 10 6.5-10 6.5z',
  edit: 'M4 20h4L19 9l-4-4L4 16v4Z',
  trash: 'M4 7h16M9 7V4.5h6V7m-8 0 1 13h8l1-13',
  pin: 'M12 21s6-5.2 6-10a6 6 0 1 0-12 0c0 4.8 6 10 6 10Z M12 13a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
  map: 'M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6 9 4Zm0 0v14m6-12v14',
  filter: 'M4 6h16M7 12h10M10 18h4',
};

/* ------------------------------------------------------------ primitives */

function Section({
  title,
  icon,
  children,
  aside,
}: {
  title: string;
  icon?: FilterSection;
  children: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <section className="space-y-1.5">
      <div className="flex items-center justify-between">
        <h4 className="flex text-[10.5px] font-bold tracking-[0.12em] text-slate-500 uppercase">
          {icon ? <FilterLabel icon={icon}>{title}</FilterLabel> : title}
        </h4>
        {aside}
      </div>
      {children}
    </section>
  );
}

function Chip({
  active,
  onClick,
  icon,
  children,
}: {
  active: boolean;
  onClick: () => void;
  /** Icon nhỏ trước nhãn (tiện nghi / loại phòng) — nhận className màu theo trạng thái */
  icon?: (className: string) => ReactNode;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex items-center gap-1.5 rounded-full border py-1 text-[11.5px] font-semibold transition ${
        icon ? 'pr-2.5 pl-2' : 'px-2.5'
      } ${
        active ? 'border-[#115E59] bg-[#115E59] text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
      }`}
    >
      {icon ? icon(`h-3.5 w-3.5 shrink-0 ${active ? '' : 'text-[#115E59]'}`) : null}
      {children}
    </button>
  );
}

function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (v: T) => void;
}) {
  return (
    <div className="grid rounded-lg bg-slate-100 p-0.5" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          aria-pressed={value === o.value}
          className={`rounded-md px-2 py-1 text-[11.5px] font-semibold transition ${
            value === o.value ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

const inputCls =
  'h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-[13px] text-slate-900 outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/15';

/* ------------------------------------------------------ price range slider */

function priceSliderLabel(min: number, max: number) {
  if (!min && !max) return 'Mọi mức giá';
  if (!max) return `Từ ${formatPriceCompact(min)}`;
  if (!min) return `Đến ${formatPriceCompact(max)}`;
  return `${formatPriceCompact(min)} – ${formatPriceCompact(max)}`;
}

/**
 * Thanh trượt 2 đầu cho giá thuê (500k – 12 tr, bước 100k).
 * Giá trị 0 = không giới hạn: đầu trái ở mút 500k, đầu phải ở mút 12 tr ("12 tr+").
 */
function PriceRangeSlider({
  min,
  max,
  onChange,
}: {
  min: number;
  max: number;
  onChange: (min: number, max: number) => void;
}) {
  const lo = min > 0 ? min : PRICE_SLIDER_MIN;
  const hi = max > 0 ? max : PRICE_SLIDER_MAX;
  const span = PRICE_SLIDER_MAX - PRICE_SLIDER_MIN;
  const pct = (v: number) => ((v - PRICE_SLIDER_MIN) / span) * 100;

  const setLo = (raw: number) => {
    const v = Math.min(raw, hi - PRICE_SLIDER_STEP);
    onChange(v <= PRICE_SLIDER_MIN ? 0 : v, max);
  };
  const setHi = (raw: number) => {
    const v = Math.max(raw, lo + PRICE_SLIDER_STEP);
    onChange(min, v >= PRICE_SLIDER_MAX ? 0 : v);
  };

  return (
    <div
      className={`rounded-lg border px-2.5 py-2 ${
        min || max ? 'border-[#115E59]/40 bg-[#F0FDFA]' : 'border-slate-200 bg-slate-50'
      }`}
    >
      <div className="flex items-baseline justify-between">
        <p className="text-[13px] font-bold tabular-nums text-[#115E59]">{priceSliderLabel(min, max)}</p>
        {min || max ? (
          <button
            type="button"
            onClick={() => onChange(0, 0)}
            className="text-[11px] font-semibold text-slate-400 hover:text-slate-600"
          >
            Đặt lại
          </button>
        ) : null}
      </div>
      <div className="relative mt-1.5 h-7 select-none">
        <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-slate-200" />
        <div
          className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-[#115E59]"
          style={{ left: `${pct(lo)}%`, right: `${100 - pct(hi)}%` }}
        />
        <input
          type="range"
          min={PRICE_SLIDER_MIN}
          max={PRICE_SLIDER_MAX}
          step={PRICE_SLIDER_STEP}
          value={lo}
          aria-label="Giá từ"
          aria-valuetext={min ? formatPriceCompact(min) : 'Không giới hạn dưới'}
          onChange={(e) => setLo(Number(e.target.value))}
          className="alert-price-range absolute inset-x-0 top-0 z-20 h-7 w-full appearance-none bg-transparent"
        />
        <input
          type="range"
          min={PRICE_SLIDER_MIN}
          max={PRICE_SLIDER_MAX}
          step={PRICE_SLIDER_STEP}
          value={hi}
          aria-label="Giá đến"
          aria-valuetext={max ? formatPriceCompact(max) : 'Không giới hạn trên'}
          onChange={(e) => setHi(Number(e.target.value))}
          className="alert-price-range absolute inset-x-0 top-0 z-30 h-7 w-full appearance-none bg-transparent"
        />
      </div>
      {/* Mốc đặt đúng vị trí giá trị trên thang 500k – 12 tr */}
      <div className="relative h-3.5 text-[10px] tabular-nums text-slate-400">
        {[
          { v: PRICE_SLIDER_MIN, label: '500k' },
          { v: 3_000_000, label: '3 tr' },
          { v: 6_000_000, label: '6 tr' },
          { v: 9_000_000, label: '9 tr' },
          { v: PRICE_SLIDER_MAX, label: '12 tr+' },
        ].map((t, i, arr) => (
          <span
            key={t.v}
            className="absolute top-0"
            style={{
              left: `${pct(t.v)}%`,
              transform: i === 0 ? 'none' : i === arr.length - 1 ? 'translateX(-100%)' : 'translateX(-50%)',
            }}
          >
            {t.label}
          </span>
        ))}
      </div>
      <style>{`
        .alert-price-range { pointer-events: none; }
        .alert-price-range::-webkit-slider-thumb {
          pointer-events: auto;
          -webkit-appearance: none;
          appearance: none;
          height: 18px;
          width: 18px;
          border-radius: 9999px;
          background: #115E59;
          border: 2px solid #fff;
          box-shadow: 0 1px 4px rgba(15,23,42,0.25);
          cursor: pointer;
        }
        .alert-price-range::-moz-range-thumb {
          pointer-events: auto;
          height: 18px;
          width: 18px;
          border-radius: 9999px;
          background: #115E59;
          border: 2px solid #fff;
          box-shadow: 0 1px 4px rgba(15,23,42,0.25);
          cursor: pointer;
        }
        .alert-price-range::-webkit-slider-runnable-track,
        .alert-price-range::-moz-range-track {
          background: transparent;
          border: none;
          height: 8px;
        }
      `}</style>
    </div>
  );
}

/* --------------------------------------------------- amenity group picker */

/**
 * Tiện nghi chia theo mục (cùng nhóm với bộ lọc bản đồ): mỗi mục 1 dòng gập/mở,
 * hiện số đã chọn; mục đang có lựa chọn + mục đầu tiên mở sẵn.
 */
function AmenityGroupsPicker({
  groups,
  value,
  onChange,
}: {
  groups: Array<{ id: string; label: string; items: string[] }>;
  value: string[];
  onChange: (next: string[]) => void;
}) {
  const [open, setOpen] = useState<Set<string>>(() => {
    const init = new Set<string>();
    if (groups[0]) init.add(groups[0].id);
    for (const g of groups) if (g.items.some((i) => value.includes(i))) init.add(g.id);
    return init;
  });
  const known = useMemo(() => new Set(groups.flatMap((g) => g.items)), [groups]);
  // Tiện nghi đã chọn nhưng không còn trong danh mục (vd. lấy từ yêu cầu cũ)
  const orphans = value.filter((a) => !known.has(a));

  const toggleItem = (item: string) =>
    onChange(value.includes(item) ? value.filter((x) => x !== item) : [...value, item]);
  const toggleGroup = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200">
      {groups.map((g) => {
        const picked = g.items.filter((i) => value.includes(i)).length;
        const isOpen = open.has(g.id);
        return (
          <div key={g.id}>
            <button
              type="button"
              onClick={() => toggleGroup(g.id)}
              aria-expanded={isOpen}
              className="flex w-full items-center gap-2 px-2.5 py-1.5 text-left hover:bg-slate-50"
            >
              <AmenityGroupIcon id={g.id} label={g.label} className="h-4 w-4 shrink-0 text-slate-400" />
              <span className="min-w-0 flex-1 truncate text-[12px] font-semibold text-slate-700">{g.label}</span>
              <span
                className={`shrink-0 rounded-full px-1.5 py-px text-[10px] font-bold tabular-nums ${
                  picked > 0 ? 'bg-[#115E59] text-white' : 'bg-slate-100 text-slate-400'
                }`}
              >
                {picked}/{g.items.length}
              </span>
              <svg
                viewBox="0 0 20 20"
                className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition ${isOpen ? 'rotate-180' : ''}`}
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden
              >
                <path d="m5 7.5 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            {isOpen ? (
              <div className="flex flex-wrap gap-1.5 px-2.5 pt-0.5 pb-2">
                {g.items.map((item) => (
                  <Chip
                    key={item}
                    active={value.includes(item)}
                    onClick={() => toggleItem(item)}
                    icon={(cls) => <AmenityIcon label={item} className={cls} />}
                  >
                    {item}
                  </Chip>
                ))}
              </div>
            ) : null}
          </div>
        );
      })}
      {orphans.length > 0 ? (
        <div className="px-2.5 py-1.5">
          <p className="pb-1 text-[11px] font-semibold text-slate-500">Khác (đã chọn)</p>
          <div className="flex flex-wrap gap-1.5">
            {orphans.map((a) => (
              <Chip key={a} active onClick={() => toggleItem(a)} icon={(cls) => <AmenityIcon label={a} className={cls} />}>
                {a}
              </Chip>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------ ward multi-select */

/** Bỏ dấu để tìm phường không cần gõ dấu ("an binh" → "An Bình"). */
function foldVi(text: string) {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

/** Chọn nhiều phường/xã: chip đã chọn + ô tìm + danh sách tick (tối đa MAX_SEARCH_ALERT_WARDS). */
function WardMultiSelect({
  options,
  value,
  onChange,
}: {
  options: Array<{ code: string; name: string }>;
  value: string[];
  onChange: (codes: string[]) => void;
}) {
  const [query, setQuery] = useState('');
  const nameOf = (code: string) => options.find((o) => o.code === code)?.name ?? code;
  const full = value.length >= MAX_SEARCH_ALERT_WARDS;
  const filtered = useMemo(() => {
    const q = foldVi(query.trim());
    const list = q ? options.filter((o) => foldVi(o.name).includes(q)) : options;
    // Phường đã chọn lên đầu để dễ bỏ chọn
    return [...list].sort((a, b) => Number(value.includes(b.code)) - Number(value.includes(a.code)));
  }, [options, query, value]);

  const toggle = (code: string) => {
    if (value.includes(code)) onChange(value.filter((c) => c !== code));
    else if (!full) onChange([...value, code]);
  };

  return (
    <div className="overflow-hidden rounded-lg border border-slate-200">
      {value.length > 0 ? (
        <div className="flex flex-wrap gap-1 border-b border-slate-100 p-1.5">
          {value.map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => toggle(code)}
              className="inline-flex items-center gap-1 rounded-full bg-[#115E59] py-0.5 pr-1.5 pl-2 text-[11px] font-semibold text-white"
              title="Bỏ chọn"
            >
              {nameOf(code)}
              <span aria-hidden>×</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => onChange([])}
            className="px-1 text-[11px] font-semibold text-slate-400 hover:text-slate-600"
          >
            Bỏ hết
          </button>
        </div>
      ) : null}
      <input
        className="h-8 w-full border-b border-slate-100 px-2.5 text-[12.5px] outline-none placeholder:text-slate-400"
        placeholder={`Tìm phường/xã… (chọn tối đa ${MAX_SEARCH_ALERT_WARDS})`}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <ul className="max-h-40 overflow-y-auto py-0.5" role="listbox" aria-multiselectable="true">
        {filtered.length === 0 ? (
          <li className="px-2.5 py-2 text-[12px] text-slate-400">Không tìm thấy phường/xã</li>
        ) : (
          filtered.map((o) => {
            const checked = value.includes(o.code);
            const disabled = !checked && full;
            return (
              <li key={o.code}>
                <label
                  className={`flex items-center gap-2 px-2.5 py-1 text-[12.5px] ${
                    disabled ? 'cursor-not-allowed text-slate-300' : 'cursor-pointer text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="checkbox"
                    className="h-3.5 w-3.5 accent-[#0F766E]"
                    checked={checked}
                    disabled={disabled}
                    onChange={() => toggle(o.code)}
                  />
                  <span className={checked ? 'font-semibold text-slate-900' : ''}>{o.name}</span>
                </label>
              </li>
            );
          })
        )}
      </ul>
      <p className="border-t border-slate-100 px-2.5 py-1 text-[10.5px] text-slate-400">
        Đã chọn {value.length}/{MAX_SEARCH_ALERT_WARDS} — phòng thuộc 1 trong các phường đã chọn
      </p>
    </div>
  );
}


/* ------------------------------------------------------------------ form */

type SearchAlertFormProps = {
  draft: SearchAlertDraft;
  onDraftChange: (draft: SearchAlertDraft) => void;
  onCancel: () => void;
  onSaved: (alert: SearchAlert) => void;
  wardOptions: Array<{ code: string; name: string }>;
  roomTypeOptions: string[];
  amenityGroups: Array<{ id: string; label: string; items: string[] }>;
  getWardGeometry: (code: string) => Record<string, unknown> | null;
  /** Bộ lọc đang dùng (bản đồ / danh sách tin) — có thì hiện nút "Theo bộ lọc" */
  currentFilters?: MapFiltersSnapshot;
  filtersHint?: string;
  /**
   * Cách chọn điểm cho "Điểm + bán kính":
   * - map: ghim trên bản đồ lớn (panel /maps) — gọi onPickPoint
   * - inline: bản đồ nhỏ ngay trong form (modal /tin-dang-tro)
   */
  pointPicker: { kind: 'map'; onPickPoint: () => void } | { kind: 'inline' };
  submitLabel?: string;
};

export function SearchAlertForm({
  draft,
  onDraftChange,
  onCancel,
  onSaved,
  wardOptions,
  roomTypeOptions,
  amenityGroups,
  getWardGeometry,
  currentFilters,
  filtersHint = 'Lấy theo bộ lọc đang áp dụng',
  pointPicker,
  submitLabel = 'Đăng ký',
}: SearchAlertFormProps) {
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState<{ total: number } | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const patchDraft = (patch: Partial<SearchAlertDraft>) => onDraftChange({ ...draft, ...patch });

  const wardName = (code: string) => wardOptions.find((w) => w.code === code)?.name ?? '';

  const buildInput = useCallback(
    (d: SearchAlertDraft): SearchAlertInput | { invalid: string } => {
      const criteria: SearchAlertCriteria = {
        roomTypes: d.roomTypes,
        amenities: d.amenities,
        serviceFeeFilter: d.serviceFee,
        priceMin: d.priceMin,
        priceMax: d.priceMax,
        areaMin: Math.max(0, Number(d.areaMin) || 0),
      };
      const input: SearchAlertInput = {
        name: d.name.trim() || 'Tìm trọ phù hợp',
        criteria,
        areaMode: d.areaMode,
        emailEnabled: d.emailEnabled,
      };
      if (d.areaMode === 'ward') {
        if (d.wardCodes.length === 0) return { invalid: 'Chọn ít nhất 1 phường/xã' };
        input.wardCodes = d.wardCodes;
        input.wardNames = d.wardCodes.map((code) => wardOptions.find((w) => w.code === code)?.name ?? '');
        input.wardGeometries = d.wardCodes.map((code) => getWardGeometry(code));
      } else if (d.areaMode === 'radius') {
        if (!d.pin) return { invalid: 'Ghim một điểm trên bản đồ' };
        input.centerLat = d.pin.lat;
        input.centerLng = d.pin.lng;
        input.radiusKm = d.radiusKm;
      }
      return input;
    },
    [getWardGeometry, wardOptions],
  );

  // Xem trước số phòng đang phù hợp (debounce)
  const previewKey = JSON.stringify({ ...draft, name: '', emailEnabled: true, editingId: null });
  useEffect(() => {
    const input = buildInput(draft);
    if ('invalid' in input) {
      setPreview(null);
      return;
    }
    let cancelled = false;
    setPreviewLoading(true);
    const t = setTimeout(() => {
      void previewSearchAlertAction(input)
        .then((r) => {
          if (!cancelled) setPreview(r.data ? { total: r.data.total } : null);
        })
        .catch(() => {})
        .finally(() => {
          if (!cancelled) setPreviewLoading(false);
        });
    }, 500);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
    // previewKey gói toàn bộ nội dung draft ảnh hưởng kết quả
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewKey]);

  const save = async () => {
    const input = buildInput(draft);
    if ('invalid' in input) {
      setError(input.invalid);
      return;
    }
    setSaving(true);
    setError(null);
    const r = draft.editingId
      ? await updateSearchAlertAction(draft.editingId, input)
      : await createSearchAlertAction(input);
    setSaving(false);
    if (r.error || !r.data) {
      setError(r.error || 'Không lưu được yêu cầu.');
      return;
    }
    onSaved(r.data);
  };

const mapPin = currentFilters?.pin ?? null;
const canUseMapPin =
  pointPicker.kind === 'map' && mapPin && (!draft.pin || draft.pin.lat !== mapPin.lat || draft.pin.lng !== mapPin.lng);
return (
  <div className="flex min-h-0 flex-1 flex-col bg-white">
    {error ? <p className="mx-3 mt-2 rounded-lg bg-rose-50 px-2.5 py-1.5 text-[12px] text-rose-700">{error}</p> : null}
      <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto px-3 py-3" style={{ scrollbarGutter: 'stable' }}>
        <div className="flex items-end gap-2">
          <label className="min-w-0 flex-1">
            <span className="mb-1 block text-[10.5px] font-bold tracking-[0.12em] text-slate-400 uppercase">Tên yêu cầu</span>
            <input
              className={inputCls}
              value={draft.name}
              maxLength={120}
              onChange={(e) => patchDraft({ name: e.target.value })}
              placeholder="VD: Gần ĐH Cần Thơ dưới 3 triệu"
            />
          </label>
          {currentFilters ? (
            <button
              type="button"
              onClick={() =>
                onDraftChange({
                  ...draftFromFilters(currentFilters, currentFilters.wardCode ? wardName(currentFilters.wardCode) : null),
                  editingId: draft.editingId,
                  name: draft.name,
                  emailEnabled: draft.emailEnabled,
                })
              }
              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-slate-200 px-2 text-[11.5px] font-semibold text-slate-600 hover:bg-slate-50"
              title={filtersHint}
            >
              <FilterIcon name="filter" className="h-3.5 w-3.5" />
              Theo bộ lọc
            </button>
          ) : null}
        </div>

        <Section title="Khu vực" icon="ward">
          <Segmented
            value={draft.areaMode}
            onChange={(v) => patchDraft({ areaMode: v })}
            options={[
              { value: 'all', label: 'Toàn TP' },
              { value: 'ward', label: 'Phường/xã' },
              { value: 'radius', label: 'Điểm + bán kính' },
            ]}
          />
          {draft.areaMode === 'ward' ? (
            <WardMultiSelect
              options={wardOptions}
              value={draft.wardCodes}
              onChange={(wardCodes) => patchDraft({ wardCodes })}
            />
          ) : null}
          {draft.areaMode === 'radius' ? (
            <div className="space-y-1.5 rounded-lg border border-slate-200 p-2">
              {pointPicker.kind === 'inline' ? (
                <PointPickerMap
                  value={draft.pin}
                  radiusKm={draft.radiusKm}
                  onChange={(pin) => patchDraft({ pin })}
                />
              ) : (
                <>
                  <div className="flex items-center gap-2 text-[12px]">
                    <span className={draft.pin ? 'text-[#0F766E]' : 'text-slate-400'}>
                      <Icon d={D.pin} />
                    </span>
                    <span className="min-w-0 flex-1 truncate text-slate-600">
                      {draft.pin ? `Đã ghim: ${draft.pin.lat.toFixed(5)}, ${draft.pin.lng.toFixed(5)}` : 'Chưa chọn điểm'}
                    </span>
                    <button
                      type="button"
                      onClick={pointPicker.onPickPoint}
                      className="shrink-0 font-semibold text-[#0F766E] hover:underline"
                    >
                      {draft.pin ? 'Ghim lại' : 'Ghim trên bản đồ'}
                    </button>
                  </div>
                  {canUseMapPin ? (
                    <button
                      type="button"
                      onClick={() => patchDraft({ pin: mapPin })}
                      className="text-[11.5px] font-semibold text-slate-500 hover:text-slate-700"
                    >
                      Dùng điểm đang ghim trên bản đồ
                    </button>
                  ) : null}
                </>
              )}
              <div className="flex flex-wrap gap-1.5">
                {SEARCH_ALERT_RADIUS_OPTIONS.map((r) => (
                  <Chip key={r} active={draft.radiusKm === r} onClick={() => patchDraft({ radiusKm: r })}>
                    {r} km
                  </Chip>
                ))}
              </div>
            </div>
          ) : null}
        </Section>

        <Section title="Giá thuê / tháng" icon="price">
          <PriceRangeSlider
            min={draft.priceMin}
            max={draft.priceMax}
            onChange={(priceMin, priceMax) => patchDraft({ priceMin, priceMax })}
          />
        </Section>

        <div className="grid grid-cols-2 gap-3">
          <Section title="Diện tích tối thiểu" icon="area">
            <div className="relative">
              <input
                className={`${inputCls} pr-8`}
                inputMode="numeric"
                placeholder="0"
                value={draft.areaMin}
                onChange={(e) => patchDraft({ areaMin: e.target.value.replace(/[^\d]/g, '') })}
              />
              <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[11px] text-slate-400">m²</span>
            </div>
          </Section>
          <Section title="Phí dịch vụ" icon="serviceFee">
            <Segmented
              value={draft.serviceFee}
              onChange={(v) => patchDraft({ serviceFee: v })}
              options={[
                { value: 'all', label: 'Tất cả' },
                { value: 'no', label: 'Không' },
                { value: 'yes', label: 'Có' },
              ]}
            />
          </Section>
        </div>

        {roomTypeOptions.length > 0 ? (
          <Section title="Loại phòng" icon="roomType">
            <div className="flex flex-wrap gap-1.5">
              {roomTypeOptions.map((t) => (
                <Chip
                  key={t}
                  icon={(cls) => <RoomTypeIcon label={t} className={cls} />}
                  active={draft.roomTypes.includes(t)}
                  onClick={() =>
                    patchDraft({
                      roomTypes: draft.roomTypes.includes(t) ? draft.roomTypes.filter((x) => x !== t) : [...draft.roomTypes, t],
                    })
                  }
                >
                  {t}
                </Chip>
              ))}
            </div>
          </Section>
        ) : null}

        {amenityGroups.length > 0 ? (
          <Section
            title="Tiện nghi (phải có đủ)"
            icon="amenities"
            aside={
              draft.amenities.length > 0 ? (
                <button
                  type="button"
                  onClick={() => patchDraft({ amenities: [] })}
                  className="text-[11px] font-semibold text-slate-400 hover:text-slate-600"
                >
                  Bỏ chọn ({draft.amenities.length})
                </button>
              ) : null
            }
          >
            <AmenityGroupsPicker
              groups={amenityGroups}
              value={draft.amenities}
              onChange={(amenities) => patchDraft({ amenities })}
            />
          </Section>
        ) : null}

        <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 px-2.5 py-2">
          <span className="text-slate-500">
            <Icon d={D.mail} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[12.5px] font-semibold text-slate-800">Gửi email khi có phòng mới</span>
            <span className="block text-[11px] text-slate-400">
              Chỉ gửi tin đăng sau khi đăng ký · thông báo trong ứng dụng luôn có
            </span>
          </span>
          <input
            type="checkbox"
            className="h-4 w-4 accent-[#0F766E]"
            checked={draft.emailEnabled}
            onChange={(e) => patchDraft({ emailEnabled: e.target.checked })}
          />
        </label>
      </div>

      <div className="flex shrink-0 items-center gap-2 border-t border-slate-100 px-3 py-2">
        <p className="min-w-0 flex-1 text-[12px] text-slate-500">
          {previewLoading ? (
            'Đang đếm phòng phù hợp…'
          ) : preview ? (
            <span title="Các phòng đang có chỉ để tham khảo — hệ thống chỉ gửi tin đăng sau khi bạn đăng ký">
              Đang có <b className="text-[#0F766E]">{preview.total}</b> phòng phù hợp (không gửi)
            </span>
          ) : (
            'Hoàn tất khu vực để xem số phòng'
          )}
        </p>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg px-3 py-1.5 text-[12.5px] font-semibold text-slate-600 hover:bg-slate-100"
        >
          Huỷ
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={() => void save()}
          className="rounded-lg bg-[#115E59] px-3.5 py-1.5 text-[12.5px] font-bold text-white transition hover:brightness-110 disabled:opacity-60"
        >
          {saving ? 'Đang lưu…' : draft.editingId ? 'Lưu' : submitLabel}
        </button>
      </div>
    </div>
  );
}
