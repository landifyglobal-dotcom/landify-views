'use server';
import { nestFetch } from '@/lib/server/nest-fetch';

import { clearAccessToken, getAccessToken } from '@/lib/cookies';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import { revalidatePath } from 'next/cache';

const API = `${getNestApiBaseUrl()}/listings`;

export type ReportListingResult = {
  ok: boolean;
  error?: string;
};

function parseErrorMessage(payload: unknown, fallback: string) {
  if (!payload || typeof payload !== 'object') return fallback;
  const msg = (payload as { message?: unknown }).message;
  if (Array.isArray(msg)) return String(msg[0] ?? fallback);
  if (typeof msg === 'string' && msg.trim()) return msg;
  return fallback;
}

export async function reportListingAction(input: {
  listingId: string;
  reason: string;
  description?: string;
}): Promise<ReportListingResult> {
  const accessToken = getAccessToken();
  if (!accessToken) {
    return { ok: false, error: 'Vui lòng đăng nhập để báo cáo tin.' };
  }

  const listingId = String(input.listingId ?? '').trim();
  const reason = String(input.reason ?? '').trim();
  const description = String(input.description ?? '').trim();

  if (!/^\d+$/.test(listingId)) {
    return { ok: false, error: 'Không báo cáo được tin này.' };
  }
  if (!reason || reason.length > 100) {
    return { ok: false, error: 'Vui lòng chọn lý do báo cáo.' };
  }
  if (description.length > 1000) {
    return { ok: false, error: 'Mô tả tối đa 1000 ký tự.' };
  }

  const response = await nestFetch(`${API}/${encodeURIComponent(listingId)}/report`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      reason,
      ...(description ? { description } : {}),
    }),
    cache: 'no-store',
  });

  if (response.status === 401) {
    clearAccessToken();
    return { ok: false, error: 'Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.' };
  }

  if (response.status === 429) {
    return { ok: false, error: 'Bạn gửi báo cáo quá nhanh, vui lòng thử lại sau ít phút.' };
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
      error: parseErrorMessage(payload, `Không gửi được báo cáo (${response.status})`),
    };
  }

  revalidatePath('/tin-dang-tro');
  revalidatePath('/maps');
  revalidatePath('/admin/reports');
  revalidatePath('/admin/listings');
  revalidatePath('/dashboard/bao-cao');
  revalidatePath('/dashboard', 'layout');

  return { ok: true };
}
