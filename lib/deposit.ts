/** Tiền cọc: theo SỐ THÁNG tiền phòng, hoặc một SỐ TIỀN cụ thể. */

export type DepositValue = { deposit: number | null; depositMonths: number | null };

export const DEPOSIT_MONTH_OPTIONS = [1, 2, 3, 4, 5, 6, 12];

/**
 * Đọc số tiền kiểu người Việt hay gõ: "3tr", "4tr5", "4,5 triệu", "500k", "4.500.000".
 * Không hiểu được (kể cả số trần dưới 1.000 như "45") → null, để hỏi lại thay vì ghi sai.
 */
export function parseVnd(raw: string): number | null {
  const text = String(raw)
    .normalize('NFC')
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/(đồng|vnđ|vnd|đ)$/, '');
  if (!text) return null;

  // "4tr5" = 4.500.000 · "4tr05" = 4.050.000 · "4,5tr" = 4.500.000
  const million = /^(\d+(?:[.,]\d+)?)(?:triệu|trieu|tr)(\d{0,3})$/.exec(text);
  if (million) {
    const [, head, tail] = million;
    if (tail && /[.,]/.test(head)) return null;
    return Math.round(Number(head.replace(',', '.')) * 1_000_000) + Number(tail.padEnd(3, '0')) * 1000;
  }

  const thousand = /^(\d+)(?:k|nghìn|ngàn)$/.exec(text);
  if (thousand) return Number(thousand[1]) * 1000;

  if (!/^(\d+|\d{1,3}([.,]\d{3})+)$/.test(text)) return null;
  const value = Number(text.replace(/[.,]/g, ''));
  return value > 0 && value < 1000 ? null : value;
}

/** "2 tháng (5.000.000 đ)" hoặc "4.500.000 đ" */
export function formatDeposit(
  value: { deposit?: number | null; depositMonths?: number | null },
  price: number | null | undefined,
  format: (amount: number) => string,
): string {
  const months = value.depositMonths;
  if (!months) return format(value.deposit ?? 0);
  return price && price > 0 ? `${months} tháng (${format(months * price)})` : `${months} tháng`;
}
