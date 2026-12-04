'use server';

import { nestFetch } from '@/lib/server/nest-fetch';
import { getAccessToken } from '@/lib/cookies';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import { revalidatePath } from 'next/cache';
import type { ListingAutoApproveInfo } from '@/components/admin/ListingAutoApproveDialog';

const API_BASE_URL = getNestApiBaseUrl();

export type AdminUserRoleActionState = {
  ok: boolean;
  error: string | null;
  message: string | null;
};

const INITIAL_STATE: AdminUserRoleActionState = {
  ok: false,
  error: null,
  message: null,
};

export async function updateAdminUserRoleAction(
  _prevState: AdminUserRoleActionState = INITIAL_STATE,
  formData: FormData,
): Promise<AdminUserRoleActionState> {
  const accessToken = getAccessToken();
  if (!accessToken) {
    return { ok: false, error: 'Chưa đăng nhập', message: null };
  }

  const accountId = Number(formData.get('accountId') ?? 0);
  const role = String(formData.get('role') ?? '')
    .trim()
    .toUpperCase();

  if (!accountId || !Number.isFinite(accountId)) {
    return { ok: false, error: 'accountId không hợp lệ', message: null };
  }
  if (!['ADMIN', 'MANAGER', 'CUSTOMER'].includes(role)) {
    return { ok: false, error: 'Role không hợp lệ', message: null };
  }

  try {
    const response = await nestFetch(`${API_BASE_URL}/account/admin/users/${accountId}/role`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ role }),
      cache: 'no-store',
    });

    if (!response.ok) {
      let message = `Lỗi ${response.status}`;
      try {
        const payload = await response.json();
        if (typeof payload?.message === 'string') {
          message = payload.message;
        } else if (Array.isArray(payload?.message) && payload.message[0]) {
          message = String(payload.message[0]);
        }
      } catch {
        // ignore parse error
      }
      return { ok: false, error: message, message: null };
    }

    revalidatePath('/admin/users');
    return { ok: true, error: null, message: 'Cập nhật quyền thành công' };
  } catch {
    return { ok: false, error: 'Không thể cập nhật quyền', message: null };
  }
}

/**
 * Bật / tắt duyệt tin tự động cho người đăng đã ký cam kết với admin (chỉ ADMIN).
 * Bật: tin tạo mới / cập nhật của người này được duyệt ngay, không vào hàng chờ kiểm duyệt.
 */
export async function setListingAutoApproveAction(
  _prevState: AdminUserRoleActionState = INITIAL_STATE,
  formData: FormData,
): Promise<AdminUserRoleActionState> {
  const accessToken = getAccessToken();
  if (!accessToken) {
    return { ok: false, error: 'Chưa đăng nhập', message: null };
  }
  const accountId = Number(formData.get('accountId') ?? 0);
  if (!accountId || !Number.isFinite(accountId)) {
    return { ok: false, error: 'accountId không hợp lệ', message: null };
  }
  const enabled = String(formData.get('enabled') ?? '') === '1';
  const note = String(formData.get('note') ?? '')
    .trim()
    .slice(0, 500);
  if (enabled && String(formData.get('committed') ?? '') !== '1') {
    return {
      ok: false,
      error: 'Xác nhận người đăng đã ký cam kết với admin trước khi bật.',
      message: null,
    };
  }

  try {
    const response = await nestFetch(
      `${API_BASE_URL}/account/admin/users/${accountId}/listing-auto-approve`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ enabled, note }),
        cache: 'no-store',
      },
    );
    if (!response.ok) {
      let message = `Lỗi ${response.status}`;
      if (response.status === 403) message = 'Chỉ ADMIN được cấp quyền duyệt tin tự động.';
      try {
        const payload = await response.json();
        if (response.status !== 403) {
          if (typeof payload?.message === 'string') message = payload.message;
          else if (Array.isArray(payload?.message) && payload.message[0]) {
            message = String(payload.message[0]);
          }
        }
      } catch {
        // ignore
      }
      return { ok: false, error: message, message: null };
    }
    revalidatePath('/admin/listing-users');
    revalidatePath('/admin/users');
    return {
      ok: true,
      error: null,
      message: enabled ? 'Đã bật duyệt tin tự động' : 'Đã tắt duyệt tin tự động',
    };
  } catch {
    return { ok: false, error: 'Không thể cập nhật duyệt tin tự động', message: null };
  }
}

