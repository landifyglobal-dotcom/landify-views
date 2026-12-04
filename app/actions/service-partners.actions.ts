'use server';

import { nestFetch } from '@/lib/server/nest-fetch';
import type {
  AdminServicePartner,
  AdminServicePartnerRow,
  AdminServicePartnerStats,
  MyServicePartner,
  PublicServicePartner,
  ServiceCategory,
  ServicePartnerPlan,
} from '@/lib/service-partners';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import { nestJson } from '@/lib/server/nest-json';
import { revalidatePath } from 'next/cache';

const FORBIDDEN = 'Chỉ quản trị viên được quản lý đối tác dịch vụ.';
type Result = { ok: boolean; error: string | null; message?: string | null };

/** API công khai (không cần đăng nhập) — cache ngắn để trang tin không gọi lại liên tục */
async function publicGet<T>(path: string, revalidate = 60): Promise<T | null> {
  try {
    const res = await nestFetch(`${getNestApiBaseUrl()}${path}`, { next: { revalidate } });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

// ---------- Công khai ----------

export async function getServiceCategoriesAction(): Promise<ServiceCategory[]> {
  return (await publicGet<ServiceCategory[]>('/service-partners/categories', 300)) ?? [];
}

export async function getServicePartnerPlansAction(): Promise<ServicePartnerPlan[]> {
  return (await publicGet<ServicePartnerPlan[]>('/service-partners/plans', 60)) ?? [];
}

export async function getServicePartnersAction(q: {
  wardId?: number | string | null;
  categoryIds?: number[];
  page?: number;
  limit?: number;
}): Promise<{ items: PublicServicePartner[]; total: number; page: number; limit: number }> {
  const sp = new URLSearchParams();
  const ward = Math.trunc(Number(q.wardId));
  if (ward > 0) sp.set('wardId', String(ward));
  if (q.categoryIds?.length) sp.set('categories', q.categoryIds.join(','));
  sp.set('page', String(Math.max(1, Number(q.page) || 1)));
  sp.set('limit', String(Math.min(50, Math.max(1, Number(q.limit) || 12))));
  return (
    (await publicGet<{ items: PublicServicePartner[]; total: number; page: number; limit: number }>(
      `/service-partners?${sp.toString()}`,
    )) ?? { items: [], total: 0, page: 1, limit: 12 }
  );
}

/** Hồ sơ công khai của 1 đối tác đang hoạt động (null nếu không còn hiển thị) */
export async function getServicePartnerAction(id: number): Promise<PublicServicePartner | null> {
  const n = Math.trunc(Number(id));
  if (!(n > 0)) return null;
  return publicGet<PublicServicePartner>(`/service-partners/${n}`);
}

// ---------- Đối tác ----------

export async function getMyServicePartnerAction(): Promise<{ partner: MyServicePartner | null; error: string | null }> {
  const res = await nestJson<{ partner: MyServicePartner | null }>('/service-partners/me');
  return res.ok ? { partner: res.data.partner, error: null } : { partner: null, error: res.error };
}

export async function subscribeServicePartnerPlanAction(planId: number): Promise<Result> {
  const res = await nestJson<{ plan: { name: string }; balance: number; partner: MyServicePartner }>(
    `/service-partners/me/subscribe/${Math.trunc(planId)}`,
    { method: 'POST' },
  );
  if (!res.ok) return { ok: false, error: res.error };
  revalidatePath('/dashboard/doi-tac-dich-vu');
  return {
    ok: true,
    error: null,
    message: `Đã thanh toán ${res.data.plan.name}. Số dư còn ${res.data.balance} LAND.`,
  };
}

// ---------- Admin: hồ sơ ----------

export type AdminServicePartnerQuery = {
  status?: string;
  q?: string;
  partnerType?: string;
  categoryId?: number | string;
  wardId?: number | string;
  billing?: string;
  sort?: string;
  page?: number;
};

export async function getAdminServicePartnersAction(q: AdminServicePartnerQuery) {
  const sp = new URLSearchParams();
  if (q.status) sp.set('status', q.status);
  if (q.q) sp.set('q', q.q);
  if (q.partnerType) sp.set('partnerType', q.partnerType);
  if (Math.trunc(Number(q.categoryId)) > 0) sp.set('categoryId', String(Math.trunc(Number(q.categoryId))));
  if (Math.trunc(Number(q.wardId)) > 0) sp.set('wardId', String(Math.trunc(Number(q.wardId))));
  if (q.billing) sp.set('billing', q.billing);
  if (q.sort) sp.set('sort', q.sort);
  sp.set('page', String(Math.max(1, Number(q.page) || 1)));
  sp.set('limit', '20');
  const res = await nestJson<{ items: AdminServicePartnerRow[]; total: number; page: number; limit: number }>(
    `/admin/service-partners?${sp.toString()}`,
    { forbiddenMessage: FORBIDDEN },
  );
  return res.ok ? { ...res.data, error: null } : { items: [], total: 0, page: 1, limit: 20, error: res.error };
}

export async function getAdminServicePartnerStatsAction(): Promise<{
  stats: AdminServicePartnerStats | null;
  error: string | null;
}> {
  const res = await nestJson<AdminServicePartnerStats>('/admin/service-partners/stats', {
    forbiddenMessage: FORBIDDEN,
  });
  return res.ok ? { stats: res.data, error: null } : { stats: null, error: res.error };
}

/** Số hồ sơ chờ duyệt — badge menu admin */
export async function getPendingServicePartnerCountAction(): Promise<number> {
  const res = await nestJson<{ total?: number }>('/admin/service-partners?status=PENDING&page=1&limit=1', {
    forbiddenMessage: FORBIDDEN,
  });
  return res.ok ? Number(res.data?.total) || 0 : 0;
}

export async function getAdminServicePartnerAction(id: number) {
  const res = await nestJson<AdminServicePartner>(`/admin/service-partners/${Math.trunc(id)}`, {
    forbiddenMessage: FORBIDDEN,
  });
  return res.ok ? { item: res.data, error: null } : { item: null, error: res.error };
}

async function adminPost(path: string, body: unknown, method = 'POST', revalidate: string[] = []): Promise<Result> {
  const res = await nestJson<unknown>(path, {
    method,
    body: JSON.stringify(body ?? {}),
    forbiddenMessage: FORBIDDEN,
  });
  if (!res.ok) return { ok: false, error: res.error };
  for (const p of revalidate) revalidatePath(p);
  return { ok: true, error: null };
}

const partnerPaths = (id: number) => ['/admin/service-partners', `/admin/service-partners/${id}`];

/** Miễn phí hiển thị: chọn dịch vụ được miễn phí (≥ 1 khi isFree), hạn (yyyy-mm-dd, trống = vô thời hạn) */
type FreeInput = { isFree: boolean; freeCategoryIds: number[]; freeUntil?: string | null; freeNote?: string };

export async function approveServicePartnerAction(
  id: number,
  input: { note?: string } & FreeInput,
) {
  return adminPost(
    `/admin/service-partners/${id}/approve`,
    {
      note: input.note?.trim() || undefined,
      isFree: input.isFree,
      freeCategoryIds: input.isFree ? input.freeCategoryIds : [],
      freeUntil: input.isFree && input.freeUntil ? new Date(`${input.freeUntil}T23:59:59+07:00`).toISOString() : null,
      freeNote: input.isFree ? input.freeNote?.trim() || null : null,
    },
    'POST',
    partnerPaths(id),
  );
}

export async function rejectServicePartnerAction(id: number, reason: string) {
  return adminPost(`/admin/service-partners/${id}/reject`, { reason: reason.trim() }, 'POST', partnerPaths(id));
}

export async function suspendServicePartnerAction(id: number, reason: string) {
  return adminPost(`/admin/service-partners/${id}/suspend`, { reason: reason.trim() }, 'POST', partnerPaths(id));
}

export async function reinstateServicePartnerAction(id: number) {
  return adminPost(`/admin/service-partners/${id}/reinstate`, {}, 'POST', partnerPaths(id));
}

export async function setServicePartnerFreeAction(
  id: number,
  input: FreeInput,
) {
  return adminPost(
    `/admin/service-partners/${id}/free`,
    {
      isFree: input.isFree,
      freeCategoryIds: input.isFree ? input.freeCategoryIds : [],
      freeUntil: input.isFree && input.freeUntil ? new Date(`${input.freeUntil}T23:59:59+07:00`).toISOString() : null,
      freeNote: input.isFree ? input.freeNote?.trim() || null : null,
    },
    'PATCH',
    partnerPaths(id),
  );
}

// ---------- Admin: loại dịch vụ & gói ----------

export async function getAdminServiceConfigAction(): Promise<{
  categories: ServiceCategory[];
  plans: ServicePartnerPlan[];
  error: string | null;
}> {
  const [c, p] = await Promise.all([
    nestJson<ServiceCategory[]>('/admin/service-partner-config/categories', { forbiddenMessage: FORBIDDEN }),
    nestJson<ServicePartnerPlan[]>('/admin/service-partner-config/plans', { forbiddenMessage: FORBIDDEN }),
  ]);
  return {
    categories: c.ok ? c.data : [],
    plans: p.ok ? p.data : [],
    error: !c.ok ? c.error : !p.ok ? p.error : null,
  };
}

const CONFIG_PATHS = ['/admin/service-partner-config'];

export async function saveServiceCategoryAction(
  id: number | null,
  data: { code: string; name: string; icon?: string; sortOrder?: number; isActive?: boolean },
) {
  return id
    ? adminPost(`/admin/service-partner-config/categories/${id}`, data, 'PATCH', CONFIG_PATHS)
    : adminPost('/admin/service-partner-config/categories', data, 'POST', CONFIG_PATHS);
}

export async function saveServicePartnerPlanAction(
  id: number | null,
  data: { name: string; months: number; priceLand: number; isActive?: boolean; sortOrder?: number },
) {
  return id
    ? adminPost(`/admin/service-partner-config/plans/${id}`, data, 'PATCH', CONFIG_PATHS)
    : adminPost('/admin/service-partner-config/plans', data, 'POST', CONFIG_PATHS);
}
