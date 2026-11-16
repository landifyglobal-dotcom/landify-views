/** Slug tiêu đề tiếng Việt không dấu — URL SEO /tin-dang-tro/{slug}/{code} */

export function slugifyListingTitle(raw: string, maxLen = 80): string {
  const base = String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')
    .slice(0, maxLen)
    .replace(/-+$/g, '');

  return base || 'tin-dang';
}

export function buildListingPublicPath(opts: {
  slug?: string | null;
  code?: string | null;
  title?: string | null;
  id?: string | number | null;
}) {
  const code = String(opts.code || '').trim();
  const slugSource = String(opts.slug || opts.title || '').trim();
  const slug = slugifyListingTitle(slugSource || 'tin-dang');
  if (code) {
    return `/tin-dang-tro/${encodeURIComponent(slug)}/${encodeURIComponent(code)}`;
  }
  if (opts.id != null && String(opts.id).trim()) {
    return `/tin-dang-tro/${encodeURIComponent(String(opts.id).trim())}`;
  }
  return '/tin-dang-tro';
}
