import { NextResponse } from 'next/server';
import { findCanThoWardAtPoint } from '@/lib/cantho-wards-geo';

/** GET /api/geo/wards/at-point?lat=&lng= — reverse geocode xã/phường theo GeoJSON Cần Thơ */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const lat = Number(url.searchParams.get('lat'));
  const lng = Number(url.searchParams.get('lng'));

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return NextResponse.json({ message: 'Missing or invalid lat/lng' }, { status: 400 });
  }

  try {
    const ward = await findCanThoWardAtPoint(lat, lng);
    return NextResponse.json(
      { ward },
      {
        headers: {
          'Cache-Control': 'public, max-age=60',
        },
      },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'lookup_failed';
    return NextResponse.json(
      { message: `Không xác định được xã/phường: ${message}`, ward: null },
      { status: 500 },
    );
  }
}
