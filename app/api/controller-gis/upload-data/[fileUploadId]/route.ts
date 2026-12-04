import { nestFetch } from '@/lib/server/nest-fetch';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

function upstreamDeleteUrl(fileUploadId: string) {
  return `${getNestApiBaseUrl()}/controller-gis/upload-data/${encodeURIComponent(fileUploadId)}`;
}

type RouteParams = {
  params: { fileUploadId: string };
};

/** Proxy DELETE → Nest `DELETE /controller-gis/upload-data/:fileUploadId` (JwtGuard + scope → soft-delete). */
export async function DELETE(_request: Request, { params }: RouteParams) {
  const token = cookies().get('access_token')?.value;
  if (!token) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }

  const id = params.fileUploadId?.trim();
  if (!id || !/^\d+$/.test(id)) {
    return NextResponse.json({ message: 'Invalid fileUploadId' }, { status: 400 });
  }

  try {
    const response = await nestFetch(upstreamDeleteUrl(id), {
      method: 'DELETE',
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
      { message: err instanceof Error ? err.message : 'Delete upload proxy error' },
      { status: 500 },
    );
  }
}
