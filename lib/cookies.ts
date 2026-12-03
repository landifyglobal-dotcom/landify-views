import { cookies } from 'next/headers';

const TOKEN_COOKIE = 'access_token';

/**
 * Cờ "vừa đăng nhập" — bật ở mọi lần đăng nhập (setAccessToken), popup khuyến mãi đọc 1 lần rồi xoá.
 * Không httpOnly để trình duyệt biết có cần hỏi server hay không (giá trị chỉ là "1", không nhạy cảm).
 */
export const LOGIN_PROMO_COOKIE = 'login_promo';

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
  // Mỗi phiên đăng nhập mới → hiện lại popup khuyến mãi (nếu có) một lần
  cookies().set(LOGIN_PROMO_COOKIE, '1', {
    httpOnly: false,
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
  clearLoginPromoFlag();
}

/** Xoá cờ "vừa đăng nhập" sau khi popup khuyến mãi đã xử lý */
export function clearLoginPromoFlag() {
  cookies().set(LOGIN_PROMO_COOKIE, '', {
    httpOnly: false,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    expires: new Date(0),
  });
}
