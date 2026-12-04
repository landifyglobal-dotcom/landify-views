'use server';
import { nestFetch } from '@/lib/server/nest-fetch';

import { clearAccessToken, getAccessToken } from '@/lib/cookies';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

export type MyListingReport = {
  id: string;
  listingId: string;
  reason: string;
  description: string | null;
  status: string;
  handledAt: string | null;
  resolutionNote: string | null;
  resolutionAction: string | null;
  createdAt: string;
  listingTitle: string | null;
  listingCode: string | null;
  listingSlug: string | null;
};

export type MyReportsResult = {
  items: MyListingReport[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  error?: string | null;
};

export type MyReportFormState = {
  error: string | null;
  message: string | null;
};

const API = `${getNestApiBaseUrl()}/listings`;

function getAuthHeaders(json = true) {
  const accessToken = getAccessToken();
  if (!accessToken) return null;
  return {
    Authorization: `Bearer ${accessToken}`,
    ...(json ? { 'Content-Type': 'application/json' } : {}),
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
    return (
      normalized.includes('access token expired') ||
      normalized.includes('unauthorized')
    );
  } catch {
    return true;
  }
}

function parseError(payload: unknown, fallback: string) {
  if (!payload || typeof payload !== 'object') return fallback;
  const msg = (payload as { message?: unknown }).message;
  if (Array.isArray(msg)) return String(msg[0] ?? fallback);
  if (typeof msg === 'string' && msg.trim()) return msg;
  return fallback;
}

function mapReport(row: Record<string, unknown>): MyListingReport {
  const listing =
    row.listing && typeof row.listing === 'object'
      ? (row.listing as Record<string, unknown>)
      : null;
  return {
    id: String(row.id ?? ''),
    listingId: String(row.listingId ?? listing?.id ?? ''),
    reason: String(row.reason ?? '').trim() || '—',
    description: row.description != null ? String(row.description) : null,
    status: String(row.status ?? 'pending').toLowerCase(),
    handledAt: row.handledAt
      ? new Date(String(row.handledAt)).toISOString()
      : null,
    resolutionNote:
      row.resolutionNote != null ? String(row.resolutionNote) : null,
    resolutionAction:
      row.resolutionAction != null ? String(row.resolutionAction) : null,
    createdAt: row.createdAt
      ? new Date(String(row.createdAt)).toISOString()
      : new Date().toISOString(),
    listingTitle: listing?.title != null ? String(listing.title) : null,
    listingCode: listing?.code != null ? String(listing.code) : null,
    listingSlug: listing?.slug != null ? String(listing.slug) : null,
  };
}

async function apiJson<T>(
  path: string,
  init?: RequestInit,
): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  const headers = getAuthHeaders(true);
  if (!headers) return { ok: false, error: 'Vui lòng đăng nhập lại.' };

  const response = await nestFetch(`${API}${path}`, {
    ...init,
    headers: { ...headers, ...(init?.headers || {}) },
    cache: 'no-store',
  });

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
    return {
      ok: false,
      error: parseError(payload, `Lỗi API (${response.status})`),
    };
  }
  return { ok: true, data: payload as T };
}

export async function getMyReportsAction(opts?: {
  page?: number;
  limit?: number;
  status?: string;
}): Promise<MyReportsResult> {
  const page = Math.max(1, Number(opts?.page) || 1);
  const limitRaw = Number(opts?.limit) || 20;
  const limit = [10, 20, 30, 50].includes(limitRaw) ? limitRaw : 20;
  const status = String(opts?.status || '').trim().toLowerCase();

  const qs = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (status && status !== 'all') qs.set('status', status);

  const result = await apiJson<{
    items?: Array<Record<string, unknown>>;
    total?: number;
    page?: number;
    limit?: number;
    totalPages?: number;
  }>(`/reports/mine?${qs.toString()}`);

  if (!result.ok) {
    return {
      items: [],
      total: 0,
      page,
      limit,
      totalPages: 1,
      error: result.error,
    };
  }

  const items = (result.data.items || []).map(mapReport);
  const total = Number(result.data.total) || items.length;
  return {
    items,
    total,
    page: Number(result.data.page) || page,
    limit: Number(result.data.limit) || limit,
    totalPages: Number(result.data.totalPages) || Math.ceil(total / limit) || 1,
    error: null,
  };
}

/** Dùng sidebar: chỉ hiện «Quản lý báo cáo» khi user đã có ít nhất 1 báo cáo. */
export async function hasMyReportsAction(): Promise<boolean> {
  const data = await getMyReportsAction({ page: 1, limit: 10 });
  if (data.error) return false;
  return data.total > 0;
}

export async function updateMyReportAction(
  formData: FormData,
): Promise<MyReportFormState> {
  const reportId = String(formData.get('reportId') || '').trim();
  const description = String(formData.get('description') || '').trim();
  if (!reportId) return { error: 'Thiếu mã báo cáo.', message: null };

  const result = await apiJson(`/reports/mine/${encodeURIComponent(reportId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ description: description || null }),
  });
  if (!result.ok) return { error: result.error, message: null };
  revalidatePath('/dashboard/bao-cao');
  revalidatePath('/dashboard', 'layout');
  return { error: null, message: `Đã cập nhật báo cáo #${reportId}.` };
}

export async function cancelMyReportAction(
  formData: FormData,
): Promise<MyReportFormState> {
  const reportId = String(formData.get('reportId') || '').trim();
  if (!reportId) return { error: 'Thiếu mã báo cáo.', message: null };

  const result = await apiJson(
    `/reports/mine/${encodeURIComponent(reportId)}/cancel`,
    { method: 'PATCH', body: JSON.stringify({}) },
  );
  if (!result.ok) return { error: result.error, message: null };
  revalidatePath('/dashboard/bao-cao');
  revalidatePath('/dashboard', 'layout');
  revalidatePath('/admin/reports');
  return { error: null, message: `Đã hủy báo cáo #${reportId}.` };
}
