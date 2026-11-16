import { cookies } from 'next/headers';

const TOKEN_COOKIE = 'access_token';

export function getAccessToken() {
  return cookies().get(TOKEN_COOKIE)?.value;
}

/** Cookie + phiên đăng nhập mặc định: 36 giờ */
const DEFAULT_TOKEN_MAX_AGE = 60 * 60 * 36;

/**
 * @param maxAgeSeconds - Thời sống cookie (giây). `undefined` = mặc định 36 giờ. `null` = session (đóng trình duyệt xóa).
 */
export function setAccessToken(token: string, maxAgeSeconds?: number | null) {
  const resolved =
    maxAgeSeconds === undefined
      ? DEFAULT_TOKEN_MAX_AGE
      : maxAgeSeconds === null
        ? null
        : maxAgeSeconds;

  cookies().set(TOKEN_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    ...(resolved === null ? {} : { maxAge: resolved }),
  });
}

export function clearAccessToken() {
  cookies().set(TOKEN_COOKIE, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    expires: new Date(0),
  });
}
