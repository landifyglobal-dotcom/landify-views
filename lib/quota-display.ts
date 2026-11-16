export function formatWhen(v?: string | null) {
  if (!v) return 'Không giới hạn';
  try {
    return new Date(v).toLocaleString('vi-VN', {
      dateStyle: 'short',
      timeStyle: 'short',
    });
  } catch {
    return v;
  }
}

export function daysLeft(v?: string | null) {
  if (!v) return null;
  const ms = new Date(v).getTime() - Date.now();
  if (!Number.isFinite(ms)) return null;
  return Math.ceil(ms / (1000 * 60 * 60 * 24));
}
