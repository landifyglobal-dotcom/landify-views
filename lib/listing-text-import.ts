import { RENTAL_CONDITION_PAIRS, type UserListing } from '@/lib/user-listings';

/**
 * "Nhập tin từ văn bản": kết quả bóc tách (lib/listing-text-parser.ts, chạy trên trình duyệt) → giá trị điền form đăng tin.
 */

export const TEXT_IMPORT_MIN_CHARS = 20;
export const TEXT_IMPORT_MAX_CHARS = 6000;

export type TextImportResult = {
  title: string;
  description: string;
  roomType: string | null;
  price: number | null;
  area: number | null;
  length: number | null;
  width: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  floor: string | null;
  depositMode: 'amount' | 'months' | 'none' | null;
  depositAmount: number | null;
  depositMonths: number | null;
  electricPrice: number | null;
  waterPrice: number | null;
  serviceFee: number | null;
  minLeaseMonths: number | null;
  maxOccupants: number | null;
  amenities: string[];
  address: string | null;
  /** Thiết bị có nhưng tính thêm tiền, vd "Máy lạnh: có, bù thêm 200.000đ/tháng" */
  surcharges: string[];
  warnings: string[];
};

const money = (n: number) => `${n.toLocaleString('vi-VN')} đ`;
const metric = (n: number) => n.toLocaleString('vi-VN', { maximumFractionDigits: 2 });

/** Các dòng "Tên trường → giá trị" đã bóc tách được, để người đăng kiểm tra trước khi điền */
export function describeImport(r: TextImportResult, opts: { multiZone: boolean }): Array<[string, string]> {
  const rows: Array<[string, string]> = [];
  if (r.title) rows.push(['Tiêu đề', r.title]);
  if (!opts.multiZone) {
    if (r.price != null) rows.push(['Giá thuê / tháng', money(r.price)]);
    if (r.area != null) rows.push(['Diện tích', `${metric(r.area)} m²`]);
    if (r.length != null && r.width != null) rows.push(['Kích thước', `${metric(r.length)} × ${metric(r.width)} m`]);
    if (r.roomType) rows.push(['Loại phòng', r.roomType]);
  }
  if (r.bedrooms != null) rows.push(['Phòng ngủ', String(r.bedrooms)]);
  if (r.bathrooms != null) rows.push(['WC', String(r.bathrooms)]);
  if (r.floor) rows.push(['Tầng', r.floor]);
  if (r.depositMode === 'amount' && r.depositAmount != null) rows.push(['Đặt cọc', money(r.depositAmount)]);
  else if (r.depositMode === 'months' && r.depositMonths != null)
    rows.push(['Đặt cọc', `${metric(r.depositMonths)} tháng tiền phòng`]);
  else if (r.depositMode === 'none') rows.push(['Đặt cọc', 'Không cần cọc']);
  if (r.electricPrice != null) rows.push(['Giá điện', `${money(r.electricPrice)}/kWh`]);
  if (r.waterPrice != null) rows.push(['Giá nước', `${money(r.waterPrice)}/m³`]);
  if (r.serviceFee != null) rows.push(['Phí dịch vụ', `${money(r.serviceFee)}/tháng`]);
  if (r.minLeaseMonths != null) rows.push(['Hợp đồng tối thiểu', `${r.minLeaseMonths} tháng`]);
  if (r.maxOccupants != null) rows.push(['Số người ở tối đa', `${r.maxOccupants} người`]);
  if (r.amenities.length) rows.push(['Tiện ích / điều kiện', r.amenities.join(', ')]);
  if (r.surcharges.length) rows.push(['Phụ thu', r.surcharges.join('; ')]);
  if (r.address) rows.push(['Địa chỉ (chọn ở bước 2)', r.address]);
  return rows;
}

/** Hợp nhất tiện ích: giữ lựa chọn hiện có, thêm của bài dán; nhãn đối lập trong cặp Có/Không thì bài dán thắng */
export function mergeAmenities(current: readonly string[], imported: readonly string[]): string[] {
  const out = new Set(current);
  for (const label of imported) {
    for (const pair of RENTAL_CONDITION_PAIRS) {
      if (label === pair.allow) out.delete(pair.deny);
      if (label === pair.deny) out.delete(pair.allow);
    }
    out.add(label);
  }
  return [...out];
}

/**
 * Kết quả bóc tách → giá trị khởi tạo cho các ô bước 1. Chỉ trả trường có dữ liệu.
 * Cơ sở nhiều khu: giá / diện tích / loại phòng nhập theo từng khu nên bỏ qua.
 */
