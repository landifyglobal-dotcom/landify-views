import { NextResponse } from 'next/server';
import {
  listCanThoWards,
  readCanThoWardsGeoJson,
} from '@/lib/cantho-wards-geo';

/** GET /api/geo/wards/list — danh sách xã/phường (dropdown) */
export async function GET() {
  try {
    const fc = await readCanThoWardsGeoJson();
    const items = listCanThoWards(fc);
    return NextResponse.json(
      {
        items,
        total: items.length,
      },
      {
        headers: {
          'Cache-Control': 'public, max-age=86400',
        },
      },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'read_failed';
    return NextResponse.json(
      { message: `Không đọc được danh sách xã/phường: ${message}` },
      { status: 500 },
    );
  }
}
