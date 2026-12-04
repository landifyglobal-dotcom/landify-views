import { nestFetch } from '@/lib/server/nest-fetch';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

const UPSTREAM_URL =
  process.env.READ_LAND_INFO_BY_LOCATION_URL ??
  `${getNestApiBaseUrl()}/controller-gis/read-land-info-by-location`;

export async function POST(request: Request) {
  const token = cookies().get('access_token')?.value;
  if (!token) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as
    | { lat?: unknown; lng?: unknown; idtobando?: unknown }
    | null;
  const lat = Number(body?.lat);
  const lng = Number(body?.lng);
  const idtobando = String(body?.idtobando ?? '').trim();
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !idtobando) {
    return NextResponse.json({ message: 'Missing/invalid lat,lng,idtobando' }, { status: 400 });
  }

  try {
    const response = await nestFetch(UPSTREAM_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        lat,
        lng,
        idtobando,
      }),
      cache: 'no-store',
    });

    const text = await response.text();
    let parsed: unknown = null;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = { message: text };
    }
    return NextResponse.json(parsed, { status: response.status });
  } catch (err) {
    return NextResponse.json(
      { message: err instanceof Error ? err.message : 'Read-land-info proxy error' },
      { status: 500 },
    );
  }
}
