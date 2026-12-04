'use server';

import { nestFetch } from '@/lib/server/nest-fetch';
import { clearAccessToken, setAccessToken } from '@/lib/cookies';
import { TURNSTILE_FIELD } from '@/lib/turnstile';
import { TURNSTILE_MISSING_MESSAGE, turnstileForwardHeaders } from '@/lib/turnstile.server';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import { sanitizeNextPath } from '@/lib/post-listing';
import { redirect } from 'next/navigation';

const API_BASE_URL = getNestApiBaseUrl();
const DEFAULT_AUTH_ERROR = 'Unable to process request. Please try again.';
const ADMIN_ROLES = new Set(['ADMIN', 'MANAGER']);

export interface AuthActionState {
  error: string | null;
}

export interface VerifyEmailActionState {
  error: string | null;
  message: string | null;
}

const INITIAL_AUTH_ACTION_STATE: AuthActionState = { error: null };

function normalizeEmail(raw: FormDataEntryValue | null): string {
  return String(raw ?? '')
    .trim()
    .replace(/\\+/g, '')
    .toLowerCase();
}

function resolveFormData(
  stateOrFormData: AuthActionState | FormData,
  maybeFormData?: FormData
) {
  if (stateOrFormData instanceof FormData) {
    return stateOrFormData;
  }
  return maybeFormData;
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
    // Ignore JSON parse errors and fall through to default message.
  }

  try {
    const text = await response.text();
    if (text) {
      return text;
    }
  } catch {
    // Ignore text parse errors.
  }

  return DEFAULT_AUTH_ERROR;
}

function normalizeRole(role: unknown): string {
  return typeof role === 'string' ? role.trim().toUpperCase() : '';
}

function resolveHomePathByRole(role: unknown): '/admin' | '/dashboard' {
  return ADMIN_ROLES.has(normalizeRole(role)) ? '/admin' : '/dashboard';
}

export async function loginAction(
  stateOrFormData: AuthActionState | FormData = INITIAL_AUTH_ACTION_STATE,
  maybeFormData?: FormData
): Promise<AuthActionState> {
  const formData = resolveFormData(stateOrFormData, maybeFormData);
  if (!formData) {
    return { error: 'Invalid form submission' };
  }

  const email = normalizeEmail(formData.get('email'));
  const password = String(formData.get('password') ?? '');

  if (!email || !password) {
    return { error: 'Missing credentials' };
  }

  // Cloudflare Turnstile (NestJS: @TurnstileAction('dang-nhap'))
  const turnstileToken = String(formData.get(TURNSTILE_FIELD) ?? '').trim();
  if (!turnstileToken) return { error: TURNSTILE_MISSING_MESSAGE };

  let roleForRedirect: unknown = null;

  try {
    const response = await nestFetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...turnstileForwardHeaders(turnstileToken) },
      body: JSON.stringify({ email, password }),
      cache: 'no-store',
    });

    if (!response.ok) {
      const message = await parseErrorMessage(response);
      return { error: message };
    }

    const payload = await response.json();
    const accessToken = payload?.accessToken;

    if (!accessToken || typeof accessToken !== 'string') {
      return { error: 'Missing access token from auth service' };
    }

    setAccessToken(accessToken, 60 * 60 * 36);

    // Ưu tiên role từ login payload; fallback gọi profile-me khi payload không có.
    roleForRedirect = payload?.profile?.role;
    if (!roleForRedirect) {
      try {
        const profileResponse = await nestFetch(`${API_BASE_URL}/auth/profile-me`, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          cache: 'no-store',
        });
        if (profileResponse.ok) {
          const profile = await profileResponse.json();
          roleForRedirect = profile?.role;
        }
      } catch {
        // Bỏ qua, fallback về dashboard.
      }
    }

    const deviceId = String(formData.get('deviceId') ?? '').trim();
    if (deviceId) {
      const deviceToken = String(formData.get('deviceToken') ?? '').trim();
      const tokenType = String(formData.get('tokenType') ?? 'web').trim() || 'web';
      const deviceName = String(formData.get('deviceName') ?? '').trim();
      const platform = String(formData.get('platform') ?? '').trim();
      const ua = String(formData.get('userAgent') ?? '').trim();

      try {
        await nestFetch(`${API_BASE_URL}/auth/register-device`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            deviceId,
            deviceToken: deviceToken || undefined,
            tokenType,
            deviceType: 'web',
            deviceName: deviceName || undefined,
            os: platform || undefined,
            userAgent: ua || undefined,
          }),
          cache: 'no-store',
        });
      } catch {
        // Không chặn đăng nhập nếu lưu thiết bị lỗi.
      }
    }
  } catch {
    return { error: DEFAULT_AUTH_ERROR };
  }

  const nextPath = sanitizeNextPath(String(formData.get('next') ?? ''));
  const openNew = String(formData.get('openNew') ?? '') === '1';
  const home = resolveHomePathByRole(roleForRedirect);

  if (openNew && nextPath) {
    const continueUrl = new URLSearchParams({
      to: nextPath,
      openNew: '1',
      fallback: home,
    });
    redirect(`/auth/continue?${continueUrl.toString()}`);
  }

  if (nextPath) {
    redirect(nextPath);
  }

  redirect(home);
}

