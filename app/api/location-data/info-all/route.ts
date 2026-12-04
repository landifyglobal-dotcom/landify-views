import { nestFetch } from '@/lib/server/nest-fetch';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import { NextResponse } from 'next/server';

async function proxyInfoAll(lat: string, lng: string) {
  const query = new URLSearchParams({ lat, lng });
  const response = await nestFetch(`${getNestApiBaseUrl()}/location-data/info-all?${query.toString()}`, {
    cache: 'no-store',
  });
  const payload = await response.json().catch(() => null);
  return NextResponse.json(payload, { status: response.status });
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const lat = url.searchParams.get('lat')?.trim() ?? '';
  const lng = url.searchParams.get('lng')?.trim() ?? '';
  if (!lat || !lng) {
    return NextResponse.json({ message: 'Missing lat/lng' }, { status: 400 });
  }
  return proxyInfoAll(lat, lng);
}
