'use server';

import { clearAccessToken, getAccessToken } from '@/lib/cookies';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

const API_BASE_URL = getNestApiBaseUrl();
const DEFAULT_PROFILE_ERROR = 'Unable to update profile. Please try again.';

export interface ProfileFormState {
  error: string | null;
  message: string | null;
}

export interface ChangePasswordFormState {
  error: string | null;
  message: string | null;
}

export type OrganizationMembershipRow = {
  organizationAccountId: number;
  organizationName: string;
  organizationEmail: string;
  memberRole: string;
  joinedAt: string | null;
};

export type OrganizationUsageSnapshot = {
  organizationAccountId: number;
  organizationName: string;
  organizationEmail: string;
  landBalance: number;
  activeSubscription: {
    subscriptionId: number;
    packetId: number | null;
    packetName: string | null;
    startedAt: string | null;
    expiredAt: string | null;
    totalQuota: number;
    usedQuota: number;
    remainingQuota: number;
  } | null;
  packageLimits: {
    maxFiles: number | null;
    maxDays: number | null;
    maxMembers: number | null;
    targetType: string | null;
  } | null;
  currentMemberCount: number;
};

export interface MyProfile {
  id: number;
  email: string;
  fullname: string;
  phone: string;
  /** Mã định danh công khai 20 ký tự */
  publicCode?: string | null;
  avatarUrl?: string | null;
  provinceId?: string | null;
  isEmailVerified: boolean;
  authProvider: string;
  hasPassword?: boolean;
  role?: string;
  accountType?: string;
  isOrganizationAccount?: boolean;
  canManageOrganization?: boolean;
  /** Chỉ tài khoản cá nhân: các tổ chức đang tham gia. */
  organizationMemberships?: OrganizationMembershipRow[];
  /**
   * Tổ chức đang dùng để áp quota (chủ ORG = chính id; thành viên = tổ chức mới join nhất — trùng logic consumeQuota).
   */
  quotaSourceOrganizationId?: number | null;
  /** Giới hạn / gói / quota của `quotaSourceOrganizationId`. */
  organizationUsage?: OrganizationUsageSnapshot | null;
  /** Vai trò đăng tin: khach | chu_nha | moi_gioi | dang_thue */
  posterRole?: string | null;
  posterRoleLabel?: string | null;
  /** true = lần đăng đầu cần chọn Chủ nhà / Môi giới / Đang thuê */
  needsPosterRoleSelection?: boolean;
  posterRoleOptions?: Array<{ value: string; label: string }>;
}

export interface AccountTypeFormState {
  error: string | null;
  message: string | null;
}

export interface AccountTypeSwitchFees {
  switchToOrganizationFeeLand: number;
  switchToPersonalFeeLand: number;
}