export async function registerAction(
  stateOrFormData: AuthActionState | FormData = INITIAL_AUTH_ACTION_STATE,
  maybeFormData?: FormData
): Promise<AuthActionState> {
  const formData = resolveFormData(stateOrFormData, maybeFormData);
  if (!formData) {
    return { error: 'Invalid form submission' };
  }

  const email = normalizeEmail(formData.get('email'));
  const password = String(formData.get('password') ?? '');
  const confirmPassword = String(formData.get('confirmPassword') ?? '');
  const fullname = String(formData.get('fullname') ?? '').trim();
  const phone = String(formData.get('phone') ?? '').trim();
  const deviceId = String(formData.get('deviceId') ?? '').trim();

  if (!email) {
    return { error: 'Email is required' };
  }
  if (!password) {
    return { error: 'Password is required' };
  }
  if (password !== confirmPassword) {
    return { error: 'Password confirmation does not match' };
  }

  const body = JSON.stringify({
    email,
    password,
    ...(fullname ? { fullname } : {}),
    ...(phone ? { phone } : {}),
    ...(deviceId ? { deviceId } : {}),
  });

  // Cloudflare Turnstile (NestJS: @TurnstileAction('dang-ky'))
  const turnstileToken = String(formData.get(TURNSTILE_FIELD) ?? '').trim();
  if (!turnstileToken) return { error: TURNSTILE_MISSING_MESSAGE };

  try {
    const response = await nestFetch(`${API_BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...turnstileForwardHeaders(turnstileToken) },
      body,
      cache: 'no-store',
    });

    if (!response.ok) {
      const message = await parseErrorMessage(response);
      return { error: message };
    }
  } catch {
    return { error: DEFAULT_AUTH_ERROR };
  }

  redirect(`/verify-email?email=${encodeURIComponent(email)}`);
}

export async function resendVerificationEmailAction(
  _prevState: VerifyEmailActionState,
  formData: FormData
): Promise<VerifyEmailActionState> {
  const email = normalizeEmail(formData.get('email'));

  if (!email) {
    return { error: 'Email là bắt buộc', message: null };
  }

  // Cloudflare Turnstile (NestJS: @TurnstileAction('gui-lai-xac-minh')) — chống spam email
  const turnstileToken = String(formData.get(TURNSTILE_FIELD) ?? '').trim();
  if (!turnstileToken) return { error: TURNSTILE_MISSING_MESSAGE, message: null };

  try {
    const response = await nestFetch(`${API_BASE_URL}/auth/resend-verification-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...turnstileForwardHeaders(turnstileToken) },
      body: JSON.stringify({ email }),
      cache: 'no-store',
    });

    if (!response.ok) {
      const message = await parseErrorMessage(response);
      return { error: message, message: null };
    }

    return { error: null, message: 'Đã gửi lại email xác thực. Vui lòng kiểm tra hộp thư.' };
  } catch {
    return { error: DEFAULT_AUTH_ERROR, message: null };
  }
}

export async function logoutAction() {
  clearAccessToken();
  redirect('/login');
}

/** Đăng xuất rồi quay lại trang đang xem (vd. /maps) — `next` phải là đường dẫn nội bộ. */
export async function logoutAndReturnAction(formData: FormData) {
  clearAccessToken();
  redirect(sanitizeNextPath(String(formData.get('next') ?? '')) ?? '/');
}

export interface ForgotPasswordState {
  error: string | null;
  message: string | null;
}

const INITIAL_FORGOT_STATE: ForgotPasswordState = { error: null, message: null };

export async function forgotPasswordAction(
  _prev: ForgotPasswordState,
  formData: FormData
): Promise<ForgotPasswordState> {
  const email = normalizeEmail(formData.get('email'));
  if (!email) {
    return { error: 'Vui lòng nhập email', message: null };
  }

  // Cloudflare Turnstile (NestJS: @TurnstileAction('quen-mat-khau'))
  const turnstileToken = String(formData.get(TURNSTILE_FIELD) ?? '').trim();
  if (!turnstileToken) return { error: TURNSTILE_MISSING_MESSAGE, message: null };

  try {
    const response = await nestFetch(`${API_BASE_URL}/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...turnstileForwardHeaders(turnstileToken) },
      body: JSON.stringify({ email }),
      cache: 'no-store',
    });

    if (!response.ok) {
      const message = await parseErrorMessage(response);
      return { error: message, message: null };
    }
  } catch {
    return { error: DEFAULT_AUTH_ERROR, message: null };
  }

  return {
    error: null,
    message:
      'Nếu email tồn tại trong hệ thống, bạn sẽ nhận được link đặt lại mật khẩu (hiệu lực 1 giờ, chỉ dùng một lần).',
  };
}

export interface ResetPasswordState {
  error: string | null;
}

const INITIAL_RESET_STATE: ResetPasswordState = { error: null };

export async function resetPasswordAction(
  _prev: ResetPasswordState,
  formData: FormData
): Promise<ResetPasswordState> {
  const token = String(formData.get('token') ?? '').trim();
  const newPassword = String(formData.get('newPassword') ?? '');
  const confirmPassword = String(formData.get('confirmPassword') ?? '');

  if (!token) {
    return { error: 'Thiếu mã xác thực. Vui lòng dùng link trong email.' };
  }
  if (!newPassword || !confirmPassword) {
    return { error: 'Vui lòng nhập đủ mật khẩu mới và xác nhận.' };
  }
  if (newPassword !== confirmPassword) {
    return { error: 'Mật khẩu xác nhận không khớp.' };
  }

  try {
    const response = await nestFetch(`${API_BASE_URL}/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, newPassword }),
      cache: 'no-store',
    });

    if (!response.ok) {
      const message = await parseErrorMessage(response);
      return { error: message };
    }
  } catch {
    return { error: DEFAULT_AUTH_ERROR };
  }

  redirect('/login?reset=1');
}
