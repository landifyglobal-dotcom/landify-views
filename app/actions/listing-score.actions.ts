'use server';

import { getAccessToken } from '@/lib/cookies';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import { nestFetch } from '@/lib/server/nest-fetch';
import type { ListingScoreInput, ListingScoreResult } from '@/lib/listing-score';

/**
 * Chấm điểm nháp tin đang soạn (NestJS POST /listings/preview-score — không lưu gì).
 * Gọi thường xuyên khi người đăng gõ → lỗi trả về `null` để thanh điểm giữ kết quả cũ, không làm phiền.
 */
export async function previewListingScoreAction(input: ListingScoreInput): Promise<ListingScoreResult | null> {
  const token = getAccessToken();
  if (!token) return null;
  try {
    const res = await nestFetch(`${getNestApiBaseUrl()}/listings/preview-score`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(input),
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as ListingScoreResult;
    return Array.isArray(data?.groups) ? data : null;
  } catch {
    return null;
  }
}
