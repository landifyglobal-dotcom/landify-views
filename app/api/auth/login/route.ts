import { nestFetch } from '@/lib/server/nest-fetch';
import { setAccessToken } from '@/lib/cookies';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import { NextResponse } from 'next/server';

const API_BASE_URL = getNestApiBaseUrl();

export async function POST(request: Request) {
  const body = await request.json();
  const upstream = await nestFetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!upstream.ok) {
    return NextResponse.json({ message: 'Login failed' }, { status: upstream.status });
  }

  const payload = await upstream.json();
  if (!payload?.accessToken) {
    return NextResponse.json({ message: 'Missing access token' }, { status: 500 });
  }

  setAccessToken(payload.accessToken);
  return NextResponse.json({ ok: true });
}
