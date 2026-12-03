'use server';

import {
  normalizeEntitlement,
  normalizePackages,
  normalizePagination,
  normalizeTransactions,
  normalizeTopupOrder,
  normalizeTopupOrders,
  normalizeTopupPackages,
  normalizeWallet,
  type LandTransaction,
  type MyBilling,
  type Pagination,
  type TopupOrder,
  type TopupPackage,
  type TopupReviewInput,
} from '@/lib/billing';
import { nestJson } from '@/lib/server/nest-json';
import { revalidatePath } from 'next/cache';

/** Ví LAND, gói hiện tại, hạn mức tin và các gói mua được theo vai trò người đăng. */
export async function getMyBillingAction(): Promise<{ data: MyBilling | null; error: string | null }> {
  const result = await nestJson<Record<string, unknown>>('/billing/me');
  if (!result.ok) return { data: null, error: result.error };
  const d = result.data;
  return {
    error: null,
    data: {
      wallet: normalizeWallet(d.wallet),
      entitlement: normalizeEntitlement(d.entitlement),
      packages: normalizePackages(d.packages),
      landVndRate: Number(d.landVndRate) > 0 ? Number(d.landVndRate) : 1000,
      transferContent: String(d.transferContent ?? ''),
      usedListings: Number(d.usedListings ?? 0),
    },
  };
}

export async function getMyLandTransactionsAction(
  page = 1,
): Promise<{ items: LandTransaction[]; pagination: Pagination }> {
  const result = await nestJson<unknown>(
    `/billing/me/transactions?page=${Math.max(1, page)}&limit=10`,
  );
  if (!result.ok) {
    return { items: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 1 } };
  }
  return {
    items: normalizeTransactions(result.data),
    pagination: normalizePagination(result.data, 10),
  };
}

export async function purchasePackageAction(
  packageId: number,
): Promise<{ error: string | null; message: string | null }> {
  if (!Number.isInteger(packageId) || packageId < 1) {
    return { error: 'Thiếu mã gói.', message: null };
  }
  const result = await nestJson<{
    mode?: string;
    subscription?: { packageName?: string; expiresAt?: string };
    syncedListings?: number;
  }>(`/billing/packages/${packageId}/purchase`, { method: 'POST' });
  if (!result.ok) return { error: result.error, message: null };
  revalidatePath('/dashboard/billing');
  revalidatePath('/dashboard/tin-dang');
  const sub = result.data?.subscription;
  const until = sub?.expiresAt ? new Date(sub.expiresAt).toLocaleDateString('vi-VN') : '';
  const synced = Number(result.data?.syncedListings ?? 0);
  return {
    error: null,
    message:
      `${result.data?.mode === 'extend' ? 'Đã gia hạn' : 'Đã kích hoạt'} gói ${sub?.packageName ?? ''}` +
      (until ? ` đến ${until}` : '') +
      (synced > 0 ? ` · ${synced} tin được kéo hạn theo gói.` : '.'),
  };
}

// ---------- Nạp LAND theo gói ----------

export async function getTopupPackagesAction(): Promise<TopupPackage[]> {
  const result = await nestJson<unknown>('/billing/topup-packages');
  return result.ok ? normalizeTopupPackages(result.data) : [];
}

/** Đơn nạp mới nhất của tôi — đủ để lọc "7 ngày gần nhất" ở client (API chưa có lọc theo ngày) */
export async function getMyTopupOrdersAction(): Promise<TopupOrder[]> {
  const result = await nestJson<unknown>('/billing/me/topup-orders?page=1&limit=50');
  return result.ok ? normalizeTopupOrders(result.data) : [];
}

