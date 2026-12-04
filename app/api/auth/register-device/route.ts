import { nestFetch } from '@/lib/server/nest-fetch';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

const API_BASE_URL = getNestApiBaseUrl();

export async function POST(request: Request) {
  const token = cookies().get('access_token')?.value;
  if (!token) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ message: 'Invalid request body' }, { status: 400 });
  }

  const upstream = await nestFetch(`${API_BASE_URL}/auth/register-device`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
    cache: 'no-store',
  });

  if (!upstream.ok) {
    const text = await upstream.text();
    return NextResponse.json(
      { message: text || 'Register device failed' },
      { status: upstream.status },
    );
  }

  const payload = await upstream.json();
  return NextResponse.json(payload);
}
