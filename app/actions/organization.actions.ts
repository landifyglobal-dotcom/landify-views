'use server';

import { nestFetch } from '@/lib/server/nest-fetch';
import { clearAccessToken, getAccessToken } from '@/lib/cookies';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

const API_BASE_URL = getNestApiBaseUrl();

export type OrganizationMember = {
  memberAccountId: number;
  email: string;
  fullname: string;
  phone: string;
  accountType: string;
  role: string;
  joinedAt: string;
};

export type OrganizationInvitation = {
  invitationId: number;
  invitedEmail: string;
  invitedAccountId?: number | null;
  invitedByAccountId?: number | null;
  expiresAt: string;
  createdAt: string;
};

export type PaginationMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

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
    const statusText = response.statusText.toLowerCase();
    return statusText.includes('unauthorized');
  }
}

async function handleExpiredSession(response: Response) {
  if (await shouldForceRelogin(response)) {
    clearAccessToken();
    redirect('/login');
  }
}

export async function getOrganizationMembers(params?: {
  page?: number;
  limit?: number;
}): Promise<{ items: OrganizationMember[]; pagination: PaginationMeta } | null> {
  const headers = getAuthHeaders();
  if (!headers) return null;

  const page = Math.max(1, Number(params?.page || 1));
  const limit = Math.min(100, Math.max(1, Number(params?.limit || 10)));

  try {
    const response = await nestFetch(
      `${API_BASE_URL}/auth/organization/members?page=${page}&limit=${limit}`,
      {
        method: 'GET',
        headers,
        cache: 'no-store',
      },
    );
    await handleExpiredSession(response);
    if (!response.ok) return null;
    return (await response.json()) as { items: OrganizationMember[]; pagination: PaginationMeta };
  } catch {
    return null;
  }
}

export async function getPendingOrganizationInvitations(params?: {
  page?: number;
  limit?: number;
}): Promise<{ items: OrganizationInvitation[]; pagination: PaginationMeta } | null> {
  const headers = getAuthHeaders();
  if (!headers) return null;

  const page = Math.max(1, Number(params?.page || 1));
  const limit = Math.min(100, Math.max(1, Number(params?.limit || 10)));

  try {
    const response = await nestFetch(
      `${API_BASE_URL}/auth/organization/invitations/pending?page=${page}&limit=${limit}`,
      {
        method: 'GET',
        headers,
        cache: 'no-store',
      },
    );
    await handleExpiredSession(response);
    if (!response.ok) return null;
    return (await response.json()) as { items: OrganizationInvitation[]; pagination: PaginationMeta };
  } catch {
    return null;
  }
}

export async function removeOrganizationMemberAction(
  _prev: { error: string | null; message: string | null } = { error: null, message: null },
  formData: FormData,
) {
  const headers = getAuthHeaders();
  if (!headers) {
    return { error: 'Vui lòng đăng nhập lại.', message: null };
  }

  const memberAccountId = Number(formData.get('memberAccountId') ?? 0);
  if (!memberAccountId) {
    return { error: 'Thiếu memberAccountId hợp lệ.', message: null };
  }

  try {
    const response = await nestFetch(`${API_BASE_URL}/auth/organization/members/${memberAccountId}`, {
      method: 'DELETE',
      headers,
      cache: 'no-store',
    });
    await handleExpiredSession(response);

    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as { message?: string } | null;
      return { error: payload?.message || 'Không thể xoá thành viên.', message: null };
    }

    revalidatePath('/dashboard/organization-management');
    return { error: null, message: 'Đã xoá thành viên khỏi tổ chức.' };
  } catch {
    return { error: 'Không thể xoá thành viên. Vui lòng thử lại.', message: null };
  }
}

