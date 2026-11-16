'use server';

import { getAccessToken } from '@/lib/cookies';
import { getNestApiBaseUrl } from '@/lib/nest-api';

export type EmailNotificationPrefs = {
  enabled: boolean;
  listings: boolean;
  appointments: boolean;
  reports: boolean;
  moderation: boolean;
};

const URL_PATH = `${getNestApiBaseUrl()}/auth/notification-preferences`;

function normalize(raw: unknown): EmailNotificationPrefs {
  const row = (raw || {}) as Record<string, unknown>;
  return {
    enabled: row.enabled !== false,
    listings: row.listings !== false,
    appointments: row.appointments !== false,
    reports: row.reports !== false,
    moderation: row.moderation !== false,
  };
}

export async function getEmailNotificationPrefsAction(): Promise<EmailNotificationPrefs | null> {
  const token = getAccessToken();
  if (!token) return null;
  try {
    const res = await fetch(URL_PATH, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
    return res.ok ? normalize(await res.json()) : null;
  } catch {
    return null;
  }
}

export async function updateEmailNotificationPrefsAction(
  patch: Partial<EmailNotificationPrefs>,
): Promise<{ ok: true; prefs: EmailNotificationPrefs } | { ok: false; error: string }> {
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
    return { ok: true, prefs: normalize(await res.json()) };
  } catch {
    return { ok: false, error: 'Không kết nối được máy chủ.' };
  }
}
