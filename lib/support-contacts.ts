import { wardSummary } from '@/lib/service-partners';

/**
 * Dịch vụ đặc biệt "Hỗ trợ / Cứu hộ" — danh bạ đơn vị công / khẩn cấp do admin khởi tạo.
 * Khớp API Nest /support-contacts, /admin/support-contacts.
 */

export type SupportContactType = {
  id: number;
  code: string;
  name: string;
  icon: string | null;
  /** Nhóm khẩn cấp (công an, chữa cháy, cứu hộ, cấp cứu) → hiển thị nổi bật */
  isEmergency: boolean;
  sortOrder: number;
  isActive: boolean;
};

export type PublicSupportContact = {
  id: number;
  typeId: number;
  /** Tên đơn vị */
  name: string;
  /** Họ tên người phụ trách / trực ban */
  contactName: string | null;
  phone: string;
  /** Số dự phòng / đường dây nóng */
  phoneAlt: string | null;
  email: string | null;
  address: string | null;
  /** Thời gian làm việc (văn bản tự do) */
  workingHours: string | null;
  is24h: boolean;
  wardIds: number[];
  /** Phụ trách toàn TP. Cần Thơ */
  cityWide: boolean;
  lat: number | null;
  lng: number | null;
  note: string | null;
};

export type AdminSupportContact = PublicSupportContact & {
  isActive: boolean;
  sortOrder: number;
  createdBy: number | null;
  updatedBy: number | null;
  createdAt: string;
  updatedAt: string;
};

/** Dữ liệu form khởi tạo / sửa đơn vị */
export type SupportContactInput = {
  typeId: number;
  name: string;
  contactName: string;
  phone: string;
  phoneAlt: string;
  email: string;
  address: string;
  workingHours: string;
  is24h: boolean;
  wardIds: number[];
  cityWide: boolean;
  lat: string;
  lng: string;
  note: string;
  isActive: boolean;
  sortOrder: number;
};

export const SUPPORT_CONTACT_WARDS_MAX = 120;

/** Giá trị `?cat=` trên /dich-vu bật mục Hỗ trợ / Cứu hộ (dịch vụ đặc biệt) */
export const SUPPORT_CATEGORY_VALUE = 'ho-tro';
/** Tham số lọc phân loại đơn vị trong mục Hỗ trợ / Cứu hộ */
export const SUPPORT_TYPE_PARAM = 'loai';

export function emptySupportContactInput(typeId = 0): SupportContactInput {
  return {
    typeId,
    name: '',
    contactName: '',
    phone: '',
    phoneAlt: '',
    email: '',
    address: '',
    workingHours: '',
    is24h: false,
    wardIds: [],
    cityWide: false,
    lat: '',
    lng: '',
    note: '',
    isActive: true,
    sortOrder: 0,
  };
}

export function supportContactToInput(c: AdminSupportContact): SupportContactInput {
  return {
    typeId: c.typeId,
    name: c.name,
    contactName: c.contactName ?? '',
    phone: c.phone,
    phoneAlt: c.phoneAlt ?? '',
    email: c.email ?? '',
    address: c.address ?? '',
    workingHours: c.workingHours ?? '',
    is24h: c.is24h,
    wardIds: c.wardIds ?? [],
    cityWide: c.cityWide,
    lat: c.lat === null ? '' : String(c.lat),
    lng: c.lng === null ? '' : String(c.lng),
    note: c.note ?? '',
    isActive: c.isActive,
    sortOrder: c.sortOrder,
  };
}

export function supportTypeLabel(types: SupportContactType[], id: number): string {
  const t = types.find((x) => x.id === id);
  return t ? `${t.icon ? `${t.icon} ` : ''}${t.name}` : `#${id}`;
}

export function supportAreaLabel(c: Pick<PublicSupportContact, 'cityWide' | 'wardIds'>, max = 3): string {
  return c.cityWide ? 'Toàn TP. Cần Thơ' : wardSummary(c.wardIds, max);
}

export function supportHoursLabel(c: Pick<PublicSupportContact, 'is24h' | 'workingHours'>): string | null {
  return c.is24h ? 'Trực 24/7' : c.workingHours;
}

/** Số dễ đọc: 02923820113 → 0292 3820 113; số ngắn 113 giữ nguyên */
export function formatSupportPhone(phone: string): string {
  const d = phone.replace(/\D/g, '');
  if (d.length <= 5) return d;
  if (/^1[89]00/.test(d)) return `${d.slice(0, 4)} ${d.slice(4)}`;
  if (d.length === 11) return `${d.slice(0, 4)} ${d.slice(4, 8)} ${d.slice(8)}`;
  if (d.length === 10) return `${d.slice(0, 4)} ${d.slice(4, 7)} ${d.slice(7)}`;
  return d;
}

export function mapsHref(c: Pick<PublicSupportContact, 'lat' | 'lng' | 'address' | 'name'>): string | null {
  if (c.lat !== null && c.lng !== null) return `https://www.google.com/maps?q=${c.lat},${c.lng}`;
  if (c.address)
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${c.name}, ${c.address}`)}`;
  return null;
}

// ---------- SOS ----------

export type NearbySupportContact = PublicSupportContact & { distanceKm: number };

export type SosGroupKey = 'police' | 'rescue';

/** Nhóm tra cứu nhanh SOS: mã phân loại (support_contact_type.code) + số khẩn cấp quốc gia */
export const SOS_GROUPS: Array<{
  key: SosGroupKey;
  label: string;
  icon: string;
  codes: string[];
  hotline: { number: string; label: string };
}> = [
  { key: 'police', label: 'Công an', icon: '👮', codes: ['cong_an'], hotline: { number: '113', label: 'Công an' } },
  {
    key: 'rescue',
    label: 'Cứu hộ / cứu nạn',
    icon: '🛟',
    codes: ['cuu_ho', 'cuu_ho_cuu_nan', 'chua_chay', 'cap_cuu'],
    hotline: { number: '114', label: 'Cứu hoả, cứu nạn' },
  },
];

/** Bản đồ khẩn cấp chỉ gồm các loại thuộc nhóm SOS (Công an + Cứu hộ) */
export const EMERGENCY_MAP_TYPE_CODES: readonly string[] = SOS_GROUPS.flatMap((g) => g.codes);

/** Bản đồ dịch vụ công (mọi loại) và chế độ khẩn cấp */
export const PUBLIC_SERVICE_MAP_PATH = '/maps/dich-vu-cong';
export const EMERGENCY_MAP_PATH = '/maps/dich-vu-cong/khan-cap';

/** Số khẩn cấp quốc gia — gọi miễn phí, không cần mạng dữ liệu */
export const SOS_HOTLINES = [
  { number: '113', label: 'Công an', icon: '👮', title: 'Công an' },
  { number: '114', label: 'Cứu hoả · cứu nạn', icon: '🚒', title: 'Cứu hoả, cứu nạn' },
  { number: '115', label: 'Cấp cứu', icon: '🚑', title: 'Cấp cứu' },
  { number: '111', label: 'Bạo lực gia đình', icon: '🛡️', title: 'Phòng chống bạo lực gia đình' },
] as const;

export function formatDistanceKm(km: number): string {
  if (!Number.isFinite(km)) return '';
  if (km < 1) return `${Math.max(10, Math.round((km * 1000) / 10) * 10)} m`;
  return `${km.toLocaleString('vi-VN', { maximumFractionDigits: km < 10 ? 1 : 0 })} km`;
}

/** Link Google Maps tới toạ độ — để gửi cho công an / cứu hộ */
export function locationShareHref(lat: number, lng: number): string {
  return `https://www.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}`;
}