export async function inviteOrganizationMemberAction(
  _prev: { error: string | null; message: string | null } = { error: null, message: null },
  formData: FormData,
) {
  const headers = getAuthHeaders();
  if (!headers) {
    return { error: 'Vui lòng đăng nhập lại.', message: null };
  }

  const email = String(formData.get('email') ?? '').trim();
  if (!email) {
    return { error: 'Vui lòng nhập email cần mời.', message: null };
  }

  try {
    const response = await nestFetch(`${API_BASE_URL}/auth/organization/invite-member`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ email }),
      cache: 'no-store',
    });
    await handleExpiredSession(response);

    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as { message?: string } | null;
      return { error: payload?.message || 'Không thể gửi lời mời.', message: null };
    }

    revalidatePath('/dashboard/organization-management');
    return { error: null, message: 'Đã gửi lời mời tham gia tổ chức.' };
  } catch {
    return { error: 'Không thể gửi lời mời. Vui lòng thử lại.', message: null };
  }
}

type OrganizationFormState = { error: string | null; message: string | null };

const DEFAULT_FORM_STATE: OrganizationFormState = { error: null, message: null };

export async function resendOrganizationInvitationAction(
  _prev: OrganizationFormState = DEFAULT_FORM_STATE,
  formData: FormData,
): Promise<OrganizationFormState> {
  const headers = getAuthHeaders();
  if (!headers) {
    return { error: 'Vui lòng đăng nhập lại.', message: null };
  }

  const invitationId = Number(formData.get('invitationId') ?? 0);
  if (!invitationId) {
    return { error: 'Thiếu invitationId hợp lệ.', message: null };
  }

  try {
    const response = await nestFetch(`${API_BASE_URL}/auth/organization/invitations/${invitationId}/resend`, {
      method: 'POST',
      headers,
      cache: 'no-store',
    });
    await handleExpiredSession(response);
    const payload = (await response.json().catch(() => null)) as { message?: string } | null;
    if (!response.ok) {
      return { error: payload?.message || 'Không thể mời lại.', message: null };
    }
    revalidatePath('/dashboard/organization-management');
    return { error: null, message: payload?.message || 'Đã gửi lại lời mời.' };
  } catch {
    return { error: 'Không thể mời lại. Vui lòng thử lại.', message: null };
  }
}

export async function cancelOrganizationInvitationAction(
  _prev: OrganizationFormState = DEFAULT_FORM_STATE,
  formData: FormData,
): Promise<OrganizationFormState> {
  const headers = getAuthHeaders();
  if (!headers) {
    return { error: 'Vui lòng đăng nhập lại.', message: null };
  }

  const invitationId = Number(formData.get('invitationId') ?? 0);
  if (!invitationId) {
    return { error: 'Thiếu invitationId hợp lệ.', message: null };
  }

  try {
    const response = await nestFetch(`${API_BASE_URL}/auth/organization/invitations/${invitationId}`, {
      method: 'DELETE',
      headers,
      cache: 'no-store',
    });
    await handleExpiredSession(response);
    const payload = (await response.json().catch(() => null)) as { message?: string } | null;
    if (!response.ok) {
      return { error: payload?.message || 'Không thể huỷ lời mời.', message: null };
    }
    revalidatePath('/dashboard/organization-management');
    return { error: null, message: payload?.message || 'Đã huỷ lời mời.' };
  } catch {
    return { error: 'Không thể huỷ lời mời. Vui lòng thử lại.', message: null };
  }
}

async function handleInvitationToken(
  endpoint: 'accept' | 'reject',
  token: string,
): Promise<{ ok: boolean; message: string }> {
  const normalized = token.trim();
  if (!normalized) {
    return { ok: false, message: 'Thiếu token lời mời.' };
  }

  try {
    const response = await nestFetch(`${API_BASE_URL}/auth/organization/invitation/${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: normalized }),
      cache: 'no-store',
    });
    const payload = (await response.json().catch(() => null)) as { message?: string } | null;
    if (!response.ok) {
      return { ok: false, message: payload?.message || 'Không xử lý được lời mời.' };
    }
    return {
      ok: true,
      message:
        payload?.message ||
        (endpoint === 'accept'
          ? 'Bạn đã đồng ý tham gia tổ chức.'
          : 'Bạn đã từ chối lời mời tham gia tổ chức.'),
    };
  } catch {
    return { ok: false, message: 'Không thể kết nối máy chủ. Vui lòng thử lại.' };
  }
}

export async function acceptOrganizationInvitationByToken(token: string) {
  return handleInvitationToken('accept', token);
}

export async function rejectOrganizationInvitationByToken(token: string) {
  return handleInvitationToken('reject', token);
}
