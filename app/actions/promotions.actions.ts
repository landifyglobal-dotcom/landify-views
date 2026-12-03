'use server';

import { clearLoginPromoFlag, getAccessToken, LOGIN_PROMO_COOKIE } from '@/lib/cookies';
import { nestJson } from '@/lib/server/nest-json';
import { cookies } from 'next/headers';

export type LoginPromotion = {
  id: number;
  name: string;
  bonusPercent: number;
  appliesTo: string;
  startsAt: string | null;
  endsAt: string | null;
  /** Có thể là URL tuyệt đối (R2) hoặc đường dẫn /uploads/… — dùng nguyên giá trị */
  desktopImageUrl: string | null;
  mobileImageUrl: string | null;
};

const str = (v: unknown) => (v == null || v === '' ? null : String(v));

/**
 * Popup khuyến mãi sau đăng nhập — chỉ chạy 1 lần mỗi phiên đăng nhập:
 * có cờ `login_promo` (bật khi đăng nhập) → xoá cờ → hỏi API khuyến mãi mới nhất đang diễn ra.
 * API chỉ trả chương trình cho Chủ nhà / Môi giới; người khác nhận null.
 */
export async function consumeLoginPromotionAction(): Promise<LoginPromotion | null> {
  if (cookies().get(LOGIN_PROMO_COOKIE)?.value !== '1') return null;
  clearLoginPromoFlag();
  if (!getAccessToken()) return null;

  const result = await nestJson<{ eligible?: boolean; campaign?: Record<string, unknown> | null }>(
    '/billing/promotions/latest',
  );
  if (!result.ok || result.data?.eligible !== true || !result.data.campaign) return null;
  const c = result.data.campaign;
  const desktopImageUrl = str(c.desktopImageUrl);
  const mobileImageUrl = str(c.mobileImageUrl);
  if (!desktopImageUrl && !mobileImageUrl) return null;
  return {
    id: Number(c.id) || 0,
    name: String(c.name ?? ''),
    bonusPercent: Number(c.bonusPercent) || 0,
    appliesTo: String(c.appliesTo ?? 'ALL'),
    startsAt: str(c.startsAt),
    endsAt: str(c.endsAt),
    desktopImageUrl,
    mobileImageUrl,
  };
}
