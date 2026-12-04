import { nestFetch } from '@/lib/server/nest-fetch';
import { NextResponse } from 'next/server';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import {
  mapPublicSettingsValues,
  PUBLIC_SITE_CONTACT_FALLBACK,
} from '@/lib/public-site-settings';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const response = await nestFetch(
      `${getNestApiBaseUrl()}/account/public/settings`,
      {
        method: 'GET',
        // Nest đã cache 60s; Next chỉ proxy — không cache dài vì bảo trì cần cập nhật
        cache: 'no-store',
      },
    );

    if (!response.ok) {
      return NextResponse.json(
        {
          values: {},
          contact: PUBLIC_SITE_CONTACT_FALLBACK,
          error: `upstream_${response.status}`,
        },
        { status: 200 },
      );
    }

    const data = (await response.json()) as {
      values?: Record<string, string | number | boolean>;
    };
    const contact = mapPublicSettingsValues(data.values);
    return NextResponse.json({
      values: data.values || {},
      contact,
    });
  } catch {
    return NextResponse.json({
      values: {},
      contact: PUBLIC_SITE_CONTACT_FALLBACK,
      error: 'upstream_unavailable',
    });
  }
}