export async function banAdminUserAction(
  _prevState: AdminUserRoleActionState = INITIAL_STATE,
  formData: FormData,
): Promise<AdminUserRoleActionState> {
  const accessToken = getAccessToken();
  if (!accessToken) {
    return { ok: false, error: 'Chưa đăng nhập', message: null };
  }

  const accountId = Number(formData.get('accountId') ?? 0);
  if (!accountId || !Number.isFinite(accountId)) {
    return { ok: false, error: 'accountId không hợp lệ', message: null };
  }

  const unblock = String(formData.get('unblock') ?? '') === '1';
  const blockLogin = String(formData.get('blockLogin') ?? '') === '1';
  const hideListings = String(formData.get('hideListings') ?? '') === '1';
  const blockDevices = String(formData.get('blockDevices') ?? '') === '1';
  const reason = String(formData.get('reason') ?? '').trim();

  try {
    const banRes = await nestFetch(`${API_BASE_URL}/account/admin/users/${accountId}/ban`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        unblock,
        blockLogin: unblock ? undefined : blockLogin,
        blockDevices: unblock ? true : blockDevices,
        ...(reason ? { reason } : {}),
      }),
      cache: 'no-store',
    });

    if (!banRes.ok) {
      let message = `Lỗi ${banRes.status}`;
      try {
        const payload = await banRes.json();
        if (typeof payload?.message === 'string') message = payload.message;
        else if (Array.isArray(payload?.message) && payload.message[0]) {
          message = String(payload.message[0]);
        }
      } catch {
        // ignore
      }
      return { ok: false, error: message, message: null };
    }

    let hiddenListings = 0;
    if (!unblock && hideListings) {
      const hideRes = await nestFetch(
        `${API_BASE_URL}/admin/listings/by-user/${accountId}/hide`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            reason: reason || 'Tạm ẩn do admin chặn tài khoản người đăng',
          }),
          cache: 'no-store',
        },
      );
      if (hideRes.ok) {
        try {
          const payload = (await hideRes.json()) as { hidden?: number };
          hiddenListings = Number(payload.hidden) || 0;
        } catch {
          // ignore
        }
      }
    }

    revalidatePath('/admin/users');
    revalidatePath('/admin/listings');
    revalidatePath('/admin/reports');
    revalidatePath('/tin-dang-tro');

    if (unblock) {
      return {
        ok: true,
        error: null,
        message: `Đã mở khóa tài khoản #${accountId}`,
      };
    }

    const parts = [
      blockLogin ? 'chặn đăng nhập' : null,
      hideListings ? `ẩn ${hiddenListings} tin` : null,
      blockDevices ? 'chặn thiết bị đăng ký' : null,
    ].filter(Boolean);

    return {
      ok: true,
      error: null,
      message: `Đã chặn user #${accountId}${parts.length ? ` (${parts.join(', ')})` : ''}`,
    };
  } catch {
    return { ok: false, error: 'Không thể thực hiện thao tác chặn', message: null };
  }
}

