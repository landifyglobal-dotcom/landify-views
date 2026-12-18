/**
 * Tìm kiếm phân cấp (cascade) tờ thửa — client cho dịch vụ quy hoạch: GET {base}/v1/search
 *   khu vực (area) → số tờ (to) → số thửa (thua) → chi tiết (parcel)
 * Mọi phản hồi (kể cả lỗi) đều có dạng { success, data, message }.
 */

export interface ApiResponse<T> {
  success: boolean;
  data: T | null;
  message: string;
}

export type SearchType = 'area' | 'to' | 'thua' | 'parcel';
/** [west, south, east, north] — dùng thẳng cho map.fitBounds([[w, s], [e, n]]) */
export type Bbox = [number, number, number, number];
export type LatLng = { lat: number; lng: number };

interface PageInfo {
  total: number;
  page: number;
  pageSize: number;
}

export interface AreaItem {
  /** true = xã/phường mới, false = huyện cũ */
  ssn: boolean;
  provinceId: string;
  /** districtId (ssn=false) hoặc wardNewId (ssn=true) */
  areaId: string;
  label: string;
  years: number[];
  bbox: Bbox | null;
  latlng: LatLng | null;
}
export interface AreaResult extends PageInfo {
  type: 'area';
  items: AreaItem[];
}

export interface ToItem {
  soTo: string;
  count: number;
}
export interface ToResult extends PageInfo {
  type: 'to';
  /** năm dữ liệu thực sự dùng (đúng year yêu cầu, không có thì năm mới nhất) */
  year: number;
  items: ToItem[];
}

export interface ThuaItem {
  id: string;
  soTo: string;
  soThua: string;
  areaM2: number | null;
  landUseCode: string | null;
  addressOld: string | null;
  addressNew: string | null;
  wardName: string | null;
  latlng: LatLng | null;
}
export interface ThuaResult extends PageInfo {
  type: 'thua';
  year: number;
  items: ThuaItem[];
}

export interface ParcelDetail {
  parcel: {
    id: string;
    fid: number;
    level: string | null;
    colorHex: string | null;
    landCode: string | null;
    landName: string | null;
    /** số tờ / số thửa */
    numberPage: string | null;
    numberPlot: string | null;
    addressNew: string | null;
    addressOld: string | null;
    /** xã/phường */
    wardName: string | null;
    areaM2: number | null;
    perimeterM: number | null;
    latlng: LatLng | null;
    createdAt: string;
    /** chỉ kinh tuyến trục + ghi chú (nếu có) */
    properties: { central?: number; note?: string };
    /** GeoJSON MultiPolygon (WGS84) */
    geometry: { type: 'MultiPolygon'; coordinates: number[][][][] };
  };
  item: { id: number; filename: string; year: number | null; bbox: Bbox | null; latlng: LatLng | null };
  upload: {
    id: number;
    code: string | null;
    uploadType: string;
    year: number | null;
    provinceId: string | null;
    districtId: string | null;
    wardId: string[] | null;
    provinceNewId: string | null;
    wardNewId: string[] | null;
    buildLocations: unknown;
    createdAt: string;
  };
}
export interface ParcelResult {
  type: 'parcel';
  /** bản ưu tiên nhất (đúng year yêu cầu → năm mới nhất) */
  match: ParcelDetail | null;
  /** cùng số tờ / số thửa ở năm khác hoặc phần thửa khác */
  others: Array<{ year: number | null; parcelId: string; uploadCode: string | null; areaM2: number | null }>;
}

export interface AreaRef {
  provinceId: string;
  areaId: string;
  ssn?: boolean;
  year?: number;
}
export interface PageOpts {
  q?: string;
  page?: number;
  pageSize?: number;
}

export class SearchApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'SearchApiError';
  }
}

export interface SearchClientOptions {
  /** gốc dịch vụ quy hoạch, vd https://quyhoach.example (không có /v1) */
  baseUrl: string;
  /** token đăng nhập (Authorization: Bearer …) */
  getToken?: () => string | null | undefined | Promise<string | null | undefined>;
  signal?: AbortSignal;
}

type Params = Record<string, string | number | boolean | null | undefined>;

export function createSearchClient(opts: SearchClientOptions) {
  const base = opts.baseUrl.replace(/\/+$/, '');

  async function call<T>(params: Params, signal?: AbortSignal): Promise<T> {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    const token = await opts.getToken?.();
    let res: Response;
    try {
      res = await fetch(`${base}/v1/search?${qs.toString()}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        cache: 'no-store',
        signal: signal ?? opts.signal,
      });
    } catch (e) {
      if ((e as Error).name === 'AbortError') throw e;
      throw new SearchApiError('Không kết nối được dịch vụ tìm kiếm.', 0);
    }
    const body = (await res.json().catch(() => null)) as ApiResponse<T> | null;
    if (!res.ok || !body?.success || body.data === null) {
      throw new SearchApiError(body?.message || `Tìm kiếm lỗi (${res.status})`, res.status);
    }
    return body.data;
  }

  const area = (a: AreaRef): Params => ({ provinceId: a.provinceId, areaId: a.areaId, ssn: a.ssn, year: a.year });

  return {
    /** Bước 1 — khu vực có dữ liệu. `ssn`: true = xã/phường mới, false = huyện cũ, bỏ trống = cả hai. */
    areas: (o: PageOpts & { ssn?: boolean; provinceId?: string } = {}, signal?: AbortSignal) =>
      call<AreaResult>({ type: 'area', ...o }, signal),
    /** Bước 2 — các số tờ của khu vực (q = tiền tố số tờ). */
    sheets: (a: AreaRef, o: PageOpts = {}, signal?: AbortSignal) => call<ToResult>({ type: 'to', ...area(a), ...o }, signal),
    /** Bước 3 — các thửa của 1 tờ (q = tiền tố số thửa). */
    parcels: (a: AreaRef, soTo: string, o: PageOpts = {}, signal?: AbortSignal) =>
      call<ThuaResult>({ type: 'thua', ...area(a), soTo, ...o }, signal),
    /** Bước 4 — chi tiết 1 tờ thửa theo id, hoặc theo khu vực + số tờ + số thửa. */
    detail: (by: { id: string } | { area: AreaRef; soTo: string; soThua: string }, signal?: AbortSignal) =>
      call<ParcelResult>(
        'id' in by ? { type: 'parcel', id: by.id } : { type: 'parcel', ...area(by.area), soTo: by.soTo, soThua: by.soThua },
        signal,
      ),
  };
}

export type SearchClient = ReturnType<typeof createSearchClient>;
