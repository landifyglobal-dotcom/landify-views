'use server';

import {
  normalizeEntitlement,
  normalizePackage,
  normalizePackages,
  normalizePagination,
  normalizeTransactions,
  normalizeWallet,
  type AccountBilling,
  type AccountSubscription,
  type Pagination,
  type ServicePackage,
  type ServicePackageInput,
  type WalletRow,
} from '@/lib/billing';
import { nestJson } from '@/lib/server/nest-json';
import { revalidatePath } from 'next/cache';

const ADMIN_ONLY = 'Chỉ tài khoản ADMIN được quản lý gói cước và ví LAND.';

export type BillingActionState = { error: string | null; message: string | null };

function revalidateBilling() {
  revalidatePath('/admin/service-packages');
  revalidatePath('/admin/land-wallets');
  revalidatePath('/dashboard/billing');
}

// ---------- Gói cước ----------

export async function getAdminServicePackagesAction(): Promise<{
  items: ServicePackage[];
  forbidden: boolean;
  error: string | null;
}> {
  const result = await nestJson<unknown>('/admin/service-packages', {
    forbiddenMessage: ADMIN_ONLY,
  });
  if (!result.ok) {
    return { items: [], forbidden: result.status === 403, error: result.error };
  }
  return { items: normalizePackages(result.data), forbidden: false, error: null };
}

function packagePayload(input: ServicePackageInput) {
  return {
    name: String(input.name ?? '').trim(),
    targetRole: input.targetRole,
    maxListings: Math.trunc(Number(input.maxListings)),
    // Chủ nhà: server luôn đặt 30 ngày
    ...(input.targetRole === 'MOI_GIOI'
      ? { durationDays: Math.trunc(Number(input.durationDays)) }
      : {}),
    priceLand: Math.trunc(Number(input.priceLand)),
    isActive: input.isActive === true,
  };
}

function validatePackage(input: ServicePackageInput): string | null {
  const p = packagePayload(input);
  if (!p.name) return 'Vui lòng nhập tên gói.';
  if (!Number.isInteger(p.maxListings) || p.maxListings < 1) return 'Số tin tối đa phải ≥ 1.';
  if (!Number.isInteger(p.priceLand) || p.priceLand < 1) return 'Giá phải ≥ 1 LAND.';
  if (
    input.targetRole === 'MOI_GIOI' &&
    (!Number.isInteger(p.durationDays) || Number(p.durationDays) < 1)
  ) {
    return 'Số ngày hoạt động phải ≥ 1.';
  }
  return null;
}

export async function saveServicePackageAction(
  id: number | null,
  input: ServicePackageInput,
): Promise<BillingActionState & { item?: ServicePackage | null }> {
  const invalid = validatePackage(input);
  if (invalid) return { error: invalid, message: null };
  const result = await nestJson<unknown>(
    id ? `/admin/service-packages/${id}` : '/admin/service-packages',
    {
      method: id ? 'PATCH' : 'POST',
      body: JSON.stringify(packagePayload(input)),
      forbiddenMessage: ADMIN_ONLY,
    },
  );
  if (!result.ok) return { error: result.error, message: null };
  revalidateBilling();
  const item = normalizePackage(result.data);
  return {
    error: null,
    message: id ? 'Đã lưu gói cước.' : `Đã tạo gói “${item?.name ?? ''}”.`,
    item,
  };
}

