import { nestFetch } from '@/lib/server/nest-fetch';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import { NextResponse } from 'next/server';

type LocationMode = 'old' | 'new';
type LocationType = 'province' | 'district' | 'ward';

function isLocationMode(value: string | null): value is LocationMode {
  return value === 'old' || value === 'new';
}

function isLocationType(value: string | null): value is LocationType {
  return value === 'province' || value === 'district' || value === 'ward';
}

function buildLocationPath(mode: LocationMode, type: LocationType, parentId: string) {
  if (type === 'province') return `/location-data/${mode}/list-all-province`;
  if (type === 'district') {
    return mode === 'new'
      ? `/location-data/new/list-district/${encodeURIComponent(parentId)}`
      : `/location-data/old/list-district/${encodeURIComponent(parentId)}`;
  }
  return mode === 'new'
    ? `/location-data/new/list-ward/${encodeURIComponent(parentId)}`
    : `/location-data/old/list-ward/${encodeURIComponent(parentId)}`;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const mode = url.searchParams.get('mode');
  const type = url.searchParams.get('type');
  const parentId = url.searchParams.get('parentId') ?? '';

  if (!isLocationMode(mode) || !isLocationType(type)) {
    return NextResponse.json(
      { success: false, data: [], message: 'Invalid query: mode/type' },
      { status: 400 },
    );
  }

  if (type !== 'province' && !parentId) {
    return NextResponse.json(
      { success: false, data: [], message: 'Missing parentId' },
      { status: 400 },
    );
  }

  const base = getNestApiBaseUrl();
  // Địa chỉ cũ: ?by=province → mọi xã/phường của tỉnh (kèm quận/huyện), để chọn xã/phường thuộc nhiều quận/huyện
  const endpoint =
    mode === 'old' && type === 'ward' && url.searchParams.get('by') === 'province'
      ? `/location-data/old/list-ward-by-province/${encodeURIComponent(parentId)}`
      : buildLocationPath(mode, type, parentId);
  const response = await nestFetch(`${base}${endpoint}`, { cache: 'no-store' });
  const json = await response.json();
  return NextResponse.json(json, { status: response.status });
}
