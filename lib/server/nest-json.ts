import { nestFetch } from '@/lib/server/nest-fetch';
import { clearAccessToken, getAccessToken } from '@/lib/cookies';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import { redirect } from 'next/navigation';

/** Chỉ dùng trong server action / server component (đọc cookie đăng nhập). */

export type NestJsonResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; status: number; payload: unknown };

function messageOf(payload: unknown, fallback: string) {
  if (!payload || typeof payload !== 'object') return fallback;
  const msg = (payload as { message?: unknown }).message;
  if (Array.isArray(msg)) return msg.map(String).join(' · ') || fallback;
  if (typeof msg === 'string' && msg.trim()) return msg;
  return fallback;
}

/**
 * Gọi API Nest kèm token đăng nhập. Hết phiên → về /login.
 * `forbiddenMessage` thay cho thông báo 403 chung của RolesGuard ("Forbidden resource").
 */
export async function nestJson<T>(
  path: string,
  init?: RequestInit & { forbiddenMessage?: string },
): Promise<NestJsonResult<T>> {
  const token = getAccessToken();
  if (!token) return { ok: false, error: 'Vui lòng đăng nhập lại.', status: 401, payload: null };

  const { forbiddenMessage, ...requestInit } = init ?? {};
  let response: Response;
  try {
    response = await nestFetch(`${getNestApiBaseUrl()}${path}`, {
      ...requestInit,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        ...(requestInit.headers || {}),
      },
      cache: 'no-store',
    });
  } catch {
    return { ok: false, error: 'Không kết nối được API.', status: 0, payload: null };
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (response.status === 401) {
    const msg = messageOf(payload, '').toLowerCase();
    if (!msg || msg.includes('expired') || msg.includes('unauthorized')) {
      clearAccessToken();
      redirect('/login');
    }
  }

  if (!response.ok) {
    const raw = messageOf(payload, '');
    const isGenericForbidden =
      response.status === 403 && (!raw || /forbidden resource/i.test(raw));
    const error =
      isGenericForbidden && forbiddenMessage
        ? forbiddenMessage
        : raw || `Lỗi API (${response.status})`;
    return { ok: false, error, status: response.status, payload };
  }
  return { ok: true, data: payload as T };
}