export async function setServicePackageActiveAction(
  id: number,
  isActive: boolean,
): Promise<BillingActionState> {
  const result = await nestJson<unknown>(`/admin/service-packages/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ isActive }),
    forbiddenMessage: ADMIN_ONLY,
  });
  if (!result.ok) return { error: result.error, message: null };
  revalidateBilling();
  return { error: null, message: isActive ? 'Đã mở bán gói.' : 'Đã ngừng bán gói.' };
}

export async function deleteServicePackageAction(id: number): Promise<BillingActionState> {
  const result = await nestJson<unknown>(`/admin/service-packages/${id}`, {
    method: 'DELETE',
    forbiddenMessage: ADMIN_ONLY,
  });
  if (!result.ok) return { error: result.error, message: null };
  revalidateBilling();
  return { error: null, message: 'Đã xoá gói cước.' };
}

// ---------- Ví LAND ----------

export async function getAdminLandWalletsAction(query: {
  search?: string;
  page?: number;
}): Promise<{ items: WalletRow[]; pagination: Pagination; forbidden: boolean; error: string | null }> {
  const qs = new URLSearchParams();
  if (query.search?.trim()) qs.set('search', query.search.trim());
  qs.set('page', String(Math.max(1, query.page ?? 1)));
  qs.set('limit', '20');
  const result = await nestJson<unknown>(`/admin/land-wallets?${qs.toString()}`, {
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
  const raw = result.data as { items?: unknown[] };
  const items: WalletRow[] = (Array.isArray(raw?.items) ? raw.items : []).map((item) => {
    const r = (item ?? {}) as Record<string, unknown>;
    return {
      accountId: Number(r.accountId),
      fullname: String(r.fullname ?? ''),
      email: r.email ? String(r.email) : null,
      phone: r.phone ? String(r.phone) : null,
      publicCode: r.publicCode ? String(r.publicCode) : null,
      posterRole: String(r.posterRole ?? 'khach'),
      group: String(r.group) === 'MOI_GIOI' ? 'MOI_GIOI' : 'CHU_NHA',
      balance: Number(r.balance ?? 0),
    };
  });
  return { items, pagination: normalizePagination(result.data), forbidden: false, error: null };
}

export async function getAdminAccountBillingAction(
  accountId: number,
): Promise<{ data: AccountBilling | null; error: string | null }> {
  const result = await nestJson<Record<string, unknown>>(`/admin/land-wallets/${accountId}`, {
    forbiddenMessage: ADMIN_ONLY,
  });
  if (!result.ok) return { data: null, error: result.error };
  const d = result.data;
  const account = (d.account ?? {}) as Record<string, unknown>;
  const subs = Array.isArray(d.subscriptions) ? d.subscriptions : [];
  return {
    error: null,
    data: {
      account: {
        id: Number(account.id),
        fullname: String(account.fullname ?? ''),
        email: account.email ? String(account.email) : null,
        phone: account.phone ? String(account.phone) : null,
        publicCode: account.publicCode ? String(account.publicCode) : null,
        posterRole: String(account.posterRole ?? 'khach'),
      },
      transferContent: String(d.transferContent ?? ''),
      wallet: normalizeWallet(d.wallet),
      entitlement: normalizeEntitlement(d.entitlement),
      transactions: normalizeTransactions(d.transactions),
      subscriptions: subs.map((s) => {
        const r = (s ?? {}) as Record<string, unknown>;
        return {
          id: Number(r.id),
          packageId: Number(r.packageId),
          packageName: r.packageName ? String(r.packageName) : null,
          targetRole: String(r.targetRole) === 'MOI_GIOI' ? 'MOI_GIOI' : 'CHU_NHA',
          maxListings: Number(r.maxListings ?? 0),
          priceLand: Number(r.priceLand ?? 0),
          startsAt: r.startsAt ? String(r.startsAt) : null,
          expiresAt: r.expiresAt ? String(r.expiresAt) : null,
          createdAt: r.createdAt ? String(r.createdAt) : null,
        } satisfies AccountSubscription;
      }),
    },
  };
}

export async function adjustLandAction(
  accountId: number,
  input: { amount: number; type: 'TOPUP' | 'ADJUST'; note: string },
): Promise<BillingActionState & { balance?: number }> {
  const amount = Math.trunc(Number(input.amount));
  if (!Number.isInteger(amount) || amount === 0) {
    return { error: 'Nhập số LAND khác 0 (âm = trừ).', message: null };
  }
  const result = await nestJson<{ balance?: number }>(`/admin/land-wallets/${accountId}/adjust`, {
    method: 'POST',
    body: JSON.stringify({
      amount,
      type: amount < 0 ? 'ADJUST' : input.type,
      note: input.note?.trim() || undefined,
    }),
    forbiddenMessage: ADMIN_ONLY,
  });
  if (!result.ok) return { error: result.error, message: null };
  revalidateBilling();
  return {
    error: null,
    message: `${amount > 0 ? 'Đã cộng' : 'Đã trừ'} ${Math.abs(amount).toLocaleString('vi-VN')} LAND.`,
    balance: Number(result.data?.balance ?? 0),
  };
}
