/**
 * Xem số liên hệ đầy đủ của tin — gọi qua kênh mã hoá (lớp 2):
 * trình duyệt ký phiên ECDH → /api/secure → Nest POST /listings/:id/contact (@SecureEndpoint
 * + JwtGuard + Turnstile) → response AES-GCM, chỉ giải mã trong RAM trình duyệt.
 * Server Next chỉ chuyển tiếp (gắn JWT từ cookie httpOnly), không đọc được số điện thoại.
 */
import { secureFetch, SecureFetchError } from '@/lib/security/secure-fetch';

export type RevealContactResult =
  | { ok: true; phone: string | null; zalo: string | null; name: string | null }
  | { ok: false; error: string; needLogin?: boolean; turnstile?: boolean };

const TURNSTILE_MISSING_MESSAGE = 'Vui lòng xác minh bạn không phải robot (ô Cloudflare) rồi thử lại.';

const str = (v: unknown) => (v == null || String(v).trim() === '' ? null : String(v).trim());

export async function revealListingContact(listingId: string, turnstileToken: string | null): Promise<RevealContactResult> {
  const id = String(listingId || '').split('~')[0].trim(); // bỏ hậu tố khu "id~A"
  if (!/^[A-Za-z0-9-]{1,40}$/.test(id)) return { ok: false, error: 'Tin đăng không hợp lệ.' };
  if (!turnstileToken?.trim()) return { ok: false, error: TURNSTILE_MISSING_MESSAGE, turnstile: true };

  try {
    const data = await secureFetch<{ contactPhone?: unknown; contactZalo?: unknown; contactName?: unknown }>(
      `/listings/${encodeURIComponent(id)}/contact`,
      { method: 'POST', body: {}, headers: { 'x-turnstile-token': turnstileToken.trim() } },
    );
    return { ok: true, phone: str(data?.contactPhone), zalo: str(data?.contactZalo), name: str(data?.contactName) };
  } catch (err) {
    if (!(err instanceof SecureFetchError)) return { ok: false, error: 'Không kết nối được máy chủ.' };
    if (err.status === 401 && !err.code?.startsWith('SECURE_')) {
      return { ok: false, error: 'Vui lòng đăng nhập để xem số liên hệ.', needLogin: true };
    }
    if (err.status === 403 && err.code === 'TURNSTILE_FAILED') {
      return { ok: false, error: 'Xác minh chống robot chưa thành công — vui lòng xác minh lại.', turnstile: true };
    }
    if (err.status === 404) return { ok: false, error: 'Tin đăng không còn hiển thị.' };
    if (err.status === 429) return { ok: false, error: 'Bạn thao tác quá nhanh — vui lòng thử lại sau ít phút.' };
    return { ok: false, error: `Không lấy được số liên hệ (lỗi ${err.status}).` };
  }
}