export async function createTopupOrderAction(
  packageId: number,
): Promise<{ error: string | null; order: TopupOrder | null }> {
  if (!Number.isInteger(packageId) || packageId < 1) return { error: 'Thiếu gói nạp.', order: null };
  const result = await nestJson<unknown>('/billing/topup-orders', {
    method: 'POST',
    body: JSON.stringify({ packageId }),
  });
  if (!result.ok) return { error: result.error, order: null };
  // Không revalidatePath ở đây: Next 14 sẽ dựng lại cả trang billing trước khi trả kết quả → modal QR mở chậm.
  // Client tự router.refresh() khi đóng modal thanh toán.
  const order = normalizeTopupOrder(result.data);
  return order ? { error: null, order } : { error: 'Máy chủ trả dữ liệu đơn nạp không hợp lệ.', order: null };
}

export async function cancelMyTopupOrderAction(
  id: number,
): Promise<{ error: string | null; message: string | null }> {
  const result = await nestJson<unknown>(`/billing/topup-orders/${id}/cancel`, { method: 'POST' });
  if (!result.ok) return { error: result.error, message: null };
  revalidatePath('/dashboard/billing');
  return { error: null, message: 'Đã huỷ đơn nạp.' };
}

/** Chi tiết đơn nạp của tôi — trang thanh toán tự hỏi lại để biết SePay đã xác nhận chưa. */
export async function getMyTopupOrderAction(
  code: string,
): Promise<{ order: TopupOrder | null; balance: number | null; error: string | null }> {
  const clean = String(code ?? '').trim().toUpperCase();
  if (!/^NAP[A-Z0-9]{7}$/.test(clean)) return { order: null, balance: null, error: 'Mã đơn không hợp lệ.' };
  const result = await nestJson<unknown>(`/billing/topup-orders/${encodeURIComponent(clean)}`);
  if (!result.ok) return { order: null, balance: null, error: result.error };
  const order = normalizeTopupOrder(result.data);
  // Số dư chỉ cần khi đơn đã cộng LAND
  let balance: number | null = null;
  if (order?.status === 'PAID') {
    const me = await nestJson<{ wallet?: unknown }>('/billing/me');
    balance = me.ok ? normalizeWallet(me.data?.wallet).balance : null;
  }
  return { order, balance, error: null };
}

// ---------- Yêu cầu kiểm tra (SePay không tự xác nhận) ----------

/** Upload ảnh biên lai — xác thực đăng nhập qua API trước khi ghi file. */
export async function uploadTopupProofAction(
  formData: FormData,
): Promise<{ url: string | null; error: string | null }> {
  const me = await nestJson<{ wallet?: unknown }>('/billing/me');
  if (!me.ok) return { url: null, error: me.error };
  const accountId = normalizeWallet(me.data?.wallet).accountId;
  const file = formData.get('file');
  if (!(file instanceof File)) return { url: null, error: 'Chưa chọn ảnh.' };
  const { saveTopupProofFile } = await import('@/lib/listing-media.server');
  return saveTopupProofFile(file, accountId);
}

export async function requestTopupReviewAction(
  code: string,
  input: TopupReviewInput,
): Promise<{ error: string | null; order: TopupOrder | null }> {
  const reference = String(input.reference ?? '').trim();
  const proofUrl = String(input.proofUrl ?? '').trim();
  if (!reference && !proofUrl) {
    return { error: 'Nhập mã giao dịch ngân hàng hoặc tải ảnh biên lai.', order: null };
  }
  const paid = Math.trunc(Number(input.paidAmount));
  const result = await nestJson<unknown>(
    `/billing/topup-orders/${encodeURIComponent(String(code).trim().toUpperCase())}/review`,
    {
      method: 'POST',
      body: JSON.stringify({
        reference: reference || undefined,
        paidAmount: Number.isFinite(paid) && paid > 0 ? paid : undefined,
        proofUrl: proofUrl || undefined,
        message: String(input.message ?? '').trim() || undefined,
      }),
    },
  );
  if (!result.ok) return { error: result.error, order: null };
  revalidatePath('/dashboard/billing');
  return { error: null, order: normalizeTopupOrder(result.data) };
}
