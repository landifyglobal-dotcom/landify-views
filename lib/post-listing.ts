/** Đường dẫn form đăng tin phòng trọ (dashboard). */
export const POST_LISTING_PATH = '/dashboard/tin-dang?tab=dang-tin';

/** Chỉ cho phép redirect nội bộ (tránh open redirect). */
export function sanitizeNextPath(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const value = String(raw).trim();
  if (!value.startsWith('/') || value.startsWith('//')) return null;
  if (value.includes('://')) return null;
  return value;
}

export function buildPostListingLoginHref() {
  const next = encodeURIComponent(POST_LISTING_PATH);
  return `/login?next=${next}&openNew=1`;
}
