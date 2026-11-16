import { NextResponse } from 'next/server';
import { readCanThoWardsGeoJson } from '@/lib/cantho-wards-geo';

/** GET /api/geo/wards — FeatureCollection ranh xã/phường Cần Thơ */
export async function GET() {
  try {
    const fc = await readCanThoWardsGeoJson();
    return NextResponse.json(fc, {
      headers: {
        'Cache-Control': 'public, max-age=86400',
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'read_failed';
    return NextResponse.json(
      { message: `Không đọc được dữ liệu xã/phường: ${message}` },
      { status: 500 },
    );
  }
}
