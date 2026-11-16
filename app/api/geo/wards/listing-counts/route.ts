import { NextResponse } from 'next/server';
import { getPublicListings } from '@/app/actions/user-listings.actions';
import { readCanThoWardsGeoJson } from '@/lib/cantho-wards-geo';
import { SAMPLE_ROOM_LISTINGS } from '@/lib/sample-room-listings';
import { buildWardsListingCounts } from '@/lib/ward-listing-counts';

/** GET /api/geo/wards/listing-counts — GeoJSON xã/phường + listing_count */
export async function GET() {
  try {
    const wards = await readCanThoWardsGeoJson();
    const publicListings = await getPublicListings({ page: 1, limit: 100 });
    const listings =
      publicListings.length > 0
        ? publicListings.map((l) => ({
            lat: l.lat,
            lng: l.lng,
            ward: l.ward,
            wardId: l.wardId,
          }))
        : SAMPLE_ROOM_LISTINGS.map((l) => ({
            lat: l.lat,
            lng: l.lng,
            ward: l.ward,
          }));

    const fc = buildWardsListingCounts(wards, listings);
    return NextResponse.json(fc, {
      headers: {
        'Cache-Control': 'public, max-age=60, stale-while-revalidate=300',
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'build_failed';
    return NextResponse.json(
      { message: `Không tính được số tin theo xã/phường: ${message}` },
      { status: 500 },
    );
  }
}
