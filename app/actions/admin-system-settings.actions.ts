'use server';

import { nestFetch } from '@/lib/server/nest-fetch';
import { clearAccessToken, getAccessToken } from '@/lib/cookies';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import {
  SYSTEM_SETTING_GROUPS,
  getAllSystemSettingFields,
  mergeSystemSettings,
  type SystemSettingsMap,
} from '@/lib/system-settings-schema';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

const API_BASE_URL = getNestApiBaseUrl();

export type AdminSystemSettingsState = {
  error: string | null;
  message: string | null;
};

const INITIAL: AdminSystemSettingsState = { error: null, message: null };

function getAuthHeaders() {
  const accessToken = getAccessToken();
  if (!accessToken) return null;
  return {
    Authorization: `Bearer ${accessToken}`,
    'Content-Type': 'application/json',
  };
}

async function shouldForceRelogin(response: Response) {
  if (response.status !== 401) return false;
  try {
    const payload = await response.clone().json();
    const msg = Array.isArray(payload?.message)
      ? String(payload.message[0] ?? '')
      : String(payload?.message ?? '');
    const normalized = msg.toLowerCase();
    return normalized.includes('access token expired') || normalized.includes('unauthorized');
  } catch {
    return response.statusText.toLowerCase().includes('unauthorized');
  }
}

async function handleExpiredSession(response: Response) {
  if (await shouldForceRelogin(response)) {
    clearAccessToken();
    redirect('/login');
  }
}

async function parseErrorMessage(response: Response, fallback: string) {
  try {
    const payload = await response.json();
    if (typeof payload?.message === 'string') return payload.message;
    if (Array.isArray(payload?.message) && payload.message.length > 0) {
      return String(payload.message[0]);
    }
  } catch {
    // Ignore parse errors.
  }
  return fallback;
}

export async function getAdminSystemSettings(): Promise<SystemSettingsMap> {
  const headers = getAuthHeaders();
  if (!headers) return mergeSystemSettings(null);

  try {
    const response = await nestFetch(`${API_BASE_URL}/account/admin/settings`, {
      method: 'GET',
      headers,
      cache: 'no-store',
    });
    await handleExpiredSession(response);
    if (!response.ok) return mergeSystemSettings(null);

    const data = (await response.json()) as {
      values?: Partial<SystemSettingsMap>;
      items?: Array<{ configKey: string; configValue: string | number | boolean }>;
    };

    if (data?.values && typeof data.values === 'object') {
      return mergeSystemSettings(data.values);
    }

    if (Array.isArray(data?.items)) {
      const mapped: Partial<SystemSettingsMap> = {};
      for (const item of data.items) {
        mapped[item.configKey] = item.configValue;
      }
      return mergeSystemSettings(mapped);
    }

    return mergeSystemSettings(null);
  } catch {
    return mergeSystemSettings(null);
  }
}

export async function updateAdminSystemSettingsAction(
  _prev: AdminSystemSettingsState = INITIAL,
  formData: FormData,
): Promise<AdminSystemSettingsState> {
  const headers = getAuthHeaders();
  if (!headers) return { error: 'Vui lòng đăng nhập lại.', message: null };

  const groupId = String(formData.get('_group') || '').trim();
  const targetFields = groupId
    ? SYSTEM_SETTING_GROUPS.find((g) => g.id === groupId)?.fields ?? []
    : getAllSystemSettingFields();

  if (targetFields.length === 0) {
    return { error: 'Nhóm cấu hình không hợp lệ.', message: null };
  }

  const payload: SystemSettingsMap = {};
  for (const field of targetFields) {
    if (field.type === 'bool') {
      payload[field.key] =
        formData.get(field.key) === 'on' || formData.get(field.key) === 'true';
      continue;
    }

    const raw = formData.get(field.key);
    if (raw == null) {
      payload[field.key] = field.defaultValue;
      continue;
    }

    if (field.type === 'int') {
      const n = Number(String(raw).trim());
      payload[field.key] = Number.isFinite(n) ? Math.trunc(n) : (field.defaultValue as number);
      continue;
    }

    if (field.type === 'decimal') {
      const n = Number(String(raw).trim());
      payload[field.key] = Number.isFinite(n) ? n : (field.defaultValue as number);
      continue;
    }

    payload[field.key] = String(raw);
  }

  try {
    const response = await nestFetch(`${API_BASE_URL}/account/admin/settings`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify(payload),
      cache: 'no-store',
    });
    await handleExpiredSession(response);
    if (!response.ok) {
      return {
        error: await parseErrorMessage(response, 'Không thể cập nhật cấu hình hệ thống.'),
        message: null,
      };
    }
    revalidatePath('/admin/settings');
    revalidatePath('/');
    revalidatePath('/tin-dang-tro');
    return { error: null, message: 'Đã lưu cấu hình hệ thống.' };
  } catch {
    return { error: 'Không thể cập nhật cấu hình hệ thống.', message: null };
  }
}
