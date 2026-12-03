'use server';

import {
  normalizeCampaigns,
  normalizePagination,
  normalizeSepayTransactions,
  normalizeTopupOrders,
  normalizeTopupPackages,
  type Pagination,
  type SepayTransaction,
  type TopupCampaign,
  type TopupCampaignInput,
  type TopupOrder,
  type TopupPackage,
  type TopupPackageInput,
} from '@/lib/billing';
import { nestJson } from '@/lib/server/nest-json';
import { revalidatePath } from 'next/cache';

const ADMIN_ONLY = 'Chỉ tài khoản ADMIN được quản lý nạp LAND.';

export type TopupActionState = { error: string | null; message: string | null };

function revalidateTopup() {
  revalidatePath('/admin/topup-packages');
  revalidatePath('/admin/topup-orders');
  revalidatePath('/admin/land-wallets');
  revalidatePath('/dashboard/billing');
}

// ---------- Gói nạp & chương trình ----------

export async function getAdminTopupConfigAction(): Promise<{
  packages: TopupPackage[];
  campaigns: TopupCampaign[];
  forbidden: boolean;
  error: string | null;
}> {
  const [pkgs, camps] = await Promise.all([
    nestJson<unknown>('/admin/topup-packages', { forbiddenMessage: ADMIN_ONLY }),
    nestJson<unknown>('/admin/topup-campaigns', { forbiddenMessage: ADMIN_ONLY }),
  ]);
  const failed = !pkgs.ok ? pkgs : !camps.ok ? camps : null;
  return {
    packages: pkgs.ok ? normalizeTopupPackages(pkgs.data) : [],
    campaigns: camps.ok ? normalizeCampaigns(camps.data) : [],
    forbidden: failed?.status === 403,
    error: failed ? failed.error : null,
  };
}

export async function saveTopupPackageAction(
  id: number | null,
  input: TopupPackageInput,
): Promise<TopupActionState> {
  const body = {
    name: String(input.name ?? '').trim(),
    tier: input.tier,
    priceVnd: Math.trunc(Number(input.priceVnd)),
    landAmount: Math.trunc(Number(input.landAmount)),
    bonusLand: Math.max(0, Math.trunc(Number(input.bonusLand) || 0)),
    isActive: input.isActive === true,
  };
  if (!body.name) return { error: 'Vui lòng nhập tên gói nạp.', message: null };
  if (!(body.priceVnd >= 1000)) return { error: 'Giá nạp tối thiểu 1.000 ₫.', message: null };
  if (!(body.landAmount >= 1)) return { error: 'Số LAND phải ≥ 1.', message: null };
  const result = await nestJson<unknown>(id ? `/admin/topup-packages/${id}` : '/admin/topup-packages', {
    method: id ? 'PATCH' : 'POST',
    body: JSON.stringify(body),
    forbiddenMessage: ADMIN_ONLY,
  });
  if (!result.ok) return { error: result.error, message: null };
  revalidateTopup();
  return { error: null, message: id ? 'Đã lưu gói nạp.' : `Đã tạo gói nạp “${body.name}”.` };
}

