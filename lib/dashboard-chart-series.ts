/** Chuỗi điểm cho biểu đồ: N ngày gần nhất (mặc định 7), cộng |amount| theo ngày. */
export function buildLandActivitySeries(
  items: { createdAt: string; amount: number }[],
  days = 7,
): { label: string; value: number; dateKey: string }[] {
  const result: { label: string; value: number; dateKey: string }[] = [];
  const now = new Date();
  const dayKeys: string[] = [];

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    dayKeys.push(key);
    const label = d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
    result.push({ dateKey: key, label, value: 0 });
  }

  const indexByKey = new Map(result.map((row, idx) => [row.dateKey, idx]));
  for (const it of items) {
    const day = it.createdAt?.slice(0, 10);
    if (!day) continue;
    const idx = indexByKey.get(day);
    if (idx === undefined) continue;
    result[idx].value += Math.abs(Number(it.amount) || 0);
  }

  return result;
}
