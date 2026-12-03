/**
 * Điều kiện thuê của tin đăng — khớp Nest apps/common/listing-rental-terms.ts và migration gis 038.
 * null / undefined = tin không nêu điều kiện.
 */

export type RentalTermKey = 'minLeaseMonths' | 'depositMonths' | 'maxOccupants';

export type RentalTermSpec = {
  key: RentalTermKey;
  label: string;
  /** Giá trị gợi ý (chip) */
  presets: readonly number[];
  min: number;
  max: number;
  step: number;
  unit: string;
  /** Nhãn chip "không nêu" */
  noneLabel: string;
  hint: string;
};

export const RENTAL_TERM_SPECS: readonly RentalTermSpec[] = [
  {
    key: 'minLeaseMonths',
    label: 'Thuê / hợp đồng tối thiểu',
    presets: [3, 6, 12, 24],
    min: 1,
    max: 120,
    step: 1,
    unit: 'tháng',
    noneLabel: 'Không yêu cầu',
    hint: 'Thời gian ký hợp đồng ngắn nhất bạn chấp nhận.',
  },
  {
    key: 'depositMonths',
    label: 'Điều kiện cọc',
    presets: [1, 2, 3],
    min: 0,
    max: 12,
    step: 0.5,
    unit: 'tháng tiền phòng',
    noneLabel: 'Không nêu',
    hint: 'Số tháng tiền phòng phải đặt cọc (nhập 0 nếu không cần cọc).',
  },
  {
    key: 'maxOccupants',
    label: 'Số người ở tối đa',
    presets: [1, 2, 4],
    min: 1,
    max: 20,
    step: 1,
    unit: 'người',
    noneLabel: 'Không giới hạn',
    hint: 'Số người tối đa được ở trong 1 phòng.',
  },
] as const;

/**
 * Điều kiện thuê hiển thị trong nhóm "Điều kiện thuê" của form — KHÔNG gồm cọc:
 * cọc nhập ở trường "Đặt cọc" (thẻ Chi phí đi kèm) để không trùng.
 */
export const FORM_RENTAL_TERM_SPECS: readonly RentalTermSpec[] = RENTAL_TERM_SPECS.filter(
  (s) => s.key !== 'depositMonths',
);

export function rentalTermSpec(key: RentalTermKey): RentalTermSpec {
  return RENTAL_TERM_SPECS.find((s) => s.key === key)!;
}

const nf = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });

/** 12 → "1 năm", 18 → "18 tháng", 24 → "2 năm" */
export function formatLeaseMonths(months: number): string {
  if (months >= 12 && months % 12 === 0) return `${months / 12} năm`;
  return `${months} tháng`;
}

/** 0 → "Không cọc", 1.5 → "1,5 tháng" */
export function formatDepositMonths(months: number): string {
  return months === 0 ? 'Không cọc' : `${nf.format(months)} tháng`;
}

export function formatMaxOccupants(n: number): string {
  return `${n} người`;
}

/** Nhãn chip gợi ý trong form */
export function formatRentalTermValue(key: RentalTermKey, value: number): string {
  if (key === 'minLeaseMonths') return formatLeaseMonths(value);
  if (key === 'depositMonths') return formatDepositMonths(value);
  return formatMaxOccupants(value);
}

/** Chuẩn hoá giá trị (từ API / form) theo giới hạn; ngoài khoảng → null */
export function normalizeRentalTerm(key: RentalTermKey, raw: unknown): number | null {
  if (raw == null || raw === '') return null;
  const n = Number(String(raw).replace(',', '.'));
  if (!Number.isFinite(n)) return null;
  const spec = rentalTermSpec(key);
  const v = key === 'depositMonths' ? Math.round(n * 2) / 2 : Math.round(n);
  if (v < spec.min || v > spec.max) return null;
  return v;
}

export type ListingRentalTerms = {
  minLeaseMonths?: number | null;
  depositMonths?: number | null;
  maxOccupants?: number | null;
};

/**
 * Một giá trị "Tiền cọc" thống nhất từ 2 trường của tin:
 * - có số tiền cọc (deposit > 0) → số tiền
 * - cọc theo tháng → "2 tháng (≈ 5.000.000 đ)" (bỏ ước tính khi `short` hoặc chưa có giá)
 * - 0 tháng → "Không cọc"; không nêu gì → "Thoả thuận"
 */
export function depositSummary(
  listing: { deposit?: number | null; depositMonths?: number | null; price?: number | null },
  formatMoney: (n: number) => string,
  opts?: { short?: boolean },
): string {
  const amount = Number(listing.deposit) || 0;
  if (amount > 0) return formatMoney(amount);
  const months = listing.depositMonths;
  if (months === 0) return 'Không cọc';
  if (months != null && months > 0) {
    const price = Number(listing.price) || 0;
    if (opts?.short || price <= 0) return formatDepositMonths(months);
    return `${formatDepositMonths(months)} (≈ ${formatMoney(Math.round(price * months))})`;
  }
  return 'Thoả thuận';
}

/**
 * Các dòng "nhãn — giá trị" để hiển thị ở trang chi tiết / bản đồ / quản trị.
 * Cọc kèm số tiền ước tính khi biết giá thuê và tin chưa nhập tiền cọc cụ thể.
 * `omitDeposit`: bỏ dòng cọc khi nơi hiển thị đã có ô "Tiền cọc" (depositSummary) — tránh trùng.
 */
export function rentalTermRows(
  terms: ListingRentalTerms,
  opts?: { price?: number; formatMoney?: (n: number) => string; omitDeposit?: boolean },
): Array<{ key: RentalTermKey; label: string; value: string }> {
  const rows: Array<{ key: RentalTermKey; label: string; value: string }> = [];
  if (terms.minLeaseMonths != null) {
    rows.push({ key: 'minLeaseMonths', label: 'Thuê tối thiểu', value: formatLeaseMonths(terms.minLeaseMonths) });
  }
  if (terms.depositMonths != null && !opts?.omitDeposit) {
    let value = formatDepositMonths(terms.depositMonths);
    const price = opts?.price ?? 0;
    if (terms.depositMonths > 0 && price > 0 && opts?.formatMoney) {
      value += ` (≈ ${opts.formatMoney(Math.round(price * terms.depositMonths))})`;
    }
    rows.push({ key: 'depositMonths', label: 'Cọc', value });
  }
  if (terms.maxOccupants != null) {
    rows.push({ key: 'maxOccupants', label: 'Ở tối đa', value: formatMaxOccupants(terms.maxOccupants) });
  }
  return rows;
}
