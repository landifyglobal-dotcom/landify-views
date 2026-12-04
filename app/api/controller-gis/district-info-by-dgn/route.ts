import { nestFetch } from '@/lib/server/nest-fetch';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

const UPSTREAM_URL =
  process.env.DISTRICT_INFO_BY_DGN_URL ??
  `${getNestApiBaseUrl()}/controller-gis/district-info-by-dgn`;

export async function GET(request: Request) {
  const token = cookies().get('access_token')?.value;
  if (!token) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }

  const incoming = new URL(request.url);
  const provinceId = incoming.searchParams.get('provinceId')?.trim() ?? '';
  if (!provinceId) {
    return NextResponse.json({ message: 'Missing provinceId' }, { status: 400 });
  }

  const upstream = new URL(UPSTREAM_URL);
  upstream.searchParams.set('provinceId', provinceId);

  try {
    const response = await nestFetch(upstream.toString(), {
      headers: {
        Authorization: `Bearer ${token}`,
      },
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
      { message: err instanceof Error ? err.message : 'District-info proxy error' },
      { status: 500 },
    );
  }
}
