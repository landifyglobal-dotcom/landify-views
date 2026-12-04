import { nestFetch } from '@/lib/server/nest-fetch';
import { NextResponse } from 'next/server';

const PRIMARY_UPSTREAM_URL =
  process.env.READ_LAND_INFO_BY_LOCATION_PRIMARY_URL ??
  'http://localhost:3000/api-landify/controller-gis/read-land-info-by-location';

async function parseUpstreamResponse(response: Response): Promise<unknown> {
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    return { message: text };
  }
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as
    | {
        idtobando?: unknown;
        lat?: unknown;
        lng?: unknown;
        detailId?: unknown;
        detaild?: unknown;
      }
    | null;

  const idtobando = String(body?.idtobando ?? '').trim();
  const lat = Number(body?.lat);
  const lng = Number(body?.lng);
  const detailId = String(body?.detailId ?? body?.detaild ?? '').trim();
  const hasLatLng = Number.isFinite(lat) && Number.isFinite(lng);
  if (!idtobando) {
    return NextResponse.json({ message: 'Missing idtobando' }, { status: 400 });
  }
  if (!hasLatLng && !detailId) {
    return NextResponse.json({ message: 'Missing lat/lng or detailId' }, { status: 400 });
  }
  const incomingCookie = request.headers.get('cookie');
  const incomingAuthorization = request.headers.get('authorization');
  const forwardHeaders: HeadersInit = {
    'Content-Type': 'application/json',
    ...(incomingCookie ? { Cookie: incomingCookie } : {}),
    ...(incomingAuthorization ? { Authorization: incomingAuthorization } : {}),
  };

  let primaryStatus = 500;
  let primaryPayload: unknown = { message: 'Primary upstream not available' };
  try {
    const primaryResponse = await nestFetch(PRIMARY_UPSTREAM_URL, {
      method: 'POST',
      headers: forwardHeaders,
      body: JSON.stringify({
        idtobando,
        lat: hasLatLng ? lat : undefined,
        lng: hasLatLng ? lng : undefined,
        detailId: detailId || undefined,
        detaild: detailId || undefined,
      }),
      cache: 'no-store',
    });
    primaryStatus = primaryResponse.status;
    primaryPayload = await parseUpstreamResponse(primaryResponse);
    if (primaryResponse.ok) {
      return NextResponse.json(primaryPayload, { status: primaryResponse.status });
    }
  } catch (err) {
    primaryPayload = { message: err instanceof Error ? err.message : 'Primary upstream error' };
    primaryStatus = 500;
  }

  if (hasLatLng) {
    try {
      const fallbackUrl = new URL('/api/controller-gis/read-land-info-by-location', request.url);
      const fallbackResponse = await nestFetch(fallbackUrl.toString(), {
        method: 'POST',
        headers: forwardHeaders,
        body: JSON.stringify({
          idtobando,
          lat,
          lng,
        }),
        cache: 'no-store',
      });
      const fallbackPayload = await parseUpstreamResponse(fallbackResponse);
      if (fallbackResponse.ok) {
        return NextResponse.json(fallbackPayload, { status: fallbackResponse.status });
      }
      // Ưu tiên lỗi từ fallback vì đây là endpoint cuối cùng có thể xử lý trong nội bộ app.
      return NextResponse.json(fallbackPayload, { status: fallbackResponse.status });
    } catch (err) {
      return NextResponse.json(
        { message: err instanceof Error ? err.message : 'Fallback upstream error' },
        { status: 500 },
      );
    }
  }

  return NextResponse.json(primaryPayload, { status: primaryStatus });
}
