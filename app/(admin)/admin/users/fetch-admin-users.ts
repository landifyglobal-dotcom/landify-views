import { nestFetch } from '@/lib/server/nest-fetch';
import { getAccessToken } from '@/lib/cookies';
import {
  buildAdminUsersApiQuery,
  type AdminUsersParsedQuery,
} from '@/lib/admin-users-query';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import { redirect } from 'next/navigation';

const API_BASE_URL = getNestApiBaseUrl();

export type AdminUserListItem = {
  id: number;
  email: string;
  fullname: string;
  phone: string;
  status: string;
  isActive: boolean;
  isLocked: boolean;
  accountType: string;
  accountTypeLabel: string;
  role: string;
  isEmailVerified: boolean;
  authProvider: string;
  /** Duyệt tin tự động — người đăng đã ký cam kết với admin */
  listingAutoApprove?: {
    enabled: boolean;
    grantedAt: string | null;
    note: string | null;
  };
  landBalance: number;
  activeSubscription: {
    subscriptionId: number;
    packetId: number | null;
    packetName: string | null;
    startedAt: string | null;
    expiredAt: string | null;
    totalQuota: number | null;
    usedQuota: number | null;
  } | null;
  organizationMembers: Array<{
    memberAccountId: number;
    email: string;
    fullname: string;
    phone: string;
    joinedAt: string;
  }>;
  apiKeys: {
    hasKeys: boolean;
    queryKeyMasked: string | null;
    dataKeyMasked: string | null;
    createdAt: string | null;
    updatedAt: string | null;
  };
  createdAt: string;
  updatedAt: string;
};

export type AdminUsersListResponse = {
  items: AdminUserListItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  appliedQuery: Record<string, unknown>;
};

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
    return response.statusText.toLowerCase().includes('unauthorized');
  }
}

async function handleExpiredSession(response: Response) {
  if (await shouldForceRelogin(response)) {
    redirect('/login');
  }
}

export async function fetchAdminUsersList(
  query: AdminUsersParsedQuery,
): Promise<
  | { ok: true; data: AdminUsersListResponse }
  | { ok: false; error: string; status: number }
> {
  const accessToken = getAccessToken();
  if (!accessToken) {
    return { ok: false, error: 'Chưa đăng nhập', status: 401 };
  }

  const qs = buildAdminUsersApiQuery(query);
  const response = await nestFetch(`${API_BASE_URL}/account/admin/users?${qs}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    cache: 'no-store',
  });

  await handleExpiredSession(response);

  if (!response.ok) {
    let message = `Lỗi ${response.status}`;
    try {
      const payload = await response.json();
      if (typeof payload?.message === 'string') message = payload.message;
      else if (Array.isArray(payload?.message) && payload.message[0]) {
        message = String(payload.message[0]);
      }
    } catch {
      // ignore
    }
    return { ok: false, error: message, status: response.status };
  }

  const data = (await response.json()) as AdminUsersListResponse;
  return { ok: true, data };
}