export async function rotateAdminUserApiKeysAction(
  _prevState: AdminUserRoleActionState = INITIAL_STATE,
  formData: FormData,
): Promise<AdminUserRoleActionState> {
  const accessToken = getAccessToken();
  if (!accessToken) {
    return { ok: false, error: 'Chưa đăng nhập', message: null };
  }

  const accountId = Number(formData.get('accountId') ?? 0);
  if (!accountId || !Number.isFinite(accountId)) {
    return { ok: false, error: 'accountId không hợp lệ', message: null };
  }

  try {
    const response = await nestFetch(`${API_BASE_URL}/account/admin/users/${accountId}/api-keys/rotate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      cache: 'no-store',
    });

    if (!response.ok) {
      let message = `Lỗi ${response.status}`;
      try {
        const payload = await response.json();
        if (typeof payload?.message === 'string') {
          message = payload.message;
        } else if (Array.isArray(payload?.message) && payload.message[0]) {
          message = String(payload.message[0]);
        }
      } catch {
        // ignore parse error
      }
      return { ok: false, error: message, message: null };
    }

    revalidatePath('/admin/users');
    return { ok: true, error: null, message: 'Đã thay đổi API key thành công' };
  } catch {
    return { ok: false, error: 'Không thể thay đổi API key', message: null };
  }
}

export type AdminUserDetail = {
  id: number;
  email: string;
  fullname: string;
  phone: string | null;
  status: string;
  provinceId: number | null;
  isEmailVerified: boolean;
  authProvider: string;
  accountType: string;
  role: string;
  listingAutoApprove?: ListingAutoApproveInfo;
  createdAt: string;
  updatedAt: string;
};

export async function getAdminUserDetailAction(
  accountId: number,
): Promise<{ ok: true; data: AdminUserDetail } | { ok: false; error: string }> {
  const accessToken = getAccessToken();
  if (!accessToken) {
    return { ok: false, error: 'Chưa đăng nhập' };
  }
  if (!accountId || !Number.isFinite(accountId) || accountId <= 0) {
    return { ok: false, error: 'accountId không hợp lệ' };
  }

  try {
    const response = await nestFetch(`${API_BASE_URL}/account/admin/users/${accountId}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      cache: 'no-store',
    });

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
      return { ok: false, error: message };
    }

    const raw = (await response.json()) as Partial<AdminUserDetail>;
    return {
      ok: true,
      data: {
        id: Number(raw.id) || accountId,
        email: String(raw.email ?? ''),
        fullname: String(raw.fullname ?? ''),
        phone: raw.phone != null ? String(raw.phone) : null,
        status: String(raw.status ?? ''),
        provinceId:
          raw.provinceId != null && Number.isFinite(Number(raw.provinceId))
            ? Number(raw.provinceId)
            : null,
        isEmailVerified: Boolean(raw.isEmailVerified),
        authProvider: String(raw.authProvider ?? ''),
        accountType: String(raw.accountType ?? ''),
        role: String(raw.role ?? ''),
        createdAt: raw.createdAt ? String(raw.createdAt) : '',
        updatedAt: raw.updatedAt ? String(raw.updatedAt) : '',
      },
    };
  } catch {
    return { ok: false, error: 'Không thể tải hồ sơ user' };
  }
}

export type AdminAccountOption = {
  id: number;
  fullname: string;
  phone: string;
};

/** Tìm account theo fullname / SĐT (admin filter combobox). */
export async function searchAdminAccountsAction(
  keyword = '',
): Promise<{ ok: true; items: AdminAccountOption[] } | { ok: false; error: string }> {
  const accessToken = getAccessToken();
  if (!accessToken) {
    return { ok: false, error: 'Chưa đăng nhập' };
  }

  const qs = new URLSearchParams({
    page: '1',
    limit: '30',
    sortBy: 'created_at',
    sortOrder: 'DESC',
  });
  const q = keyword.trim();
  if (q) qs.set('keyword', q);

  try {
    const response = await nestFetch(`${API_BASE_URL}/account/admin/users?${qs.toString()}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      cache: 'no-store',
    });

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
      return { ok: false, error: message };
    }

    const data = (await response.json()) as {
      items?: Array<{ id?: number; fullname?: string; phone?: string | null }>;
    };
    const items = (data.items || [])
      .map((row) => ({
        id: Number(row.id) || 0,
        fullname: String(row.fullname ?? '').trim(),
        phone: row.phone != null ? String(row.phone).trim() : '',
      }))
      .filter((row) => row.id > 0);

    return { ok: true, items };
  } catch {
    return { ok: false, error: 'Không thể tìm tài khoản' };
  }
}
