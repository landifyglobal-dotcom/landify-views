'use server';

import { getAccessToken } from '@/lib/cookies';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import { TURNSTILE_MISSING_MESSAGE, isTurnstileRejection, turnstileForwardHeaders } from '@/lib/turnstile.server';

export type RevealContactResult =
  | { ok: true; phone: string | null; zalo: string | null; name: string | null }
  | { ok: false; error: string; needLogin?: boolean; turnstile?: boolean };

/**
 * Lấy số liên hệ đầy đủ của tin (API công khai đã che số).
 * NestJS: POST /listings/:id/contact — JwtGuard + TurnstileGuard ('lien-he-nguoi-ban').
 */
export async function revealListingContactAction(
  listingId: string,
  turnstileToken: string | null,
): Promise<RevealContactResult> {
  const id = String(listingId || '').split('~')[0].trim(); // bỏ hậu tố khu "id~A"
  if (!/^[A-Za-z0-9-]{1,40}$/.test(id)) return { ok: false, error: 'Tin đăng không hợp lệ.' };

  const accessToken = getAccessToken();
  if (!accessToken) return { ok: false, error: 'Vui lòng đăng nhập để xem số liên hệ.', needLogin: true };
  if (!turnstileToken?.trim()) return { ok: false, error: TURNSTILE_MISSING_MESSAGE, turnstile: true };

  try {
    const res = await fetch(`${getNestApiBaseUrl()}/listings/${encodeURIComponent(id)}/contact`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        ...turnstileForwardHeaders(turnstileToken),
      },
      body: '{}',
      cache: 'no-store',
    });
    let payload: unknown = null;
    try {
      payload = await res.json();
    } catch {
      payload = null;
    }
    if (!res.ok) {
      if (res.status === 401) return { ok: false, error: 'Phiên đăng nhập đã hết hạn — vui lòng đăng nhập lại.', needLogin: true };
      if (isTurnstileRejection(res.status, payload)) {
        return { ok: false, error: 'Xác minh chống robot chưa thành công — vui lòng xác minh lại.', turnstile: true };
      }
      if (res.status === 404) return { ok: false, error: 'Tin đăng không còn hiển thị.' };
      if (res.status === 429) return { ok: false, error: 'Bạn thao tác quá nhanh — vui lòng thử lại sau ít phút.' };
      return { ok: false, error: `Không lấy được số liên hệ (lỗi ${res.status}).` };
    }
    const data = (payload || {}) as { contactPhone?: unknown; contactZalo?: unknown; contactName?: unknown };
    const str = (v: unknown) => (v == null || String(v).trim() === '' ? null : String(v).trim());
    return { ok: true, phone: str(data.contactPhone), zalo: str(data.contactZalo), name: str(data.contactName) };
  } catch {
    return { ok: false, error: 'Không kết nối được máy chủ.' };
  }
}
