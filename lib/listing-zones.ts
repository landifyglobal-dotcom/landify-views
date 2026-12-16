/**
 * Cơ sở trọ nhiều khu (A, B, C...) / nhiều phòng — dành cho chủ nhà & môi giới.
 * 1 tin = 1 cơ sở (1 điểm trên bản đồ); mỗi khu có giá / loại / DT / ảnh riêng;
 * mỗi phòng có trạng thái trống / có người ở / đang sửa.
 */
import { formatDeposit } from '@/lib/deposit';
import type { SampleRoomListing } from '@/lib/sample-room-listings';

export type ListingRoomStatus = 'vacant' | 'occupied' | 'maintenance';
export type ListingDisplayMode = 'point' | 'zone';

export type ListingRoomItem = {
  id: string;
  code: string;
  floor: number | null;
  status: ListingRoomStatus;
  /** Giá riêng của phòng (null → theo giá khu) */
  price: number | null;
  /** Ghi chú nội bộ — chỉ có ở API quản lý của chủ tin */
  note?: string | null;
};

export type ListingZoneItem = {
  id: string;
  code: string;
  name: string | null;
  roomTypeId: number | null;
  roomType: string | null;
  price: number | null;
  area: number | null;
  deposit: number | null;
  depositMonths: number | null;
  description: string | null;
  images: string[];
  sortOrder: number;
  isActive: boolean;
  totalRooms: number;
  vacantRooms: number;
  rooms?: ListingRoomItem[];
};

/** Trường thêm trên tin (SampleRoomListing) cho cơ sở nhiều khu */
export type ListingZoneFields = {
  isMultiZone?: boolean;
  /** Cọc theo số tháng tiền phòng (có giá trị thì `deposit` bằng 0) */
  depositMonths?: number;
  /** Hiển thị mặc định do người đăng chọn */
  displayMode?: ListingDisplayMode;
  priceMax?: number;
  totalRooms?: number;
  vacantRooms?: number;
  /** Hết phòng: nhiều khu không còn phòng trống, hoặc phòng lẻ đã cho thuê */
  isFull?: boolean;
  /** Phòng lẻ được chủ tin đánh dấu đã cho thuê */
  isRented?: boolean;
  /** Backend tính: expired_at < now */
  isExpired?: boolean;
  zones?: ListingZoneItem[];
  /** Khi hiển thị theo khu: id tin gốc + khu tương ứng */
  parentListingId?: string;
  zoneCode?: string;
  zoneName?: string | null;
};

export const ROOM_STATUS_META: Record<
  ListingRoomStatus,
  { label: string; chip: string; dot: string }
> = {
  vacant: {
    label: 'Trống',
    chip: 'border-emerald-300 bg-emerald-50 text-emerald-800',
    dot: 'bg-emerald-500',
  },
  occupied: {
    label: 'Có người ở',
    chip: 'border-slate-300 bg-slate-100 text-slate-500',
    dot: 'bg-slate-400',
  },
  maintenance: {
    label: 'Đang sửa',
    chip: 'border-amber-300 bg-amber-50 text-amber-800',
    dot: 'bg-amber-500',
  },
};

export const ROOM_STATUS_ORDER: ListingRoomStatus[] = ['vacant', 'occupied', 'maintenance'];

