'use server';

import { nestFetch } from '@/lib/server/nest-fetch';
import { clearAccessToken, getAccessToken } from '@/lib/cookies';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

const API_BASE_URL = getNestApiBaseUrl();

export type LandWallet = {
  accountId: number;
  landBalance: number;
  totalTopup: number;
  totalSpent: number;
};

export type LandTransactionItem = {
  id?: number;
  transactionId?: number;
  type: string;
  amount: number;
  balanceBefore?: number;
  balanceAfter?: number;
  note: string;
  packetId?: number | null;
  createdAt: string;
};

export type PaginationMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export type ActiveSubscription = {
  id: number;
  accountId: number;
  packetId?: number | null;
  status: string;
  startedAt?: string | null;
  expiredAt?: string | null;
  totalQuota?: number | null;
  usedQuota?: number | null;
  createdAt?: string | null;
};

export type ItemUploadFormatStat = {
  fileExt: string;
  totalItemFileUploads: number;
};

export type LandActionState = {
  error: string | null;
  message: string | null;
};

export type BillingPacket = {
  id: number;
  name: string;
  description?: string;
  topupAmount: number | string;
  bonusPercent?: number | string;
  bonusLand?: number | string;
  totalLand: number | string;
  status?: string;
  sortOrder?: number;
  /** TOPUP | SERVICE | null (legacy) */
  packetKind?: string | null;
  /** INDIVIDUAL | ORGANIZATION (service package) */
  targetType?: string | null;
};

export type TopupBankAccount = {
  id: number;
  name_bank: string;
  name_slug: string;
  account_number: string;
  account_name: string;
  image?: string;
  image_url?: string;
};

export type TopupPaymentResult = {
  paymentId: number;
  code: string;
  transferContent: string;
  totalPayment: number;
  totalLand: number;
  bonusLand: number;
  bankAccount: TopupBankAccount;
  /** Thông tin gói nạp (API trả về sau khi tạo lệnh) */
  packetId?: number;
  packetName?: string;
  bonusPercent?: number;
};

export type TopupPaymentItem = {
  id: number;
  code: string;
  status: string;
  total_payment: number | string;
  total_land: number | string;
  bonus_land: number | string;
  packetId?: number | null;
  transfer_content?: string | null;
  sepay_transaction_id?: string | null;
  created_at?: string;
  updated_at?: string;
};

const INITIAL_ACTION_STATE: LandActionState = { error: null, message: null };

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
    const rawMessage = Array.isArray(payload?.message)
      ? String(payload.message[0] ?? '')
      : String(payload?.message ?? '');
    const normalized = rawMessage.toLowerCase();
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
    // Ignore parse errors.
  }
  return fallback;
}

export async function getLandWallet(): Promise<LandWallet | null> {
  const headers = getAuthHeaders();
  if (!headers) return null;

  try {
    const response = await nestFetch(`${API_BASE_URL}/auth/land/wallet`, {
      method: 'GET',
      headers,
      cache: 'no-store',
    });
    await handleExpiredSession(response);
    if (!response.ok) return null;
    return (await response.json()) as LandWallet;
  } catch {
    return null;
  }
}

export async function topupLandAction(
  _prev: LandActionState = INITIAL_ACTION_STATE,
  formData: FormData,
): Promise<LandActionState> {
  const headers = getAuthHeaders();
  if (!headers) return { error: 'Vui lòng đăng nhập lại.', message: null };

  const amount = Number(formData.get('amount') ?? 0);
  const note = String(formData.get('note') ?? '').trim();
  if (!Number.isFinite(amount) || amount <= 0) {
    return { error: 'Số LAND nạp phải lớn hơn 0.', message: null };
  }

  try {
    const response = await nestFetch(`${API_BASE_URL}/auth/land/topup`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ amount, ...(note ? { note } : {}) }),
      cache: 'no-store',
    });
    await handleExpiredSession(response);
    if (!response.ok) {
      return {
        error: await parseErrorMessage(response, 'Không thể nạp LAND.'),
        message: null,
      };
    }
    const payload = (await response.json().catch(() => null)) as { message?: string } | null;
    revalidatePath('/dashboard/billing');
    return { error: null, message: payload?.message || 'Nạp LAND thành công.' };
  } catch {
    return { error: 'Không thể nạp LAND. Vui lòng thử lại.', message: null };
  }
}

export type TopupPaymentActionState = LandActionState & {
  payment: TopupPaymentResult | null;
};

