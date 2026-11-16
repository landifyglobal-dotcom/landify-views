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

export function detectReviewPlatform(url: string): ListingReviewPlatform | null {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    if (
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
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

export function normalizeReviewLink(raw: string): ListingReviewLink | null {
  const url = raw.trim();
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
