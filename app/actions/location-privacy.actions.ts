'use server';

import { getAccessToken } from '@/lib/cookies';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import { nestFetch } from '@/lib/server/nest-fetch';
import type { PublicLocationPreview, PublicLocationPreviewInput } from '@/lib/location-privacy';

/** Xem trước địa chỉ & ghim công khai theo mức ẩn vị trí (NestJS POST /listings/preview-public-location) */
export async function previewPublicLocationAction(
  input: PublicLocationPreviewInput,
): Promise<PublicLocationPreview | null> {
  const token = getAccessToken();
  if (!token) return null;
  try {
    const res = await nestFetch(`${getNestApiBaseUrl()}/listings/preview-public-location`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(input),
      cache: 'no-store',
    });
    if (!res.ok) return null;
    return (await res.json()) as PublicLocationPreview;
  } catch {
    return null;
  }
}