const INITIAL_TOPUP_PAYMENT_STATE: TopupPaymentActionState = {
  error: null,
  message: null,
  payment: null,
};

export async function createLandTopupPaymentAction(
  _prev: TopupPaymentActionState = INITIAL_TOPUP_PAYMENT_STATE,
  formData: FormData,
): Promise<TopupPaymentActionState> {
  const headers = getAuthHeaders();
  if (!headers) return { error: 'Vui lòng đăng nhập lại.', message: null, payment: null };

  const packetId = Number(formData.get('packetId') ?? 0);
  if (!Number.isFinite(packetId) || packetId <= 0) {
    return { error: 'Packet nạp LAND không hợp lệ.', message: null, payment: null };
  }

  try {
    const response = await nestFetch(`${API_BASE_URL}/payment-banking/topup`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ packetId }),
      cache: 'no-store',
    });
    await handleExpiredSession(response);
    if (!response.ok) {
      return {
        error: await parseErrorMessage(response, 'Không thể tạo yêu cầu nạp LAND.'),
        message: null,
        payment: null,
      };
    }
    const payload = (await response.json()) as TopupPaymentResult & { message?: string };
    revalidatePath('/dashboard/billing');
    return {
      error: null,
      message: payload?.message || 'Đã tạo yêu cầu nạp LAND.',
      payment: {
        paymentId: payload.paymentId,
        code: payload.code,
        transferContent: payload.transferContent,
        totalPayment: Number(payload.totalPayment || 0),
        totalLand: Number(payload.totalLand || 0),
        bonusLand: Number(payload.bonusLand || 0),
        bankAccount: payload.bankAccount,
        packetId: payload.packetId,
        packetName: payload.packetName,
        bonusPercent:
          payload.bonusPercent != null && Number.isFinite(Number(payload.bonusPercent))
            ? Number(payload.bonusPercent)
            : undefined,
      },
    };
  } catch {
    return { error: 'Không thể tạo yêu cầu nạp LAND. Vui lòng thử lại.', message: null, payment: null };
  }
}

export async function buySubscriptionByLandAction(
  _prev: LandActionState = INITIAL_ACTION_STATE,
  formData: FormData,
): Promise<LandActionState> {
  const headers = getAuthHeaders();
  if (!headers) return { error: 'Vui lòng đăng nhập lại.', message: null };

  const packageId = Number(formData.get('packageId') ?? 0);
  if (!Number.isFinite(packageId) || packageId <= 0) {
    return { error: 'Gói dịch vụ không hợp lệ.', message: null };
  }

  try {
    const response = await nestFetch(`${API_BASE_URL}/subscriptions/purchase`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ packageId }),
      cache: 'no-store',
    });
    await handleExpiredSession(response);
    if (response.ok) {
      const payload = (await response.json().catch(() => null)) as { message?: string } | null;
      revalidatePath('/dashboard/billing');
      return { error: null, message: payload?.message || 'Mua gói thành công.' };
    }

    // Fallback legacy endpoint để tránh lỗi 500 từ gateway chưa restart đồng bộ.
    if (response.status >= 500) {
      const legacyResponse = await nestFetch(`${API_BASE_URL}/auth/subscriptions/buy-by-land`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ packetId: packageId }),
        cache: 'no-store',
      });
      await handleExpiredSession(legacyResponse);
      if (legacyResponse.ok) {
        const payload = (await legacyResponse.json().catch(() => null)) as { message?: string } | null;
        revalidatePath('/dashboard/billing');
        return {
          error: null,
          message: payload?.message || 'Mua gói thành công.',
        };
      }
      return {
        error: await parseErrorMessage(legacyResponse, 'Không thể mua gói bằng LAND.'),
        message: null,
      };
    }
    return {
      error: await parseErrorMessage(response, 'Không thể mua gói bằng LAND.'),
      message: null,
    };
  } catch {
    return { error: 'Không thể mua gói bằng LAND. Vui lòng thử lại.', message: null };
  }
}

export async function getLandTransactions(params?: {
  page?: number;
  limit?: number;
}): Promise<{ items: LandTransactionItem[]; pagination: PaginationMeta } | null> {
  const headers = getAuthHeaders();
  if (!headers) return null;

  const page = Math.max(1, Number(params?.page || 1));
  const limit = Math.min(100, Math.max(1, Number(params?.limit || 10)));

  try {
    const response = await nestFetch(
      `${API_BASE_URL}/auth/land/transactions?page=${page}&limit=${limit}`,
      {
        method: 'GET',
        headers,
        cache: 'no-store',
      },
    );
    await handleExpiredSession(response);
    if (!response.ok) return null;
    return (await response.json()) as { items: LandTransactionItem[]; pagination: PaginationMeta };
  } catch {
    return null;
  }
}

