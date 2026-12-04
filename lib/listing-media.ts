export type ListingReviewPlatform = 'tiktok' | 'youtube';

export type ListingReviewLink = {
  platform: ListingReviewPlatform;
  url: string;
};

export const MAX_IMAGES = 15;
export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_IMAGE_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/jpg',
]);
export const ALLOWED_IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp']);

/** Ảnh lớn hơn ngưỡng này được thu nhỏ ngay trên trình duyệt trước khi tải lên */
export const IMAGE_SHRINK_THRESHOLD_BYTES = 1.5 * 1024 * 1024;

/** Video phòng tải lên (1 video / tin) */
export const MAX_VIDEO_SIZE_BYTES = 200 * 1024 * 1024;
export const ALLOWED_VIDEO_MIME = new Set(['video/mp4', 'video/webm', 'video/quicktime', 'video/x-m4v']);
export const ALLOWED_VIDEO_EXT = new Set(['.mp4', '.webm', '.mov', '.m4v']);

export type ListingMediaKind = 'image' | 'video';

/** Endpoint tải từng file media của tin đăng (Route Handler — không vướng giới hạn 1MB của server action) */
export const LISTING_MEDIA_UPLOAD_PATH = '/api/listings/media';

/** Tin "có video": video tải lên hoặc ít nhất 1 link YouTube / TikTok */
export function listingHasVideo(listing: {
  videoUrl?: string | null;
  reviewLinks?: ReadonlyArray<unknown> | null;
}): boolean {
  return Boolean(listing.videoUrl?.trim()) || (listing.reviewLinks?.length ?? 0) > 0;
}

/** Id video TikTok từ link dạng tiktok.com/@user/video/{id} — link rút gọn (vm./vt.) không có id */
export function tiktokVideoId(url: string): string | null {
  try {
    const m = new URL(url).pathname.match(/\/video\/(\d{6,})/);
    return m ? m[1] : null;
  } catch {
    return null;
  }
}

export function detectReviewPlatform(url: string): ListingReviewPlatform | null {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    if (
      host === 'youtube.com' ||
      host.endsWith('.youtube.com') ||
      host === 'youtu.be' ||
      host === 'youtube-nocookie.com'
    ) {
      return 'youtube';
    }
    if (
      host === 'tiktok.com' ||
      host.endsWith('.tiktok.com') ||
      host === 'vm.tiktok.com' ||
      host === 'vt.tiktok.com'
    ) {
      return 'tiktok';
    }
    return null;
  } catch {
    return null;
  }
}

/** Link YouTube / TikTok trong 1 đoạn chữ — có hoặc không có https://, kể cả tên miền phụ (m., vt., music.…) */
const REVIEW_URL_IN_TEXT =
  /(?:https?:\/\/)?(?:[a-z0-9-]+\.)*(?:youtube\.com|youtu\.be|youtube-nocookie\.com|tiktok\.com)\/[^\s<>"'`]+/i;

/**
 * Lấy link YouTube / TikTok từ nội dung người dùng dán: nút "Chia sẻ" của app thường chép kèm chữ
 * ("Phòng đẹp #landify https://vt.tiktok.com/ZS…/ - TikTok"), hoặc link thiếu https://.
 */
export function extractReviewUrl(text: string): string | null {
  const m = text.match(REVIEW_URL_IN_TEXT);
  if (!m) return null;
  // Bỏ dấu câu dính cuối link khi chép từ câu văn
  const url = m[0].replace(/[.,;:!?)\]}»”’]+$/u, '');
  return /^https?:\/\//i.test(url) ? url : `https://${url}`;
}

export function normalizeReviewLink(raw: string): ListingReviewLink | null {
  const url = extractReviewUrl(raw.trim());
  if (!url) return null;
  const platform = detectReviewPlatform(url);
  if (!platform) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return { platform, url: parsed.toString() };
  } catch {
    return null;
  }
}

export function youtubeEmbedUrl(url: string): string | null {
  try {
    const u = new URL(url);
    let id = '';
    if (u.hostname.includes('youtu.be')) {
      id = u.pathname.replace(/^\//, '').split('/')[0] || '';
    } else if (u.searchParams.get('v')) {
      id = u.searchParams.get('v') || '';
    } else {
      const parts = u.pathname.split('/').filter(Boolean);
      const embedIdx = parts.indexOf('embed');
      const shortsIdx = parts.indexOf('shorts');
      if (embedIdx >= 0 && parts[embedIdx + 1]) id = parts[embedIdx + 1];
      else if (shortsIdx >= 0 && parts[shortsIdx + 1]) id = parts[shortsIdx + 1];
    }
    if (!id) return null;
    return `https://www.youtube.com/embed/${encodeURIComponent(id)}`;
  } catch {
    return null;
  }
}

export function reorderImagesWithCover(images: string[], coverIndex: number): string[] {
  if (images.length === 0) return images;
  const idx = Math.max(0, Math.min(coverIndex, images.length - 1));
  if (idx === 0) return images;
  const next = [...images];
  const [cover] = next.splice(idx, 1);
  next.unshift(cover);
  return next;
}
