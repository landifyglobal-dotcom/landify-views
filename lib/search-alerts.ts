/** Tìm trọ — đăng ký nhận phòng phù hợp (API Nest: /search-alerts). Dùng chung server action & UI bản đồ. */

export type SearchAlertAreaMode = 'all' | 'ward' | 'radius';
export type SearchAlertServiceFee = 'all' | 'yes' | 'no';

export type SearchAlertCriteria = {
  roomTypes: string[];
  priceMin: number;
  /** 0 = không giới hạn */
  priceMax: number;
  areaMin: number;
  amenities: string[];
  serviceFeeFilter: SearchAlertServiceFee;
};

export type SearchAlert = {
  id: string;
  name: string;
  criteria: SearchAlertCriteria;
  areaMode: SearchAlertAreaMode;
  /** Các phường/xã đã chọn (khớp 1 trong số đó) */
  wardCodes: string[];
  wardNames: string[];
  /** Tương thích cũ: phường đầu tiên */
  wardCode: string | null;
  wardName: string | null;
  centerLat: number | null;
  centerLng: number | null;
  radiusKm: number | null;
  emailEnabled: boolean;
  isActive: boolean;
  matchCount: number;
  lastMatchedAt: string | null;
  lastNotifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

/** Dữ liệu gửi khi tạo / sửa / xem trước. */
export type SearchAlertInput = {
  name: string;
  criteria: SearchAlertCriteria;
  areaMode: SearchAlertAreaMode;
  wardCodes?: string[];
  wardNames?: string[];
  /** Ranh giới GeoJSON từng phường, cùng thứ tự với wardCodes (null = không có) */
  wardGeometries?: Array<Record<string, unknown> | null>;
  centerLat?: number;
  centerLng?: number;
  radiusKm?: number;
  emailEnabled?: boolean;
  isActive?: boolean;
};

export type SearchAlertListing = {
  id: string;
  code: string | null;
  title: string;
  price: number;
  priceMax: number | null;
  area: number;
  roomType: string;
  address: string | null;
  lat: number | null;
  lng: number | null;
  coverImage: string | null;
  path: string;
  createdAt: string | null;
  /** Tin mới đã được gửi thông báo (xuất hiện sau khi tạo yêu cầu) */
  isNew?: boolean;
};

export const MAX_SEARCH_ALERTS = 5;
/** Số phường/xã tối đa trong 1 yêu cầu (khớp MAX_WARDS_PER_ALERT ở gis_service). */
export const MAX_SEARCH_ALERT_WARDS = 10;
/** Trùng các nấc bán kính của bản đồ để "Áp dụng lên bản đồ" giữ nguyên phạm vi. */
export const SEARCH_ALERT_RADIUS_OPTIONS = [1, 3, 5, 7] as const;

export const EMPTY_SEARCH_ALERT_CRITERIA: SearchAlertCriteria = {
  roomTypes: [],
  priceMin: 0,
  priceMax: 0,
  areaMin: 0,
  amenities: [],
  serviceFeeFilter: 'all',
};

/** "2,5 tr" / "800k" */
export function formatPriceCompact(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0';
  if (value >= 1_000_000) {
    const m = Math.round((value / 1_000_000) * 10) / 10;
    return `${String(m).replace('.', ',')} tr`;
  }
  return `${Math.round(value / 1000)}k`;
}

/** Nhãn ngắn mô tả yêu cầu (khu vực, giá, diện tích, loại phòng, tiện nghi). */
/** Nhãn khu vực phường: "An Bình" / "An Bình +2" */
export function describeWards(names: string[], codes: string[]): string {
  const labels = codes.map((code, i) => names[i]?.trim() || code);
  if (labels.length === 0) return 'Phường/xã';
  return labels.length === 1 ? labels[0]! : `${labels[0]} +${labels.length - 1}`;
}

export function describeSearchAlert(
  alert: Pick<SearchAlert, 'criteria' | 'areaMode' | 'wardNames' | 'wardCodes' | 'radiusKm'>,
): string[] {
  const c = alert.criteria;
  const chips: string[] = [];
  if (alert.areaMode === 'ward') chips.push(describeWards(alert.wardNames ?? [], alert.wardCodes ?? []));
  else if (alert.areaMode === 'radius') chips.push(`Bán kính ${alert.radiusKm ?? '?'} km`);
  else chips.push('Toàn TP Cần Thơ');
  if (c.priceMin > 0 && c.priceMax > 0) chips.push(`${formatPriceCompact(c.priceMin)} – ${formatPriceCompact(c.priceMax)}`);
  else if (c.priceMax > 0) chips.push(`≤ ${formatPriceCompact(c.priceMax)}`);
  else if (c.priceMin > 0) chips.push(`≥ ${formatPriceCompact(c.priceMin)}`);
  if (c.areaMin > 0) chips.push(`≥ ${c.areaMin} m²`);
  if (c.roomTypes.length === 1) chips.push(c.roomTypes[0]!);
  else if (c.roomTypes.length > 1) chips.push(`${c.roomTypes.length} loại phòng`);
  if (c.amenities.length > 0) chips.push(c.amenities.length === 1 ? c.amenities[0]! : `${c.amenities.length} tiện nghi`);
  if (c.serviceFeeFilter === 'no') chips.push('Không phí DV');
  if (c.serviceFeeFilter === 'yes') chips.push('Có phí DV');
  return chips;
}
