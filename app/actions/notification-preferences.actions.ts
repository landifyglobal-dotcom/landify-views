'use server';

import { getAccessToken } from '@/lib/cookies';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import {
  normalizeNotificationPrefs,
  type NotificationPrefs,
  type NotificationPrefsPatch,
} from '@/lib/notification-preferences';

const URL_PATH = `${getNestApiBaseUrl()}/auth/notification-preferences`;

export async function getNotificationPrefsAction(): Promise<NotificationPrefs | null> {
  const token = getAccessToken();
  if (!token) return null;
  try {
    const res = await fetch(URL_PATH, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
    return res.ok ? normalizeNotificationPrefs(await res.json()) : null;
  } catch {
    return null;
  }
}

export async function updateNotificationPrefsAction(
  patch: NotificationPrefsPatch,
): Promise<{ ok: true; prefs: NotificationPrefs } | { ok: false; error: string }> {
  const token = getAccessToken();
  if (!token) return { ok: false, error: 'Vui lòng đăng nhập lại.' };
  try {
    const res = await fetch(URL_PATH, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
      cache: 'no-store',
    });
    if (!res.ok) return { ok: false, error: `Không lưu được tuỳ chọn (lỗi ${res.status}).` };
    return { ok: true, prefs: normalizeNotificationPrefs(await res.json()) };
  } catch {
    return { ok: false, error: 'Không kết nối được máy chủ.' };
  }
}
