'use server';

import { nestFetch } from '@/lib/server/nest-fetch';
import { getAccessToken } from '@/lib/cookies';
import { getNestApiBaseUrl } from '@/lib/nest-api';

/** Tuỳ chọn 1 kênh: công tắc chung + từng danh mục (khớp libs/common/notifications/notification-preferences.ts) */
export type ChannelPrefs = {
  enabled: boolean;
  listings: boolean;
  appointments: boolean;
  reports: boolean;
  /** Tìm trọ: có phòng mới phù hợp yêu cầu đã đăng ký */
  search_alerts: boolean;
  system: boolean;
  moderation: boolean;
};
export type NotificationCategory = Exclude<keyof ChannelPrefs, 'enabled'>;
export type NotificationChannel = 'email' | 'push';
export type NotificationSettings = Record<NotificationChannel, ChannelPrefs> & {
  /** ADMIN / MANAGER: cố định nhận đầy đủ email + thông báo đẩy, không cho chỉnh */
  locked?: boolean;
};

const SETTINGS_PATH = `${getNestApiBaseUrl()}/auth/notification-settings`;

/** Thiếu / sai kiểu = bật (mặc định nhận tất cả) */
function normalize(raw: unknown): ChannelPrefs {
  const row = (raw || {}) as Record<string, unknown>;
  return {
    enabled: row.enabled !== false,
    listings: row.listings !== false,
    appointments: row.appointments !== false,
    reports: row.reports !== false,
    search_alerts: row.search_alerts !== false,
    system: row.system !== false,
    moderation: row.moderation !== false,
  };
}

function normalizeSettings(raw: unknown): NotificationSettings {
  const row = (raw || {}) as Record<string, unknown>;
  return { email: normalize(row.email), push: normalize(row.push), locked: row.locked === true };
}

/** Cài đặt thông báo theo kênh (email, thông báo đẩy FCM) × danh mục */
export async function getNotificationSettingsAction(): Promise<NotificationSettings | null> {
  const token = getAccessToken();
  if (!token) return null;
  try {
    const res = await nestFetch(SETTINGS_PATH, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
    return res.ok ? normalizeSettings(await res.json()) : null;
  } catch {
    return null;
  }
}

/** Chỉ gửi phần thay đổi, vd. { push: { system: false } } */
export async function updateNotificationSettingsAction(patch: {
  email?: Partial<ChannelPrefs>;
  push?: Partial<ChannelPrefs>;
}): Promise<{ ok: true; settings: NotificationSettings } | { ok: false; error: string }> {
  const token = getAccessToken();
  if (!token) return { ok: false, error: 'Vui lòng đăng nhập lại.' };
  try {
    const res = await nestFetch(SETTINGS_PATH, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
      cache: 'no-store',
    });
    if (res.status === 403) {
      return { ok: false, error: 'Tài khoản quản trị luôn nhận đầy đủ thông báo — không thể thay đổi.' };
    }
    if (!res.ok) return { ok: false, error: `Không lưu được tuỳ chọn (lỗi ${res.status}).` };
    return { ok: true, settings: normalizeSettings(await res.json()) };
  } catch {
    return { ok: false, error: 'Không kết nối được máy chủ.' };
  }
}
