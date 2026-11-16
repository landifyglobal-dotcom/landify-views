/** Chỉ dùng ở server (server action / route handler) — chứa secret key. */
import { headers } from 'next/headers';

const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

/** Lỗi Turnstile từ NestJS (403 code TURNSTILE_FAILED) */
export function isTurnstileRejection(status: number, payload: unknown) {
  return status === 403 && (payload as { code?: unknown } | null)?.code === 'TURNSTILE_FAILED';
}

let warnedMissingSecret = false;

export type TurnstileVerifyResult = { ok: true; skipped?: boolean } | { ok: false; error: string };

/**
 * Xác minh token Turnstile với Cloudflare (siteverify).
 * - Token chỉ dùng được 1 lần, hết hạn sau 5 phút.
 * - Kiểm tra `action` khớp widget để token của form khác không dùng lại được.
 * - Chưa cấu hình TURNSTILE_SECRET_KEY → bỏ qua (ghi cảnh báo) để môi trường dev không bị chặn.
 */
export async function verifyTurnstileToken(
  token: string | null | undefined,
  expectedAction?: string,
): Promise<TurnstileVerifyResult> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret) {
    if (!warnedMissingSecret) {
      warnedMissingSecret = true;
      console.warn('[turnstile] Chưa đặt TURNSTILE_SECRET_KEY — đang BỎ QUA xác minh chống bot.');
    }
    return { ok: true, skipped: true };
  }

  const value = String(token || '').trim();
  if (!value) return { ok: false, error: 'Vui lòng xác minh bạn không phải robot trước khi gửi tin.' };
  if (value.length > 2048) return { ok: false, error: 'Mã xác minh không hợp lệ — vui lòng thử lại.' };

  const h = headers();
  const remoteIp =
    h.get('cf-connecting-ip') || h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || '';

  const body = new URLSearchParams({ secret, response: value });
  if (remoteIp) body.set('remoteip', remoteIp);

  try {
    const res = await fetch(VERIFY_URL, {
      method: 'POST',
      body,
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    const data = (await res.json()) as {
      success?: boolean;
      action?: string;
      'error-codes'?: string[];
    };
    if (!data.success) {
      const codes = data['error-codes'] ?? [];
      if (codes.includes('timeout-or-duplicate')) {
        return { ok: false, error: 'Mã xác minh đã hết hạn hoặc đã dùng — vui lòng xác minh lại.' };
      }
      return { ok: false, error: 'Xác minh chống bot không thành công — vui lòng thử lại.' };
    }
    if (expectedAction && data.action && data.action !== expectedAction) {
      return { ok: false, error: 'Mã xác minh không dành cho thao tác này — vui lòng xác minh lại.' };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Không kết nối được dịch vụ xác minh — vui lòng thử lại sau giây lát.' };
  }
}

/**
 * Header gửi kèm request tới NestJS để TurnstileGuard kiểm tra:
 * - `x-turnstile-token`: token từ widget (dùng 1 lần, hết hạn 5 phút)
 * - `cf-connecting-ip`: IP thật của người dùng (server action chạy trên máy chủ Next)
 */
export function turnstileForwardHeaders(token: string | null | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  const value = String(token ?? '').trim();
  if (value) out['x-turnstile-token'] = value;
  const h = headers();
  const ip = h.get('cf-connecting-ip') || h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || '';
  if (ip) out['cf-connecting-ip'] = ip;
  return out;
}

export const TURNSTILE_MISSING_MESSAGE = 'Vui lòng xác minh bạn không phải robot (ô Cloudflare) rồi thử lại.';
