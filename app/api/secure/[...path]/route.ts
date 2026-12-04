import { getAccessToken } from '@/lib/cookies';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import { NextResponse, type NextRequest } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * Cầu nối "trong suốt" cho kênh API bảo mật: /api/secure/<path> → Nest /api-landify/<path>.
 *
 * - Chuyển tiếp NGUYÊN byte body + header ký (x-session-id, x-ts, x-nonce, x-sig) + User-Agent
 *   → chữ ký HMAC của trình duyệt vẫn khớp ở Nest; server Next không có khoá nên không đọc được dữ liệu.
 * - Gắn JWT từ cookie httpOnly (trình duyệt không cầm token) và IP thật cho giới hạn tốc độ.
 * - Chỉ trả về response 2xx ĐÃ MÃ HOÁ (header x-secure-payload) hoặc kết quả bắt tay:
 *   không dùng route này để lấy dữ liệu thô của endpoint thường.
 */
const PREFIX = '/api/secure';
const HANDSHAKE_PATH = '/security/handshake';
// x-turnstile-token: endpoint mã hoá có thể kèm Turnstile (vd. xem SĐT liên hệ)
const FORWARD_HEADERS = ['content-type', 'user-agent', 'x-session-id', 'x-ts', 'x-nonce', 'x-sig', 'x-turnstile-token'];
const MAX_BODY_BYTES = 1_000_000;
const UPSTREAM_TIMEOUT_MS = 30_000;

function clientIp(req: NextRequest) {
  return (
    req.headers.get('cf-connecting-ip')?.trim() ||
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip')?.trim() ||
    ''
  );
}

function fail(status: number, code: string, message: string) {
  return NextResponse.json({ code, message }, { status, headers: { 'Cache-Control': 'no-store' } });
}

async function proxy(req: NextRequest) {
  const site = req.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin') return fail(403, 'SECURE_CROSS_SITE', 'Chỉ nhận yêu cầu cùng site.');

  // Dùng pathname thô (đã percent-encode) — đúng chuỗi trình duyệt đã ký, không dùng params đã decode
  const url = new URL(req.url);
  const path = url.pathname.slice(PREFIX.length) || '/';
  const isHandshake = req.method === 'POST' && path === HANDSHAKE_PATH;
  if (!isHandshake && !req.headers.get('x-session-id')) {
    return fail(401, 'SECURE_SESSION_REQUIRED', 'Thiếu thông tin phiên bảo mật.');
  }

  const headers = new Headers();
  for (const name of FORWARD_HEADERS) {
    const v = req.headers.get(name);
    if (v) headers.set(name, v);
  }
  const token = getAccessToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const ip = clientIp(req);
  if (ip) headers.set('cf-connecting-ip', ip);

  let body: ArrayBuffer | undefined;
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    body = await req.arrayBuffer();
    if (body.byteLength > MAX_BODY_BYTES) return fail(413, 'SECURE_BODY_TOO_LARGE', 'Dữ liệu gửi lên quá lớn.');
    if (body.byteLength === 0) body = undefined;
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${getNestApiBaseUrl()}${path}${url.search}`, {
      method: req.method,
      headers,
      body,
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
  } catch {
    return fail(502, 'SECURE_UPSTREAM_UNAVAILABLE', 'Không kết nối được máy chủ.');
  }

  const encrypted = upstream.headers.get('x-secure-payload') === '1';
  if (upstream.ok && !isHandshake && !encrypted) {
    return fail(502, 'SECURE_ENDPOINT_REQUIRED', 'Endpoint này không thuộc kênh bảo mật.');
  }

  return new NextResponse(await upstream.arrayBuffer(), {
    status: upstream.status,
    headers: {
      'Content-Type': upstream.headers.get('content-type') ?? 'application/json',
      'Cache-Control': 'no-store',
    },
  });
}

export { proxy as GET, proxy as POST, proxy as PUT, proxy as PATCH, proxy as DELETE };
