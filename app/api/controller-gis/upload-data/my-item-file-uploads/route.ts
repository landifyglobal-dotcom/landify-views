import { nestFetch } from '@/lib/server/nest-fetch';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

const MY_ITEM_FILE_UPLOADS_URL =
  process.env.MY_ITEM_FILE_UPLOADS_URL ??
  `${getNestApiBaseUrl()}/controller-gis/upload-data/my-item-file-uploads`;

export async function GET(request: Request) {
  const token = cookies().get('access_token')?.value;
  if (!token) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }

  const incoming = new URL(request.url);
  const upstream = new URL(MY_ITEM_FILE_UPLOADS_URL);
  upstream.search = incoming.searchParams.toString();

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
      { message: err instanceof Error ? err.message : 'My-item-file-uploads proxy error' },
      { status: 500 },
    );
  }
}
