import { nestFetch } from '@/lib/server/nest-fetch';
import { NextResponse } from 'next/server';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import { setAccessToken } from '@/lib/cookies';

const API_BASE_URL = getNestApiBaseUrl();

export async function GET() {
  return NextResponse.redirect(`${API_BASE_URL}/auth/google`);
}

export async function POST(request: Request) {
  let body: { idToken?: string; fullname?: string; deviceId?: string };
  try {
    body = (await request.json()) as {
      idToken?: string;
      fullname?: string;
      deviceId?: string;
    };
  } catch {
    return NextResponse.json({ message: 'Invalid request body' }, { status: 400 });
  }

  if (!body?.idToken) {
    return NextResponse.json({ message: 'Google ID token is required' }, { status: 400 });
  }

  let upstream: Response;
  try {
    upstream = await nestFetch(`${API_BASE_URL}/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        idToken: body.idToken,
        fullname: body.fullname,
        ...(body.deviceId ? { deviceId: body.deviceId } : {}),
      }),
      cache: 'no-store',
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'Unknown network error';
    return NextResponse.json(
      {
        message: `Không kết nối được Nest API (${API_BASE_URL}). Hãy chạy backend (ví dụ npm run start:main hoặc npm run dev:all trong nestjs-gis-ms). Chi tiết: ${detail}`,
      },
      { status: 503 },
    );
  }

  if (!upstream.ok) {
    try {
      const payload = await upstream.json();
      return NextResponse.json(payload, { status: upstream.status });
    } catch {
      return NextResponse.json({ message: 'Google login failed' }, { status: upstream.status });
    }
  }

  const payload = await upstream.json();
  if (!payload?.accessToken || typeof payload.accessToken !== 'string') {
    return NextResponse.json({ message: 'Missing access token' }, { status: 500 });
  }

  setAccessToken(payload.accessToken);
  return NextResponse.json({ ok: true });
}
