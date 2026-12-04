import { nestFetch } from '@/lib/server/nest-fetch';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

type RouteParams = {
  params: { id: string };
};

export async function GET(_request: Request, { params }: RouteParams) {
  const token = cookies().get('access_token')?.value;
  if (!token) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }

  const id = params.id?.trim();
  if (!id) {
    return NextResponse.json({ message: 'Missing id' }, { status: 400 });
  }

  const url = `${getNestApiBaseUrl()}/controller-gis/upload-data/item-file-uploads/${encodeURIComponent(id)}`;
  const response = await nestFetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const text = await response.text();
  let parsed: unknown = null;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = { message: text };
  }

  return NextResponse.json(parsed, { status: response.status });
}
