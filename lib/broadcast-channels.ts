/** Kênh gửi thông báo hệ thống — dùng chung form soạn, danh sách và chi tiết đợt gửi */
export type BroadcastChannelId = 'in_app' | 'push' | 'email';

export const BROADCAST_CHANNEL_META: Record<BroadcastChannelId, { icon: string; label: string }> = {
  in_app: { icon: '🔔', label: 'Trong ứng dụng' },
  push: { icon: '📲', label: 'Thông báo đẩy (FCM)' },
  email: { icon: '✉️', label: 'Email' },
};

export function channelLabel(c: string, withIcon = false): string {
  const meta = BROADCAST_CHANNEL_META[c as BroadcastChannelId];
  if (!meta) return c;
  return withIcon ? `${meta.icon} ${meta.label}` : meta.label;
}

/** "≈ 3 phút 20 giây" từ số giây ước tính */
export function formatEta(seconds: number): string {
  const s = Math.max(1, Math.round(seconds));
  if (s < 60) return `${s} giây`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} phút${s % 60 ? ` ${s % 60} giây` : ''}`;
  const h = Math.floor(m / 60);
  return `${h} giờ${m % 60 ? ` ${m % 60} phút` : ''}`;
}
