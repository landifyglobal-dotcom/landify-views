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

export type SavedListingScore = { score: number; scoredAt: string | null };

/**
 * Điểm chất lượng ĐÃ LƯU của tin (GET /listings/:id/quality-score, chỉ chủ tin) — để form sửa tin so với điểm đang soạn.
 * Chưa chấm / lỗi → null (thanh điểm chỉ ẩn phần "Đã lưu", không báo lỗi).
 */
export async function getSavedListingScoreAction(listingId: string): Promise<SavedListingScore | null> {
  const id = String(listingId ?? '').trim();
  if (!/^\d+$/.test(id)) return null;
  const token = getAccessToken();
  if (!token) return null;
  try {
    const res = await nestFetch(`${getNestApiBaseUrl()}/listings/${id}/quality-score`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { qualityScore?: unknown; scoredAt?: unknown };
    const score = Number(data?.qualityScore);
    if (!data?.scoredAt || !Number.isFinite(score)) return null;
    return { score, scoredAt: String(data.scoredAt) };
  } catch {
    return null;
  }
}
