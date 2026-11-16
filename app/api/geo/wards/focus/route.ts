import { NextResponse } from 'next/server';
import { findCanThoWardMapFocus } from '@/lib/cantho-wards-geo';

/** GET /api/geo/wards/focus?code= — tâm + bbox xã/phường để zoom map */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = String(url.searchParams.get('code') || '').trim();
  if (!code) {
    return NextResponse.json({ message: 'Missing code' }, { status: 400 });
  }

  try {
    const focus = await findCanThoWardMapFocus(code);
    return NextResponse.json(
      { focus },
      { headers: { 'Cache-Control': 'public, max-age=3600' } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'lookup_failed';
    return NextResponse.json(
      { message: `Không lấy được phạm vi xã/phường: ${message}`, focus: null },
      { status: 500 },
    );
  }
}
