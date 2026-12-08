/**
 * Bản nháp yêu cầu Tìm trọ (search alert) — kiểu + hàm thuần, KHÔNG có UI.
 * Tách khỏi components/search-alerts/SearchAlertForm để trang bản đồ dùng được mà không phải tải cả form
 * (form + PointPickerMap chỉ tải khi mở panel).
 */
import {
  formatPriceCompact,
  SEARCH_ALERT_RADIUS_OPTIONS,
  type SearchAlert,
  type SearchAlertAreaMode,
  type SearchAlertCriteria,
  type SearchAlertServiceFee,
} from '@/lib/search-alerts';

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
export const PRICE_SLIDER_MIN = 500_000;
export const PRICE_SLIDER_MAX = 12_000_000;
export const PRICE_SLIDER_STEP = 100_000;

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
