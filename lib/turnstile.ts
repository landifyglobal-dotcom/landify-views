/**
 * Cloudflare Turnstile — chống bot khi đăng tin.
 * Site key là khoá công khai (được phép nằm trong mã client).
 * Secret key CHỈ đặt ở server: TURNSTILE_SECRET_KEY (xem lib/turnstile.server.ts).
 */
export const TURNSTILE_SITE_KEY =
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || '0x4AAAAAAF8PJ3nZHTlZLRoq';

/** Action gắn với widget form đăng tin — server kiểm tra khớp action */
export const TURNSTILE_ACTION_POST_LISTING = 'dang-tin';

/** Action các flow khác — phải khớp @TurnstileAction(...) phía NestJS */
export const TURNSTILE_ACTION_REGISTER = 'dang-ky';
export const TURNSTILE_ACTION_LOGIN = 'dang-nhap';
export const TURNSTILE_ACTION_FORGOT_PASSWORD = 'quen-mat-khau';
export const TURNSTILE_ACTION_RESEND_VERIFICATION = 'gui-lai-xac-minh';
export const TURNSTILE_ACTION_CONTACT_SELLER = 'lien-he-nguoi-ban';
export const TURNSTILE_ACTION_BOOK_VIEWING = 'dat-lich-xem-phong';

/** Action của widget trợ lý viết nội dung AI — NestJS kiểm tra khớp (@TurnstileAction) */
export const TURNSTILE_ACTION_AI_CONTENT = 'tao-noi-dung-ai';

/** Header gửi token Turnstile khi gọi API JSON của NestJS */
export const TURNSTILE_HEADER = 'x-turnstile-token';

/** Tên trường token trong FormData */
export const TURNSTILE_FIELD = 'cf-turnstile-response';