function getAuthHeaders() {
  const accessToken = getAccessToken();
  if (!accessToken) {
    return null;
  }

  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${accessToken}`,
  };
}

async function parseErrorMessage(response: Response) {
  try {
    const payload = await response.json();
    if (typeof payload?.message === 'string') {
      return payload.message;
    }
    if (Array.isArray(payload?.message) && payload.message.length > 0) {
      return String(payload.message[0]);
    }
  } catch {
    // Ignore JSON parse errors.
  }

  return DEFAULT_PROFILE_ERROR;
}

async function parseSuccessMessage(response: Response, fallback: string) {
  try {
    const payload = await response.json();
    if (typeof payload?.message === 'string' && payload.message.trim()) {
      return payload.message;
    }
  } catch {
    // Ignore JSON parse errors.
  }
  return fallback;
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

export async function getMyProfile(): Promise<MyProfile | null> {
  const headers = getAuthHeaders();
  if (!headers) {
    return null;
  }

  try {
    const response = await fetch(`${API_BASE_URL}/auth/profile-me`, {
      method: 'GET',
      headers,
      cache: 'no-store',
    });

    await handleExpiredSession(response);
    if (!response.ok) {
      return null;
    }

    return (await response.json()) as MyProfile;
  } catch {
    return null;
  }
}

export async function getAccountTypeSwitchFees(): Promise<AccountTypeSwitchFees> {
  const headers = getAuthHeaders();
  if (!headers) {
    return { switchToOrganizationFeeLand: 2, switchToPersonalFeeLand: 5 };
  }

  try {
    const response = await fetch(`${API_BASE_URL}/auth/account-type-switch-fees`, {
      method: 'GET',
      headers,
      cache: 'no-store',
    });
    await handleExpiredSession(response);
    if (!response.ok) {
      return { switchToOrganizationFeeLand: 2, switchToPersonalFeeLand: 5 };
    }
    const data = (await response.json()) as Partial<AccountTypeSwitchFees>;
    return {
      switchToOrganizationFeeLand: Number(data.switchToOrganizationFeeLand ?? 2),
      switchToPersonalFeeLand: Number(data.switchToPersonalFeeLand ?? 5),
    };
  } catch {
    return { switchToOrganizationFeeLand: 2, switchToPersonalFeeLand: 5 };
  }
}

export async function updateProfileAction(
  _prevState: ProfileFormState,
  formData: FormData,
): Promise<ProfileFormState> {
  const headers = getAuthHeaders();
  if (!headers) {
    return { error: 'Please login again', message: null };
  }

  const fullname = String(formData.get('fullname') ?? '').trim();
  const phone = String(formData.get('phone') ?? '').trim();
  const email = String(formData.get('email') ?? '')
    .trim()
    .replace(/\+/g, '')
    .toLowerCase();
  const removeAvatar = String(formData.get('removeAvatar') ?? '') === '1';
  const avatarFile = formData.get('avatar');
  const keepAvatarUrl = String(formData.get('currentAvatarUrl') ?? '').trim();

  let avatarUrl: string | null | undefined = undefined;
  if (removeAvatar) {
    avatarUrl = null;
  } else if (avatarFile instanceof File && avatarFile.size > 0) {
    const profile = await getMyProfile();
    if (!profile?.id) {
      return { error: 'Please login again', message: null };
    }
    const { saveAvatarImageFile } = await import('@/lib/listing-media.server');
    const saved = await saveAvatarImageFile(avatarFile, profile.id);
    if (saved.error) {
      return { error: saved.error, message: null };
    }
    if (saved.url) avatarUrl = saved.url;
  } else if (keepAvatarUrl) {
    // Giữ nguyên — không gửi lại trừ khi client muốn sync
    avatarUrl = undefined;
  }

  try {
    const body: Record<string, unknown> = { email, fullname, phone };
    if (avatarUrl !== undefined) body.avatarUrl = avatarUrl;

    const response = await fetch(`${API_BASE_URL}/auth/profile-me`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify(body),
      cache: 'no-store',
    });

    await handleExpiredSession(response);
    if (!response.ok) {
      const message = await parseErrorMessage(response);
      return { error: message, message: null };
    }

    revalidatePath('/dashboard/settings');
    revalidatePath('/tin-dang-tro');
    return {
      error: null,
      message: await parseSuccessMessage(response, 'Profile updated successfully'),
    };
  } catch {
    return { error: DEFAULT_PROFILE_ERROR, message: null };
  }
}

export async function changePasswordAction(
  _prevState: ChangePasswordFormState,
  formData: FormData,
): Promise<ChangePasswordFormState> {
  const headers = getAuthHeaders();
  if (!headers) {
    return { error: 'Please login again', message: null };
  }

  const currentPassword = String(formData.get('currentPassword') ?? '');
  const newPassword = String(formData.get('newPassword') ?? '');
  const confirmPassword = String(formData.get('confirmPassword') ?? '');

  if (!currentPassword || !newPassword || !confirmPassword) {
    return { error: 'Vui lòng nhập đầy đủ thông tin mật khẩu.', message: null };
  }

  if (newPassword !== confirmPassword) {
    return { error: 'Mật khẩu xác nhận không khớp.', message: null };
  }

  if (newPassword.length < 8) {
    return { error: 'Mật khẩu mới phải có ít nhất 8 ký tự.', message: null };
  }

  try {
    const response = await fetch(`${API_BASE_URL}/auth/change-password`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ currentPassword, newPassword }),
      cache: 'no-store',
    });

    await handleExpiredSession(response);
    if (!response.ok) {
      const message = await parseErrorMessage(response);
      return { error: message, message: null };
    }

    revalidatePath('/dashboard/settings');
    return {
      error: null,
      message: await parseSuccessMessage(response, 'Cập nhật mật khẩu thành công.'),
    };
  } catch {
    return { error: 'Không thể cập nhật mật khẩu. Vui lòng thử lại.', message: null };
  }
}

export async function setInitialPasswordAction(
  _prevState: ChangePasswordFormState,
  formData: FormData,
): Promise<ChangePasswordFormState> {
  const headers = getAuthHeaders();
  if (!headers) {
    return { error: 'Please login again', message: null };
  }

  const newPassword = String(formData.get('newPassword') ?? '');
  const confirmPassword = String(formData.get('confirmPassword') ?? '');

  if (!newPassword || !confirmPassword) {
    return { error: 'Vui lòng nhập đầy đủ mật khẩu mới.', message: null };
  }

  if (newPassword !== confirmPassword) {
    return { error: 'Mật khẩu xác nhận không khớp.', message: null };
  }

  if (newPassword.length < 8) {
    return { error: 'Mật khẩu mới phải có ít nhất 8 ký tự.', message: null };
  }

  try {
    const response = await fetch(`${API_BASE_URL}/auth/set-password`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ newPassword }),
      cache: 'no-store',
    });

    await handleExpiredSession(response);
    if (!response.ok) {
      const message = await parseErrorMessage(response);
      return { error: message, message: null };
    }

    revalidatePath('/dashboard/settings');
    return {
      error: null,
      message: await parseSuccessMessage(response, 'Thiết lập mật khẩu thành công.'),
    };
  } catch {
    return { error: 'Không thể thiết lập mật khẩu. Vui lòng thử lại.', message: null };
  }
}

const INITIAL_ACCOUNT_TYPE_STATE: AccountTypeFormState = { error: null, message: null };

export async function switchAccountTypeAction(
  _prev: AccountTypeFormState = INITIAL_ACCOUNT_TYPE_STATE,
  formData: FormData,
): Promise<AccountTypeFormState> {
  const headers = getAuthHeaders();
  if (!headers) {
    return { error: 'Please login again', message: null };
  }

  const accountType = String(formData.get('accountType') ?? '').trim().toUpperCase();
  if (!accountType) {
    return { error: 'Vui lòng chọn loại tài khoản', message: null };
  }

  try {
    const response = await fetch(`${API_BASE_URL}/auth/account-type`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ accountType }),
      cache: 'no-store',
    });

    await handleExpiredSession(response);
    if (!response.ok) {
      const message = await parseErrorMessage(response);
      return { error: message, message: null };
    }

    revalidatePath('/dashboard/account-upgrade');
    revalidatePath('/dashboard/settings');
    return {
      error: null,
      message: await parseSuccessMessage(
        response,
        'Đã gửi yêu cầu chuyển đổi loại tài khoản thành công.',
      ),
    };
  } catch {
    return { error: 'Không thể chuyển đổi loại tài khoản. Vui lòng thử lại.', message: null };
  }
}