export async function setTopupPackageActiveAction(id: number, isActive: boolean): Promise<TopupActionState> {
  const result = await nestJson<unknown>(`/admin/topup-packages/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ isActive }),
    forbiddenMessage: ADMIN_ONLY,
  });
  if (!result.ok) return { error: result.error, message: null };
  revalidateTopup();
  return { error: null, message: isActive ? 'Đã mở bán gói nạp.' : 'Đã ngừng bán gói nạp.' };
}

export async function deleteTopupPackageAction(id: number): Promise<TopupActionState> {
  const result = await nestJson<unknown>(`/admin/topup-packages/${id}`, {
    method: 'DELETE',
    forbiddenMessage: ADMIN_ONLY,
  });
  if (!result.ok) return { error: result.error, message: null };
  revalidateTopup();
  return { error: null, message: 'Đã xoá gói nạp.' };
}

/** `input.startsAt / endsAt` phải là ISO (client đổi từ datetime-local theo giờ máy). */
export async function saveTopupCampaignAction(
  id: number | null,
  input: TopupCampaignInput,
): Promise<TopupActionState> {
  const body = {
    name: String(input.name ?? '').trim(),
    bonusPercent: Math.trunc(Number(input.bonusPercent)),
    appliesTo: input.appliesTo,
    startsAt: input.startsAt,
    endsAt: input.endsAt,
    isActive: input.isActive === true,
    // null = gỡ ảnh; API chỉ nhận ảnh đã tải lên /uploads/promo-banners/
    desktopImageUrl: input.desktopImageUrl?.trim() || null,
    mobileImageUrl: input.mobileImageUrl?.trim() || null,
  };
  if (!body.name) return { error: 'Vui lòng nhập tên chương trình.', message: null };
  if (!(body.bonusPercent >= 1 && body.bonusPercent <= 500)) {
    return { error: '% tặng thêm phải từ 1 đến 500.', message: null };
  }
  if (!body.startsAt || !body.endsAt) return { error: 'Chọn thời gian bắt đầu và kết thúc.', message: null };
  const result = await nestJson<unknown>(id ? `/admin/topup-campaigns/${id}` : '/admin/topup-campaigns', {
    method: id ? 'PATCH' : 'POST',
    body: JSON.stringify(body),
    forbiddenMessage: ADMIN_ONLY,
  });
  if (!result.ok) return { error: result.error, message: null };
  revalidateTopup();
  return { error: null, message: id ? 'Đã lưu chương trình.' : `Đã tạo chương trình “${body.name}”.` };
}

export async function setTopupCampaignActiveAction(id: number, isActive: boolean): Promise<TopupActionState> {
  const result = await nestJson<unknown>(`/admin/topup-campaigns/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ isActive }),
    forbiddenMessage: ADMIN_ONLY,
  });
  if (!result.ok) return { error: result.error, message: null };
  revalidateTopup();
  return { error: null, message: isActive ? 'Đã bật chương trình.' : 'Đã tắt chương trình.' };
}

export async function deleteTopupCampaignAction(id: number): Promise<TopupActionState> {
  const result = await nestJson<unknown>(`/admin/topup-campaigns/${id}`, {
    method: 'DELETE',
    forbiddenMessage: ADMIN_ONLY,
  });
  if (!result.ok) return { error: result.error, message: null };
  revalidateTopup();
  return { error: null, message: 'Đã xoá chương trình.' };
}

// ---------- Đơn nạp ----------

export async function getAdminTopupOrdersAction(query: {
  status?: string;
  search?: string;
  page?: number;
  /** ISO — lọc theo thời điểm tạo đơn trong [from, to) */
  from?: string;
  to?: string;
}): Promise<{ items: TopupOrder[]; pagination: Pagination; forbidden: boolean; error: string | null }> {
  const qs = new URLSearchParams();
  if (query.status) qs.set('status', query.status);
  if (query.search?.trim()) qs.set('search', query.search.trim());
  if (query.from) qs.set('from', query.from);
  if (query.to) qs.set('to', query.to);
  qs.set('page', String(Math.max(1, query.page ?? 1)));
  qs.set('limit', '20');
  const result = await nestJson<unknown>(`/admin/topup-orders?${qs.toString()}`, {
    forbiddenMessage: ADMIN_ONLY,
  });
  if (!result.ok) {
    return {
      items: [],
      pagination: { page: 1, limit: 20, total: 0, totalPages: 1 },
      forbidden: result.status === 403,
      error: result.error,
    };
  }
  return {
    items: normalizeTopupOrders(result.data),
    pagination: normalizePagination(result.data),
    forbidden: false,
    error: null,
  };
}

export type TopupOrderStats = {
  from: string;
  to: string;
  total: number;
  totalVnd: number;
  paid: number;
  paidVnd: number;
  paidLand: number;
  pending: number;
  pendingVnd: number;
  expired: number;
  cancelled: number;
  reviewRequested: number;
  /** 0–1 */
  paidRate: number;
};