export async function getMyTopupPayments(params?: {
  page?: number;
  limit?: number;
}): Promise<{ items: TopupPaymentItem[]; pagination: PaginationMeta } | null> {
  const headers = getAuthHeaders();
  if (!headers) return null;

  const page = Math.max(1, Number(params?.page || 1));
  const limit = Math.min(100, Math.max(1, Number(params?.limit || 10)));

  try {
    const response = await nestFetch(
      `${API_BASE_URL}/payment-banking/topup?page=${page}&limit=${limit}`,
      {
        method: 'GET',
        headers,
        cache: 'no-store',
      },
    );
    await handleExpiredSession(response);
    if (!response.ok) return null;
    return (await response.json()) as { items: TopupPaymentItem[]; pagination: PaginationMeta };
  } catch {
    return null;
  }
}

export async function getMyTopupPaymentDetail(id: number): Promise<TopupPaymentItem | null> {
  const headers = getAuthHeaders();
  if (!headers) return null;
  if (!Number.isFinite(id) || id <= 0) return null;

  try {
    const response = await nestFetch(`${API_BASE_URL}/payment-banking/topup/${id}`, {
      method: 'GET',
      headers,
      cache: 'no-store',
    });
    await handleExpiredSession(response);
    if (!response.ok) return null;
    return (await response.json()) as TopupPaymentItem;
  } catch {
    return null;
  }
}

export async function getMyActiveSubscription(): Promise<ActiveSubscription | null> {
  const headers = getAuthHeaders();
  if (!headers) return null;
  try {
    const response = await nestFetch(`${API_BASE_URL}/subscriptions/me/active`, {
      method: 'GET',
      headers,
      cache: 'no-store',
    });
    await handleExpiredSession(response);
    if (!response.ok) return null;
    return (await response.json()) as ActiveSubscription;
  } catch {
    return null;
  }
}

/** Số item GIS còn hiệu lực (không gồm bản ghi đã xóa mềm), khớp `gis-upload-data-count-items-by-accounts`. */
export async function getMyGisItemUploadUsage(): Promise<number | null> {
  const headers = getAuthHeaders();
  if (!headers) return null;
  try {
    const qs = new URLSearchParams({ page: '1', limit: '1' });
    const response = await nestFetch(
      `${API_BASE_URL}/controller-gis/upload-data/my-uploads?${qs.toString()}`,
      {
        method: 'GET',
        headers,
        cache: 'no-store',
      },
    );
    await handleExpiredSession(response);
    if (!response.ok) return null;
    const data = (await response.json()) as { itemFileUploadsUsed?: unknown };
    const raw = data.itemFileUploadsUsed;
    if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0) {
      return Math.floor(raw);
    }
    return null;
  } catch {
    return null;
  }
}

