/** Số thông báo mỗi trang ở trang quản lý thông báo (người dùng + admin) */
export const NOTIFICATIONS_PAGE_SIZE = 10;

/** Số trang cần hiện: 1 … 4 5 6 … 20 (luôn có trang đầu / cuối, trang đang xem và 1 trang kề hai bên) */
export function pageWindow(current: number, last: number): Array<number | 'gap'> {
  const wanted = new Set([1, last, current - 1, current, current + 1].filter((n) => n >= 1 && n <= last));
  const sorted = [...wanted].sort((a, b) => a - b);
  const out: Array<number | 'gap'> = [];
  sorted.forEach((n, i) => {
    if (i > 0 && n - sorted[i - 1] > 1) out.push('gap');
    out.push(n);
  });
  return out;
}
