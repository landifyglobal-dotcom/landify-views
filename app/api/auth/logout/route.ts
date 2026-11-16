import { clearAccessToken } from '@/lib/cookies';
import { NextResponse } from 'next/server';

export async function POST() {
  clearAccessToken();
  return NextResponse.json({ ok: true });
}