/** Thống kê đơn nạp theo thời điểm tạo đơn; không truyền from/to → 12 giờ gần nhất (mặc định của API). */
export async function getAdminTopupOrderStatsAction(range: {
  from?: string;
  to?: string;
}): Promise<{ stats: TopupOrderStats | null; error: string | null }> {
  const qs = new URLSearchParams();
  if (range.from) qs.set('from', range.from);
  if (range.to) qs.set('to', range.to);
  const result = await nestJson<Record<string, unknown>>(
    `/admin/topup-orders/stats${qs.toString() ? `?${qs.toString()}` : ''}`,
    { forbiddenMessage: ADMIN_ONLY },
  );
  if (!result.ok) return { stats: null, error: result.error };
  const d = result.data ?? {};
  const n = (k: string) => (Number.isFinite(Number(d[k])) ? Number(d[k]) : 0);
  return {
    error: null,
    stats: {
      from: String(d.from ?? ''),
      to: String(d.to ?? ''),
      total: n('total'),
      totalVnd: n('totalVnd'),
      paid: n('paid'),
      paidVnd: n('paidVnd'),
      paidLand: n('paidLand'),
      pending: n('pending'),
      pendingVnd: n('pendingVnd'),
      expired: n('expired'),
      cancelled: n('cancelled'),
      reviewRequested: n('reviewRequested'),
      paidRate: n('paidRate'),
    },
  };
}

export type TopupRevenuePackage = {
  packageId: number;
  packageName: string;
  tier: string;
  orders: number;
  payers: number;
  revenueVnd: number;
  totalLand: number;
  bonusLand: number;
  avgOrderVnd: number;
  /** Tỷ trọng doanh thu 0–1 */
  share: number;
};

export type TopupRevenuePayer = {
  accountId: number;
  fullname: string | null;
  email: string | null;
  phone: string | null;
  orders: number;
  revenueVnd: number;
  totalLand: number;
  lastPaidAt: string | null;
};

export type TopupRevenue = {
  from: string;
  to: string;
  bucket: 'day' | 'month';
  totals: {
    orders: number;
    payers: number;
    newPayers: number;
    revenueVnd: number;
    totalLand: number;
    bonusLand: number;
    avgOrderVnd: number;
  };
  byPackage: TopupRevenuePackage[];
  /** `bucket` = YYYY-MM-DD (đầu ngày / đầu tháng, giờ VN) */
  series: Array<{ bucket: string; orders: number; payers: number; revenueVnd: number }>;
  topPayers: TopupRevenuePayer[];
};

const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const strOrNull = (v: unknown) => (v == null || v === '' ? null : String(v));
const rows = (v: unknown) => (Array.isArray(v) ? (v as Array<Record<string, unknown>>) : []);

/** Doanh thu nạp LAND thành công; không truyền from/to → 30 ngày gần nhất (mặc định của API). */
export async function getAdminTopupRevenueAction(range: {
  from?: string;
  to?: string;
}): Promise<{ revenue: TopupRevenue | null; forbidden: boolean; error: string | null }> {
  const qs = new URLSearchParams();
  if (range.from) qs.set('from', range.from);
  if (range.to) qs.set('to', range.to);
  const result = await nestJson<Record<string, unknown>>(
    `/admin/topup-orders/revenue${qs.toString() ? `?${qs.toString()}` : ''}`,
    { forbiddenMessage: ADMIN_ONLY },
  );
  if (!result.ok) return { revenue: null, forbidden: result.status === 403, error: result.error };
  const d = result.data ?? {};
  const t = (d.totals ?? {}) as Record<string, unknown>;
  return {
    forbidden: false,
    error: null,
    revenue: {
      from: String(d.from ?? ''),
      to: String(d.to ?? ''),
      bucket: d.bucket === 'month' ? 'month' : 'day',
      totals: {
        orders: num(t.orders),
        payers: num(t.payers),
        newPayers: num(t.newPayers),
        revenueVnd: num(t.revenueVnd),
        totalLand: num(t.totalLand),
        bonusLand: num(t.bonusLand),
        avgOrderVnd: num(t.avgOrderVnd),
      },
      byPackage: rows(d.byPackage).map((r) => ({
        packageId: num(r.packageId),
        packageName: String(r.packageName ?? ''),
        tier: String(r.tier ?? ''),
        orders: num(r.orders),
        payers: num(r.payers),
        revenueVnd: num(r.revenueVnd),
        totalLand: num(r.totalLand),
        bonusLand: num(r.bonusLand),
        avgOrderVnd: num(r.avgOrderVnd),
        share: num(r.share),
      })),
      series: rows(d.series).map((r) => ({
        bucket: String(r.bucket ?? ''),
        orders: num(r.orders),
        payers: num(r.payers),
        revenueVnd: num(r.revenueVnd),
      })),
      topPayers: rows(d.topPayers).map((r) => ({
        accountId: num(r.accountId),
        fullname: strOrNull(r.fullname),
        email: strOrNull(r.email),
        phone: strOrNull(r.phone),
        orders: num(r.orders),
        revenueVnd: num(r.revenueVnd),
        totalLand: num(r.totalLand),
        lastPaidAt: strOrNull(r.lastPaidAt),
      })),
    },
  };
}

