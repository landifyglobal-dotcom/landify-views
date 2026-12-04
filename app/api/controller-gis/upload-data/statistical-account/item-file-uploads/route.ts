import { nestFetch } from '@/lib/server/nest-fetch';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

const ITEM_FILE_UPLOAD_STATS_URL =
  process.env.ITEM_FILE_UPLOAD_STATS_URL ??
  `${getNestApiBaseUrl()}/statistical-account/item-file-uploads`;

export async function GET(request: Request) {
  const token = cookies().get('access_token')?.value;
  if (!token) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }

  try {
    const incoming = new URL(request.url);
    let upstream: URL;
    try {
      upstream = new URL(ITEM_FILE_UPLOAD_STATS_URL);
    } catch {
      // Allow env values like "/api-landify/..." without protocol/host.
      upstream = new URL(ITEM_FILE_UPLOAD_STATS_URL, incoming.origin);
    }
    upstream.search = incoming.searchParams.toString();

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
      { message: err instanceof Error ? err.message : 'Item-file-upload stats proxy error' },
      { status: 500 },
    );
  }
}
