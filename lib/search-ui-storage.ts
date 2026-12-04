/**
 * Lưu trạng thái tra cứu (maps / danh sách) vào sessionStorage
 * để khi loading / remount / F5 trong cùng tab không mất bộ lọc.
 */

export type PersistedMapSearch = {
  v: 1;
  ward: string;
  roomTypes: string[];
  priceMin: number;
  priceMax: number;
  areaMin: number;
  amenities: string[];
  serviceFeeFilter: 'all' | 'yes' | 'no';
  applied: {
    ward: string;
    roomTypes: string[];
    priceMin: number;
    priceMax: number;
    areaMin: number;
    amenities: string[];
    serviceFeeFilter: 'all' | 'yes' | 'no';
  };
  quickQuery: string;
  searchPin: { lat: number; lng: number } | null;
  searchRadiusKm: number;
  searchPolygon: unknown | null;
  listSort: string;
  onlyFavorites: boolean;
  mapCenter?: { lng: number; lat: number };
  mapZoom?: number;
  /**
   * URL (pathname + search) lúc lưu. Bộ lọc nằm trong URL — chỉ khôi phục trạng thái phiên
   * (ghim, vùng vẽ, tìm nhanh, sắp xếp…) khi tải lại đúng URL này; vào URL khác thì bắt đầu mới.
   */
  href?: string;
};

export type PersistedBrowseSearch = {
  v: 1;
  keyword: string;
  draftKeyword: string;
  ward: string;
  roomTypes: string[];
  priceMin: number;
  priceMax: number;
  areaMin: number;
  amenities: string[];
  serviceFeeFilter: 'all' | 'yes' | 'no';
  /** Chỉ tin có video (tải lên hoặc YouTube / TikTok) */
  videoOnly?: boolean;
  sortKey: string;
  showAdvanced?: boolean;
};

const MAP_KEY = 'landifi-map-search-v1';
const BROWSE_KEY = 'landifi-browse-search-v1';

function canUseStorage() {
  return typeof window !== 'undefined' && typeof window.sessionStorage !== 'undefined';
}

function readJson<T>(key: string): T | null {
  if (!canUseStorage()) return null;
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as T;
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown) {
  if (!canUseStorage()) return;
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // quota / private mode
  }
}

function removeKey(key: string) {
  if (!canUseStorage()) return;
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // ignore
  }
}

export function loadMapSearchState(): PersistedMapSearch | null {
  const data = readJson<PersistedMapSearch>(MAP_KEY);
  if (!data || data.v !== 1) return null;
  return data;
}

export function saveMapSearchState(state: PersistedMapSearch) {
  writeJson(MAP_KEY, { ...state, v: 1 as const });
}

export function clearMapSearchState() {
  removeKey(MAP_KEY);
}

export function loadBrowseSearchState(): PersistedBrowseSearch | null {
  const data = readJson<PersistedBrowseSearch>(BROWSE_KEY);
  if (!data || data.v !== 1) return null;
  return data;
}

export function saveBrowseSearchState(state: PersistedBrowseSearch) {
  writeJson(BROWSE_KEY, { ...state, v: 1 as const });
}

export function clearBrowseSearchState() {
  removeKey(BROWSE_KEY);
}

/**
 * Khoảng giá tìm kiếm gần nhất — lưu localStorage (giữ qua phiên / đóng tab),
 * khác với trạng thái tra cứu đầy đủ chỉ lưu sessionStorage.
 * `priceMax = null` nghĩa là không giới hạn trên.
 */
export type LastPriceRange = { priceMin: number; priceMax: number | null };

const LAST_PRICE_KEY = 'landifi-last-price-range-v1';

export function loadLastPriceRange(): LastPriceRange | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LAST_PRICE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<LastPriceRange> | null;
    const min = Number(data?.priceMin);
    const max = data?.priceMax == null ? null : Number(data.priceMax);
    if (!Number.isFinite(min) || min < 0) return null;
    if (max != null && (!Number.isFinite(max) || max <= min)) return null;
    return { priceMin: min, priceMax: max };
  } catch {
    return null;
  }
}

export function saveLastPriceRange(range: LastPriceRange) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LAST_PRICE_KEY, JSON.stringify(range));
  } catch {
    // quota / private mode
  }
}

export function clearLastPriceRange() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(LAST_PRICE_KEY);
  } catch {
    // ignore
  }
}

export function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((x): x is string => typeof x === 'string' && x.trim().length > 0);
}

export function asServiceFeeFilter(value: unknown): 'all' | 'yes' | 'no' {
  return value === 'yes' || value === 'no' ? value : 'all';
}