/** Badge menu admin — lỗi / không có quyền thì 0. */
export async function getPendingTopupCountAction(): Promise<number> {
  const result = await nestJson<{ count?: number }>('/admin/topup-orders/pending-count');
  return result.ok ? Number(result.data?.count ?? 0) : 0;
}

export async function confirmTopupOrderAction(id: number, note?: string): Promise<TopupActionState> {
  const result = await nestJson<{ order?: { code?: string; totalLand?: number } }>(
    `/admin/topup-orders/${id}/confirm`,
    { method: 'POST', body: JSON.stringify({ note: note?.trim() || undefined }), forbiddenMessage: ADMIN_ONLY },
  );
  if (!result.ok) return { error: result.error, message: null };
  revalidateTopup();
  const o = result.data?.order;
  return {
    error: null,
    message: `Đã xác nhận đơn ${o?.code ?? ''} · cộng ${Number(o?.totalLand ?? 0).toLocaleString('vi-VN')} LAND.`,
  };
}

export async function cancelTopupOrderAction(id: number, note?: string): Promise<TopupActionState> {
  const result = await nestJson<unknown>(`/admin/topup-orders/${id}/cancel`, {
    method: 'POST',
    body: JSON.stringify({ note: note?.trim() || undefined }),
    forbiddenMessage: ADMIN_ONLY,
  });
  if (!result.ok) return { error: result.error, message: null };
  revalidateTopup();
  return { error: null, message: 'Đã huỷ đơn nạp.' };
}

// ---------- SePay ----------

export async function getAdminSepayTransactionsAction(query: {
  status?: string;
  page?: number;
}): Promise<{
  items: SepayTransaction[];
  pagination: Pagination;
  forbidden: boolean;
  error: string | null;
}> {
  const qs = new URLSearchParams();
  if (query.status) qs.set('status', query.status);
  qs.set('page', String(Math.max(1, query.page ?? 1)));
  qs.set('limit', '30');
  const result = await nestJson<unknown>(`/admin/sepay-transactions?${qs.toString()}`, {
    forbiddenMessage: ADMIN_ONLY,
  });
  if (!result.ok) {
    return {
      items: [],
      pagination: { page: 1, limit: 30, total: 0, totalPages: 1 },
      forbidden: result.status === 403,
      error: result.error,
    };
  }
  return {
    items: normalizeSepayTransactions(result.data),
    pagination: normalizePagination(result.data, 30),
    forbidden: false,
    error: null,
  };
}

/** Từ chối yêu cầu kiểm tra (bắt buộc lý do). Duyệt = confirmTopupOrderAction. */
export async function rejectTopupReviewAction(id: number, note: string): Promise<TopupActionState> {
  const reason = String(note ?? '').trim();
  if (!reason) return { error: 'Vui lòng nhập lý do từ chối.', message: null };
  const result = await nestJson<unknown>(`/admin/topup-orders/${id}/reject-review`, {
    method: 'POST',
    body: JSON.stringify({ note: reason }),
    forbiddenMessage: ADMIN_ONLY,
  });
  if (!result.ok) return { error: result.error, message: null };
  revalidateTopup();
  return { error: null, message: 'Đã từ chối yêu cầu kiểm tra.' };
}