function num(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function asStatus(value: unknown): ListingRoomStatus {
  return value === 'occupied' || value === 'maintenance' ? value : 'vacant';
}

export function mapNestRoom(raw: Record<string, unknown>): ListingRoomItem {
  return {
    id: String(raw.id ?? ''),
    code: String(raw.code ?? '').trim(),
    floor: num(raw.floor),
    status: asStatus(raw.status),
    price: num(raw.price),
    ...(raw.note !== undefined ? { note: raw.note == null ? null : String(raw.note) } : {}),
  };
}

export function mapNestZone(raw: Record<string, unknown>): ListingZoneItem {
  const roomType = raw.roomType as { name?: string } | null | undefined;
  const rooms = Array.isArray(raw.rooms)
    ? (raw.rooms as Record<string, unknown>[]).map(mapNestRoom)
    : undefined;
  return {
    id: String(raw.id ?? ''),
    code: String(raw.code ?? '').trim(),
    name: raw.name ? String(raw.name) : null,
    roomTypeId: num(raw.roomTypeId),
    roomType: roomType?.name?.trim() || null,
    price: num(raw.price),
    area: num(raw.area),
    deposit: num(raw.deposit),
    depositMonths: num(raw.depositMonths),
    description: raw.description ? String(raw.description) : null,
    images: Array.isArray(raw.images) ? (raw.images as unknown[]).map(String).filter(Boolean) : [],
    sortOrder: num(raw.sortOrder) ?? 0,
    isActive: raw.isActive !== false,
    totalRooms: num(raw.totalRooms) ?? 0,
    vacantRooms: num(raw.vacantRooms) ?? 0,
    ...(rooms ? { rooms } : {}),
  };
}

/** Đọc các trường nhiều khu từ JSON tin của Nest. */
export function mapNestZoneFields(row: Record<string, unknown>): ListingZoneFields {
  const isMultiZone = row.isMultiZone === true;
  const zones = Array.isArray(row.zones)
    ? (row.zones as Record<string, unknown>[]).map(mapNestZone)
    : [];
  return {
    isMultiZone,
    displayMode: row.displayMode === 'zone' ? 'zone' : 'point',
    priceMax: num(row.priceMax) ?? undefined,
    totalRooms: num(row.totalRooms) ?? undefined,
    vacantRooms: num(row.vacantRooms) ?? undefined,
    isFull: row.isFull === true,
    isRented: !isMultiZone && (row.rentedAt != null || row.isFull === true),
    ...(typeof row.isExpired === 'boolean' ? { isExpired: row.isExpired } : {}),
    zones: isMultiZone ? zones : [],
  };
}

/** Khu giữ tạm trên form đăng tin — chỉ ghi vào hệ thống cùng lúc lưu tin */
export type ZoneDraft = {
  code: string;
  name: string | null;
  roomTypeId: number | null;
  price: number | null;
  area: number | null;
  deposit: number | null;
  depositMonths: number | null;
  description: string | null;
  images: string[];
  isActive: boolean;
  /** Dãy phòng tạo nhanh cùng khu */
  generate?: { start: number; count: number; floor?: number };
};

/** Tên field chứa danh sách ZoneDraft (JSON) trong FormData */
export const ZONES_DRAFT_FIELD = 'zonesDraft';
export const MAX_ZONES_PER_LISTING = 26;

export function zoneLabel(zone: { code: string; name?: string | null }) {
  return `Khu ${zone.code}${zone.name ? ` · ${zone.name}` : ''}`;
}

/**
 * Tiền cọc hiển thị của tin. Cơ sở nhiều khu nhập cọc theo từng khu (khu chưa nhập thì
 * dùng cọc chung của tin cũ, nếu có) → một giá trị, hoặc khoảng "thấp – cao".
 */
export function depositText(
  listing: ListingZoneFields & { deposit: number; price?: number },
  format: (value: number) => string,
): string {
  if (!listing.isMultiZone) return formatDeposit(listing, listing.price, format);

  const zones = (listing.zones ?? []).filter((zone) => zone.isActive !== false);
  const common = { deposit: listing.deposit || null, depositMonths: listing.depositMonths ?? null };
  const entries = zones.flatMap((zone) => {
    const source = zone.deposit != null || zone.depositMonths != null ? zone : common;
    if (source.deposit == null && source.depositMonths == null) return [];
    return [{ deposit: source.deposit, depositMonths: source.depositMonths, price: zone.price }];
  });
  if (!entries.length) {
    if (zones.length) return 'Chưa nhập';
    return common.depositMonths ? `${common.depositMonths} tháng` : 'Theo từng khu';
  }
  if (zones.length === 1) return formatDeposit(entries[0], entries[0].price, format);

  const range = (values: number[], text: (value: number) => string, unit = '') => {
    const min = Math.min(...values);
    const max = Math.max(...values);
    return min === max ? `${text(min)}${unit}` : `${text(min)} – ${text(max)}${unit}`;
  };
  const months = entries.flatMap((e) => (e.depositMonths ? [e.depositMonths] : []));
  const amounts = entries.flatMap((e) => (!e.depositMonths && e.deposit != null ? [e.deposit] : []));
  return [
    ...(months.length ? [range(months, String, ' tháng')] : []),
    ...(amounts.length ? [range(amounts, format)] : []),
  ].join(' / ');
}

export function hasZones(listing: ListingZoneFields): boolean {
  return listing.isMultiZone === true && (listing.zones?.length ?? 0) > 0;
}

/** "5/12 phòng trống" | "Hết phòng" | null (tin thường) */
export function vacancyLabel(listing: ListingZoneFields): string | null {
  if (!listing.isMultiZone) return listing.isRented ? 'Đã cho thuê' : null;
  if (!listing.totalRooms) return null;
  if (!listing.vacantRooms) return 'Hết phòng';
  return `${listing.vacantRooms}/${listing.totalRooms} phòng trống`;
}

/**
 * Hiển thị theo khu: tách 1 cơ sở thành nhiều mục, mỗi mục là 1 khu
 * (giá / loại / DT / ảnh của khu). Tin thường giữ nguyên.
 * `id` của mục khu = `${idTin}~${mãKhu}` (duy nhất cho React key / bản đồ);
 * thao tác yêu thích / thống kê dùng `parentListingId`.
 */
export function expandListingsByZone<T extends SampleRoomListing>(listings: T[]): T[] {
  const out: T[] = [];
  for (const listing of listings) {
    const zones = listing.zones ?? [];
    if (!listing.isMultiZone || zones.length === 0) {
      out.push(listing);
      continue;
    }
    for (const zone of zones) {
      out.push({
        ...listing,
        id: `${listing.id}~${zone.code}`,
        parentListingId: listing.id,
        zoneCode: zone.code,
        zoneName: zone.name,
        title: `${listing.title} — ${zoneLabel(zone)}`,
        price: zone.price ?? listing.price,
        priceMax: undefined,
        area: zone.area ?? listing.area,
        roomType: zone.roomType || listing.roomType,
        roomTypeId: zone.roomTypeId ?? listing.roomTypeId,
        ...(zone.deposit != null || zone.depositMonths != null
          ? { deposit: zone.deposit ?? 0, depositMonths: zone.depositMonths ?? undefined }
          : {}),
        images: zone.images.length ? zone.images : listing.images,
        totalRooms: zone.totalRooms,
        vacantRooms: zone.vacantRooms,
        isFull: zone.totalRooms > 0 && zone.vacantRooms === 0,
        zones: [zone],
      });
    }
  }
  return out;
}

/** Id tin thật (bỏ hậu tố khu) — dùng cho yêu thích, thống kê, gợi ý. */
export function baseListingId(listing: { id: string; parentListingId?: string }): string {
  return listing.parentListingId || String(listing.id).split('~')[0];
}

/**
 * Xếp hạng khả dụng: 0 = còn phòng, 1 = hết phòng, 2 = hết hạn.
 * Dùng làm khoá sort đầu tiên ở mọi danh sách tìm kiếm.
 */
export function availabilityRank(
  listing: ListingZoneFields,
  isExpired: (l: ListingZoneFields) => boolean,
): 0 | 1 | 2 {
  if (isExpired(listing)) return 2;
  if (listing.isFull) return 1;
  return 0;
}