export function importToListingValues(
  r: TextImportResult,
  current: Partial<UserListing>,
  opts: { multiZone: boolean },
): Partial<UserListing> {
  const v: Partial<UserListing> = {};
  if (r.title) v.title = r.title;
  if (!opts.multiZone) {
    if (r.price != null) v.price = r.price;
    if (r.area != null) v.area = r.area;
    if (r.length != null && r.width != null) {
      v.roomLength = r.length;
      v.roomWidth = r.width;
    }
    if (r.roomType) v.roomType = r.roomType;
  }
  if (r.bedrooms != null) v.bedrooms = r.bedrooms;
  if (r.bathrooms != null) v.bathrooms = r.bathrooms;
  if (r.floor) v.floor = r.floor;
  if (r.depositMode === 'amount' && r.depositAmount != null) {
    v.deposit = r.depositAmount;
    v.depositMonths = null;
  } else if (r.depositMode === 'months' && r.depositMonths != null) {
    v.deposit = 0;
    v.depositMonths = r.depositMonths;
  } else if (r.depositMode === 'none') {
    v.deposit = 0;
    v.depositMonths = 0;
  }
  if (r.electricPrice != null) v.electricPrice = r.electricPrice;
  if (r.waterPrice != null) v.waterPrice = r.waterPrice;
  if (r.serviceFee != null) v.serviceFee = r.serviceFee;
  if (r.minLeaseMonths != null) v.minLeaseMonths = r.minLeaseMonths;
  if (r.maxOccupants != null) v.maxOccupants = r.maxOccupants;
  if (r.amenities.length) v.amenities = mergeAmenities(current.amenities ?? [], r.amenities);
  return v;
}

const formNum = (raw: FormDataEntryValue | null): number | undefined => {
  const s = String(raw ?? '').trim();
  if (s === '') return undefined;
  const n = Number(s.replace(',', '.'));
  return Number.isFinite(n) ? n : undefined;
};

/**
 * Chụp giá trị HIỆN TẠI của các ô bước 1 (người đăng có thể đã nhập dở). Các ô bước 1 là ô không kiểm soát
 * có state riêng, nên muốn điền từ ngoài phải dựng lại chúng với giá trị khởi tạo mới —
 * chụp trước để ô không bóc tách được thì giữ nguyên những gì người đăng đã nhập.
 */
export function snapshotStep1Values(form: HTMLFormElement): Partial<UserListing> {
  const fd = new FormData(form);
  const out: Partial<UserListing> = {};
  const title = String(fd.get('title') ?? '');
  if (title) out.title = title;
  const price = formNum(fd.get('price'));
  if (price != null) out.price = price;
  const area = formNum(fd.get('area'));
  if (area != null) out.area = area;
  const len = formNum(fd.get('roomLength'));
  if (len != null) out.roomLength = len;
  const wid = formNum(fd.get('roomWidth'));
  if (wid != null) out.roomWidth = wid;
  const roomArea = formNum(fd.get('roomArea'));
  if (roomArea != null) out.roomArea = roomArea;
  const roomType = String(fd.get('roomType') ?? '');
  if (roomType) out.roomType = roomType;
  const bedrooms = formNum(fd.get('bedrooms'));
  if (bedrooms != null) out.bedrooms = bedrooms;
  const bathrooms = formNum(fd.get('bathrooms'));
  if (bathrooms != null) out.bathrooms = bathrooms;
  const floor = String(fd.get('floor') ?? '');
  if (floor) out.floor = floor;
  const deposit = formNum(fd.get('deposit'));
  if (deposit != null) out.deposit = deposit;
  // depositMonths: '' = chưa nêu (null), '0' = không cọc
  const dm = formNum(fd.get('depositMonths'));
  out.depositMonths = dm ?? null;
  for (const key of ['electricPrice', 'waterPrice', 'serviceFee'] as const) {
    const n = formNum(fd.get(key));
    if (n != null) out[key] = n;
  }
  out.minLeaseMonths = formNum(fd.get('minLeaseMonths')) ?? null;
  out.maxOccupants = formNum(fd.get('maxOccupants')) ?? null;
  out.amenities = fd.getAll('amenities').map(String);
  const availableFrom = String(fd.get('availableFrom') ?? '');
  if (availableFrom) out.availableFrom = availableFrom;
  return out;
}
