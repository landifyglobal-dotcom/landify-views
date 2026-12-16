/** Màu phân loại cho biểu đồ tròn / cột — 5 màu đầu bộ đã kiểm bằng validate_palette (đủ phân biệt kể cả mù màu) */
export const STATS_CATEGORY_COLORS = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac'] as const;
/** Phần "Khác": xám trung tính, không dùng thêm sắc độ */
export const STATS_OTHER_COLOR = '#9ca3af';

/**
 * Gán màu theo thực thể (nhãn) cho nhiều biểu đồ cùng chiều dữ liệu, để "Phòng đơn" luôn cùng màu ở mọi biểu đồ.
 * Xếp theo tổng số lượng gộp từ mọi danh sách; từ hạng 6 trở đi là "Khác".
 */
export function colorMapByTotal(...lists: Array<Array<{ label: string; count: number }>>): Map<string, string> {
  const totals = new Map<string, number>();
  for (const list of lists) for (const r of list) totals.set(r.label, (totals.get(r.label) ?? 0) + r.count);
  const order = [...totals.entries()].sort((a, b) => b[1] - a[1]).map(([label]) => label);
  return new Map(order.map((label, i) => [label, STATS_CATEGORY_COLORS[i] ?? STATS_OTHER_COLOR]));
}
