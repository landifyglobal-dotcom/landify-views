import { nestFetch } from '@/lib/server/nest-fetch';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

type RouteParams = {
  params: { fileUploadId: string };
};

/** Proxy GET → Nest `GET .../controller-gis/upload-data/:id/download` (JWT + scope GIS, stream file). */
export async function GET(_request: Request, { params }: RouteParams) {
  const token = cookies().get('access_token')?.value;
  if (!token) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }

  const id = params.fileUploadId?.trim();
  if (!id || !/^\d+$/.test(id)) {
    return NextResponse.json({ message: 'Invalid fileUploadId' }, { status: 400 });
  }

  const url = `${getNestApiBaseUrl()}/controller-gis/upload-data/${encodeURIComponent(id)}/download`;

  try {
    const upstream = await nestFetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: 'no-store',
    });

    const headers = new Headers();
    const ct = upstream.headers.get('content-type');
    if (ct) headers.set('Content-Type', ct);
    const cd = upstream.headers.get('content-disposition');
    if (cd) headers.set('Content-Disposition', cd);

    if (!upstream.ok) {
      const text = await upstream.text();
      let body: unknown = text;
      try {
        body = JSON.parse(text);
      } catch {
        body = { message: text };
      }
      return NextResponse.json(body, { status: upstream.status });
    }

    return new NextResponse(upstream.body, {
      status: upstream.status,
      headers,
    });
  } catch (err) {
    return NextResponse.json(
      { message: err instanceof Error ? err.message : 'Download upload proxy error' },
      { status: 500 },
    );
  }
}
