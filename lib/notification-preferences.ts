/** Tuỳ chọn nhận thông báo của người dùng: kênh × loại (khớp backend notification-preferences) */
export type PrefChannel = 'in_app' | 'push' | 'email';
export type PrefCategory = 'listings' | 'appointments' | 'reports' | 'moderation' | 'system';

export type ChannelPrefs = { enabled: boolean } & Record<PrefCategory, boolean>;
export type NotificationPrefs = Record<PrefChannel, ChannelPrefs>;
export type NotificationPrefsPatch = Partial<Record<PrefChannel, Partial<ChannelPrefs>>>;

export const PREF_CHANNELS: Array<{ id: PrefChannel; icon: string; label: string; short: string; hint: string }> = [
  { id: 'in_app', icon: '🔔', label: 'Trong ứng dụng', short: 'Ứng dụng', hint: 'Chuông thông báo' },
  { id: 'push', icon: '📲', label: 'Thông báo đẩy', short: 'Đẩy', hint: 'Trình duyệt / điện thoại' },
  { id: 'email', icon: '✉️', label: 'Email', short: 'Email', hint: 'Hộp thư của bạn' },
];

export const PREF_CATEGORIES: Array<{ id: PrefCategory; title: string; hint: string; staffOnly?: boolean }> = [
  { id: 'listings', title: 'Tin đăng', hint: 'Gửi duyệt, được duyệt, bị từ chối, tạm ẩn, gia hạn, xoá…' },
  { id: 'appointments', title: 'Lịch xem phòng', hint: 'Yêu cầu mới, xác nhận, từ chối hoặc huỷ lịch' },
  { id: 'reports', title: 'Báo cáo', hint: 'Kết quả xử lý báo cáo bạn đã gửi' },
  { id: 'system', title: 'Thông báo từ LANDIFY', hint: 'Bảo trì, tin tức, cập nhật chung do quản trị viên gửi' },
  { id: 'moderation', title: 'Kiểm duyệt', hint: 'Có tin mới chờ duyệt hoặc báo cáo vi phạm mới', staffOnly: true },
];

const bool = (v: unknown) => v !== false;

function normalizeChannel(raw: unknown): ChannelPrefs {
  const row = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    enabled: bool(row.enabled),
    listings: bool(row.listings),
    appointments: bool(row.appointments),
    reports: bool(row.reports),
    moderation: bool(row.moderation),
    system: bool(row.system),
  };
}

export function normalizeNotificationPrefs(raw: unknown): NotificationPrefs {
  const row = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return { in_app: normalizeChannel(row.in_app), push: normalizeChannel(row.push), email: normalizeChannel(row.email) };
}
