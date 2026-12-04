import { nestFetch } from '@/lib/server/nest-fetch';
import { getAccessToken } from '@/lib/cookies';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import { NextResponse, type NextRequest } from 'next/server';

export const dynamic = 'force-dynamic';

/** IP thật của khách để backend giới hạn tốc độ (Cloudflare → cf-connecting-ip; proxy → x-forwarded-for) */
function clientIp(req: NextRequest) {
  return (
    req.headers.get('cf-connecting-ip')?.trim() ||
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip')?.trim() ||
    ''
  );
}

/**
 * Ghi nhận khách truy cập (không đăng nhập) — gọi từ VisitorBeacon 1 lần / thiết bị / ngày.
 * Đã đăng nhập → bỏ qua ngay (không tính là khách). Chỉ nhận request cùng site.
 */
export async function POST(req: NextRequest) {
  // Chặn gọi từ site khác (trình duyệt hiện đại luôn gửi Sec-Fetch-Site)
  const site = req.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin') {
    return NextResponse.json({ counted: false, reason: 'cross_site' }, { status: 403 });
  }
  if (getAccessToken()) return NextResponse.json({ counted: false, reason: 'logged_in' });

  let deviceId = '';
  try {
    const body = (await req.json()) as { deviceId?: unknown };
    deviceId = typeof body?.deviceId === 'string' ? body.deviceId.slice(0, 64) : '';
  } catch {
    // body sai → backend trả lỗi hợp lệ hoá
  }
  if (!deviceId) return NextResponse.json({ counted: false, reason: 'invalid_device' }, { status: 400 });

  const ip = clientIp(req);
  try {
    const res = await nestFetch(`${getNestApiBaseUrl()}/analytics/visit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': req.headers.get('user-agent') || '',
        ...(ip ? { 'cf-connecting-ip': ip } : {}),
      },
      body: JSON.stringify({ deviceId }),
      cache: 'no-store',
      signal: AbortSignal.timeout(5_000),
    });
    const data: unknown = await res.json().catch(() => null);
    return NextResponse.json(data ?? { counted: false }, { status: res.ok ? 200 : res.status });
  } catch {
    return NextResponse.json({ counted: false, reason: 'unavailable' }, { status: 503 });
  }
}
