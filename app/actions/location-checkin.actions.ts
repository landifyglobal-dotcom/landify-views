'use server';

import { revalidatePath } from 'next/cache';
import type { AdminCheckinPage, ListingCheckinState } from '@/lib/location-checkin';
import { nestJson } from '@/lib/server/nest-json';

/** Xác thực có mặt tại phòng (GPS check-in) — server action. Gửi check-in: app/api/listings/[id]/verify-location */

export async function getListingCheckinsAction(
  listingId: string,
): Promise<{ data: ListingCheckinState | null; error?: string }> {
  if (!/^\d{1,18}$/.test(String(listingId))) return { data: null, error: 'Mã tin không hợp lệ.' };
  const res = await nestJson<ListingCheckinState>(`/listings/${listingId}/location-checkins`);
  return res.ok ? { data: res.data } : { data: null, error: res.error };
}

/** Ảnh bằng chứng: Nest ghép URL nếu R2_PUBLIC_URL bên Nest đúng domain công khai, không thì ghép ở đây */
function proofUrlOf(key: string, fromNest: string | null): string | null {
  if (fromNest) return fromNest;
  const base = (process.env.R2_PUBLIC_URL || '').trim().replace(/\/+$/, '');
  return base && key ? `${base}/${key}` : null;
}

export async function getAdminCheckinsAction(params: {
  status?: string;
  pendingOnly?: boolean;
  listingId?: string;
  page?: number;
  limit?: number;
}): Promise<AdminCheckinPage> {
  const qs = new URLSearchParams();
  if (params.status) qs.set('status', params.status);
  if (params.pendingOnly) qs.set('pendingOnly', 'true');
  if (params.listingId) qs.set('listingId', params.listingId);
  qs.set('page', String(params.page ?? 1));
  qs.set('limit', String(params.limit ?? 20));
  const res = await nestJson<AdminCheckinPage>(`/admin/location-checkins?${qs}`, {
    forbiddenMessage: 'Bạn không có quyền xem lượt xác thực vị trí.',
  });
  if (!res.ok) {
    return { items: [], total: 0, page: 1, limit: 20, totalPages: 1, pending: 0, error: res.error };
  }
  return {
    ...res.data,
    items: (res.data.items ?? []).map((i) => ({ ...i, proofUrl: proofUrlOf(i.proofKey, i.proofUrl) })),
  };
}

export async function reviewCheckinAction(
  checkinId: string,
  decision: 'APPROVE' | 'REJECT',
  note?: string,
): Promise<{ ok: boolean; error?: string; granted?: boolean }> {
  const res = await nestJson<{ granted: boolean }>(`/admin/location-checkins/${encodeURIComponent(checkinId)}/review`, {
    method: 'PATCH',
    body: JSON.stringify({ decision, ...(note?.trim() ? { note: note.trim() } : {}) }),
    forbiddenMessage: 'Bạn không có quyền xử lý lượt xác thực vị trí.',
  });
  if (!res.ok) return { ok: false, error: res.error };
  revalidatePath('/admin/location-checkins');
  return { ok: true, granted: res.data.granted };
}
