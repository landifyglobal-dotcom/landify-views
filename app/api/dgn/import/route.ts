import { nestFetch } from '@/lib/server/nest-fetch';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

const DGN_IMPORT_URL =
  process.env.DGN_IMPORT_URL ??
  `${getNestApiBaseUrl()}/controller-gis/upload-data/upload`;

export async function POST(request: Request) {
  const token = cookies().get('access_token')?.value;
  if (!token) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await request.formData();
    const response = await nestFetch(DGN_IMPORT_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body,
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
      { message: err instanceof Error ? err.message : 'Import route error' },
      { status: 500 },
    );
  }
}
