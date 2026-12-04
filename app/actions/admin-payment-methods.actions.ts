'use server';

import { nestFetch } from '@/lib/server/nest-fetch';
import { clearAccessToken, getAccessToken } from '@/lib/cookies';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import {
  normalizePaymentMethod,
  normalizePaymentMethodList,
  type PaymentMethod,
  type PaymentMethodInput,
} from '@/lib/payment-methods';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

export type PaymentMethodActionState = {
  error: string | null;
  message: string | null;
  item?: PaymentMethod | null;
};

export type AdminPaymentMethodsResult = {
  items: PaymentMethod[];
  /** Tài khoản không có quyền ADMIN (vd. MANAGER) */
  forbidden: boolean;
  error: string | null;
};

const ADMIN_API = `${getNestApiBaseUrl()}/admin/payment-methods`;
const PUBLIC_API = `${getNestApiBaseUrl()}/payment-methods`;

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
    return true;
  }
}

function parseErrorMessage(payload: unknown, fallback: string) {
  if (!payload || typeof payload !== 'object') return fallback;
  const msg = (payload as { message?: unknown }).message;
  if (Array.isArray(msg)) return msg.map(String).join(' · ') || fallback;
  if (typeof msg === 'string' && msg.trim()) return msg;
  return fallback;
}

async function apiJson<T>(
  url: string,
  init?: RequestInit,
): Promise<{ ok: true; data: T } | { ok: false; error: string; status: number }> {
  const headers = getAuthHeaders();
  if (!headers) return { ok: false, error: 'Vui lòng đăng nhập lại.', status: 401 };

  let response: Response;
  try {
    response = await nestFetch(url, {
      ...init,
      headers: { ...headers, ...(init?.headers || {}) },
      cache: 'no-store',
    });
  } catch {
    return { ok: false, error: 'Không kết nối được API.', status: 0 };
  }

  if (await shouldForceRelogin(response)) {
    clearAccessToken();
    redirect('/login');
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const fallback =
      response.status === 403
        ? 'Chỉ tài khoản ADMIN được quản lý cấu hình thanh toán.'
        : `Lỗi API (${response.status})`;
    return {
      ok: false,
      error: response.status === 403 ? fallback : parseErrorMessage(payload, fallback),
      status: response.status,
    };
  }
  return { ok: true, data: payload as T };
}

function revalidatePaymentPaths() {
  revalidatePath('/admin/payment-methods');
  revalidatePath('/dashboard/billing');
}

/** Chỉ gửi các cột của bảng payment_method; icon rỗng → null (gỡ icon). */
function toPayload(input: PaymentMethodInput) {
  const iconUrl = String(input.iconUrl ?? '').trim();
  return {
    code: String(input.code ?? '').trim().toUpperCase(),
    name: String(input.name ?? '').trim(),
    iconUrl: iconUrl || null,
    accountNumber: String(input.accountNumber ?? '').replace(/\s+/g, ''),
    accountName: String(input.accountName ?? '').trim(),
    isActive: input.isActive === true,
  };
}

function validateInput(input: PaymentMethodInput): string | null {
  const p = toPayload(input);
  if (!p.code) return 'Vui lòng nhập tên viết tắt.';
  if (!p.name) return 'Vui lòng nhập tên ngân hàng / ví.';
  if (!p.accountNumber) return 'Vui lòng nhập số tài khoản.';
  if (!p.accountName) return 'Vui lòng nhập tên chủ tài khoản thụ hưởng.';
  return null;
}

/** Admin: toàn bộ tài khoản nhận thanh toán (kể cả đang tắt). */
export async function getAdminPaymentMethodsAction(): Promise<AdminPaymentMethodsResult> {
  const result = await apiJson<unknown>(ADMIN_API);
  if (!result.ok) {
    return { items: [], forbidden: result.status === 403, error: result.error };
  }
  return { items: normalizePaymentMethodList(result.data), forbidden: false, error: null };
}

export async function createPaymentMethodAction(
  input: PaymentMethodInput,
): Promise<PaymentMethodActionState> {
  const invalid = validateInput(input);
  if (invalid) return { error: invalid, message: null };
  const result = await apiJson<unknown>(ADMIN_API, {
    method: 'POST',
    body: JSON.stringify(toPayload(input)),
  });
  if (!result.ok) return { error: result.error, message: null };
  revalidatePaymentPaths();
  const item = normalizePaymentMethod(result.data);
  return { error: null, message: `Đã thêm tài khoản ${item?.code ?? ''}.`.trim(), item };
}

export async function updatePaymentMethodAction(
  id: number,
  input: PaymentMethodInput,
): Promise<PaymentMethodActionState> {
  if (!Number.isInteger(id) || id < 1) return { error: 'Thiếu mã cấu hình.', message: null };
  const invalid = validateInput(input);
  if (invalid) return { error: invalid, message: null };
  const result = await apiJson<unknown>(`${ADMIN_API}/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(toPayload(input)),
  });
  if (!result.ok) return { error: result.error, message: null };
  revalidatePaymentPaths();
  return { error: null, message: 'Đã lưu thay đổi.', item: normalizePaymentMethod(result.data) };
}

/** Bật/tắt nhanh từ danh sách. */
export async function setPaymentMethodActiveAction(
  id: number,
  isActive: boolean,
): Promise<PaymentMethodActionState> {
  if (!Number.isInteger(id) || id < 1) return { error: 'Thiếu mã cấu hình.', message: null };
  const result = await apiJson<unknown>(`${ADMIN_API}/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ isActive: isActive === true }),
  });
  if (!result.ok) return { error: result.error, message: null };
  revalidatePaymentPaths();
  return {
    error: null,
    message: isActive ? 'Đã bật tài khoản.' : 'Đã tắt tài khoản.',
    item: normalizePaymentMethod(result.data),
  };
}

export async function deletePaymentMethodAction(id: number): Promise<PaymentMethodActionState> {
  if (!Number.isInteger(id) || id < 1) return { error: 'Thiếu mã cấu hình.', message: null };
  const result = await apiJson<unknown>(`${ADMIN_API}/${id}`, { method: 'DELETE' });
  if (!result.ok) return { error: result.error, message: null };
  revalidatePaymentPaths();
  return { error: null, message: 'Đã xoá tài khoản nhận thanh toán.' };
}

/** Công khai: tài khoản đang bật — dùng cho trang thanh toán của người dùng. */
export async function getPublicPaymentMethods(): Promise<PaymentMethod[]> {
  try {
    const response = await nestFetch(PUBLIC_API, { next: { revalidate: 60 } });
    if (!response.ok) return [];
    return normalizePaymentMethodList(await response.json());
  } catch {
    return [];
  }
}