/** Tỷ trọng format upload theo item_file_uploads trong toàn bộ lịch sử (all-time). */
export async function getMyItemUploadFormatBreakdownAllTime(): Promise<ItemUploadFormatStat[] | null> {
  const headers = getAuthHeaders();
  if (!headers) return null;
  try {
    const today = new Date();
    const toDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(
      today.getDate(),
    ).padStart(2, '0')}`;
    const query = new URLSearchParams({
      fromDate: '1970-01-01',
      toDate,
    });
    const response = await nestFetch(
      `${API_BASE_URL}/statistical-account/item-file-uploads?${query.toString()}`,
      {
        method: 'GET',
        headers,
        cache: 'no-store',
      },
    );
    await handleExpiredSession(response);
    if (!response.ok) return null;
    const data = (await response.json()) as {
      formatBreakdownInSelectedRange?: Array<{ fileExt?: unknown; totalItemFileUploads?: unknown }>;
    };
    const rows = Array.isArray(data?.formatBreakdownInSelectedRange)
      ? data.formatBreakdownInSelectedRange
      : [];
    return rows
      .map((row) => ({
        fileExt: typeof row?.fileExt === 'string' && row.fileExt.trim() ? row.fileExt.trim() : 'unknown',
        totalItemFileUploads: Number(row?.totalItemFileUploads) || 0,
      }))
      .filter((row) => row.totalItemFileUploads > 0);
  } catch {
    return null;
  }
}

export async function consumeQuotaAction(
  _prev: LandActionState = INITIAL_ACTION_STATE,
  formData: FormData,
): Promise<LandActionState> {
  const headers = getAuthHeaders();
  if (!headers) return { error: 'Vui lòng đăng nhập lại.', message: null };

  const unitsRaw = formData.get('units');
  const action = String(formData.get('action') ?? '').trim();
  const units = unitsRaw == null || unitsRaw === '' ? undefined : Number(unitsRaw);
  if (units !== undefined && (!Number.isFinite(units) || units <= 0)) {
    return { error: 'units phải lớn hơn 0.', message: null };
  }

  try {
    const response = await nestFetch(`${API_BASE_URL}/auth/usage/consume`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        ...(units !== undefined ? { units } : {}),
        ...(action ? { action } : {}),
      }),
      cache: 'no-store',
    });
    await handleExpiredSession(response);
    if (!response.ok) {
      return {
        error: await parseErrorMessage(response, 'Không thể trừ quota sử dụng.'),
        message: null,
      };
    }
    const payload = (await response.json().catch(() => null)) as { message?: string } | null;
    revalidatePath('/dashboard');
    return { error: null, message: payload?.message || 'Đã cập nhật quota sử dụng.' };
  } catch {
    return { error: 'Không thể trừ quota sử dụng. Vui lòng thử lại.', message: null };
  }
}

function mapLandTopupPacketRow(row: Record<string, unknown>): BillingPacket {
  const bp = row.bonusPercent ?? row.bonus_percent;
  const bl = row.bonusLand ?? row.bonus_land;
  return {
    id: Number(row.id),
    name: String(row.name ?? ''),
    description: row.description != null ? String(row.description) : undefined,
    topupAmount: (row.topupAmount ?? row.topup_amount ?? 0) as number | string,
    bonusPercent: bp != null ? (bp as number | string) : undefined,
    bonusLand: bl != null ? (bl as number | string) : undefined,
    totalLand: (row.totalLand ?? row.total_land ?? 0) as number | string,
    status: row.status != null ? String(row.status) : undefined,
    sortOrder: row.sortOrder != null ? Number(row.sortOrder) : undefined,
    packetKind:
      row.packetKind != null
        ? String(row.packetKind)
        : row.packet_kind != null
          ? String(row.packet_kind)
          : null,
    targetType:
      row.targetType != null
        ? String(row.targetType)
        : row.target_type != null
          ? String(row.target_type)
          : null,
  };
}

function parseLandTopupPacketListPayload(payload: unknown): BillingPacket[] {
  if (!payload || typeof payload !== 'object') return [];
  const obj = payload as { items?: unknown };
  if (!Array.isArray(obj.items)) return [];
  return obj.items.map((item) =>
    mapLandTopupPacketRow(typeof item === 'object' && item ? (item as Record<string, unknown>) : {}),
  );
}

/** Gói nạp LAND (chuyển khoản) — API user, không cần quyền admin */
export async function getActiveTopupPacketsForBilling(): Promise<BillingPacket[]> {
  const headers = getAuthHeaders();
  if (!headers) return [];

  try {
    const response = await nestFetch(`${API_BASE_URL}/payment-banking/topup-packets?page=1&limit=100`, {
      method: 'GET',
      headers,
      cache: 'no-store',
    });
    await handleExpiredSession(response);
    if (!response.ok) return [];
    const payload = await response.json().catch(() => null);
    return parseLandTopupPacketListPayload(payload);
  } catch {
    return [];
  }
}

/** Gói dịch vụ (mua bằng LAND) — catalog cho user */
export async function getActiveServicePackagesForBilling(
  targetType?: 'INDIVIDUAL' | 'ORGANIZATION',
): Promise<BillingPacket[]> {
  const headers = getAuthHeaders();
  if (!headers) return [];

  try {
    const params = new URLSearchParams();
    params.set('page', '1');
    params.set('limit', '100');
    if (targetType) params.set('targetType', targetType);

    const response = await nestFetch(
      `${API_BASE_URL}/subscriptions/packages/catalog?${params.toString()}`,
      {
        method: 'GET',
        headers,
        cache: 'no-store',
      },
    );
    await handleExpiredSession(response);
    if (!response.ok) return [];
    const payload = await response.json().catch(() => null);
    return parseLandTopupPacketListPayload(payload);
  } catch {
    return [];
  }
}

/** @deprecated Dùng getActiveTopupPacketsForBilling — endpoint cũ cần quyền admin */
export async function getBillingPackets(): Promise<BillingPacket[]> {
  return getActiveTopupPacketsForBilling();
}
