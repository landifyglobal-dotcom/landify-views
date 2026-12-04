'use server';

import { nestFetch } from '@/lib/server/nest-fetch';
import { clearAccessToken, getAccessToken } from '@/lib/cookies';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

const API_BASE_URL = getNestApiBaseUrl();

export type MyApiKeys = {
  canManage: boolean;
  hasKeys: boolean;
  queryKey: string | null;
  dataKey: string | null;
  queryKeyMasked?: string | null;
  dataKeyMasked?: string | null;
  createdAt: string | null;
  updatedAt: string | null;
};

export type ApiKeysActionState = {
  error: string | null;
  message: string | null;
};

const INITIAL: ApiKeysActionState = { error: null, message: null };

function getAuthHeaders() {
  const accessToken = getAccessToken();
  if (!accessToken) return null;
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${accessToken}`,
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
    // ignore
  }
  return fallback;
}

export async function getMyApiKeys(): Promise<MyApiKeys | null> {
  const headers = getAuthHeaders();
  if (!headers) return null;
  try {
    const response = await nestFetch(`${API_BASE_URL}/auth/api-keys/me`, {
      method: 'GET',
      headers,
      cache: 'no-store',
    });
    await handleExpiredSession(response);
    if (!response.ok) return null;
    return (await response.json()) as MyApiKeys;
  } catch {
    return null;
  }
}

export async function generateMyApiKeysAction(
  _prev: ApiKeysActionState = INITIAL,
): Promise<ApiKeysActionState> {
  const headers = getAuthHeaders();
  if (!headers) return { error: 'Vui lòng đăng nhập lại.', message: null };
  try {
    const response = await nestFetch(`${API_BASE_URL}/auth/api-keys/generate`, {
      method: 'POST',
      headers,
      cache: 'no-store',
    });
    await handleExpiredSession(response);
    if (!response.ok) {
      return {
        error: await parseErrorMessage(response, 'Không thể tạo API key.'),
        message: null,
      };
    }
    revalidatePath('/dashboard/api-keys');
    revalidatePath('/admin/users');
    return { error: null, message: 'Đã tạo/cập nhật API key thành công.' };
  } catch {
    return { error: 'Không thể tạo API key.', message: null };
  }
}
