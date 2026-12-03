/**
 * Bài viết hệ thống (tin tức / cẩm nang) — kiểu dữ liệu, chuẩn hoá từ API và phân tích SEO (kiểu Yoast).
 */
import { countWords, renderMarkdown } from '@/lib/markdown';
import { slugifyListingTitle } from '@/lib/listing-slug';

export type ArticleStatus = 'draft' | 'published' | 'trash';
/** Trạng thái hiển thị: published có ngày tương lai = hẹn giờ */
export type ArticleDisplayStatus = 'draft' | 'published' | 'scheduled' | 'trash';

export type ArticleCategory = {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  sortOrder: number;
  articleCount?: number;
};

export type ArticleSummary = {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  coverImage: string | null;
  coverAlt: string | null;
  category: { id: number; name: string; slug: string } | null;
  tags: string[];
  authorName: string | null;
  isFeatured: boolean;
  readingMinutes: number;
  viewCount: number;
  publishedAt: string | null;
  updatedAt: string | null;
};

export type Article = ArticleSummary & {
  content: string;
  status: ArticleStatus;
  categoryId: number | null;
  seoTitle: string | null;
  seoDescription: string | null;
  focusKeyword: string | null;
  canonicalUrl: string | null;
  ogImage: string | null;
  noindex: boolean;
  createdAt: string | null;
};

export const ARTICLE_STATUS_META: Record<ArticleDisplayStatus, { label: string; cls: string }> = {
  published: { label: 'Đã xuất bản', cls: 'border-teal-200 bg-teal-50 text-teal-800' },
  scheduled: { label: 'Hẹn giờ', cls: 'border-amber-200 bg-amber-50 text-amber-800' },
  draft: { label: 'Nháp', cls: 'border-slate-200 bg-slate-100 text-slate-600' },
  trash: { label: 'Thùng rác', cls: 'border-rose-200 bg-rose-50 text-rose-700' },
};

export function displayStatus(a: { status: ArticleStatus; publishedAt: string | null }): ArticleDisplayStatus {
  if (a.status === 'published' && a.publishedAt && new Date(a.publishedAt).getTime() > Date.now()) {
    return 'scheduled';
  }
  return a.status;
}

/** URL công khai của site (không có / cuối) */
/** Tên miền chính thức của site khi triển khai */
export const PRODUCTION_SITE_URL = 'https://landify.vn';

/**
 * URL công khai của site (sitemap, robots, canonical, og:image, link chia sẻ).
 * Ưu tiên NEXT_PUBLIC_SITE_URL; thiếu thì production = https://landify.vn, dev = localhost:3001.
 */
export function siteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const fallback = process.env.NODE_ENV === 'production' ? PRODUCTION_SITE_URL : 'http://localhost:3001';
  return (raw && /^https?:\/\//.test(raw) ? raw : fallback).replace(/\/+$/, '');
}

export function articlePath(slug: string) {
  return `/tin-tuc/${encodeURIComponent(slug)}`;
}

export function articleCategoryPath(slug: string) {
  return `/tin-tuc/danh-muc/${encodeURIComponent(slug)}`;
}

function str(v: unknown): string | null {
  const s = v == null ? '' : String(v).trim();
  return s || null;
}

function iso(v: unknown): string | null {
  if (!v) return null;
  const d = new Date(String(v));
  return Number.isFinite(d.getTime()) ? d.toISOString() : null;
}

export function mapArticleSummary(raw: Record<string, unknown>): ArticleSummary {
  const cat = raw.category as { id?: unknown; name?: unknown; slug?: unknown } | null | undefined;
  return {
    id: String(raw.id ?? ''),
    title: String(raw.title ?? '').trim(),
    slug: String(raw.slug ?? '').trim(),
    excerpt: str(raw.excerpt),
    coverImage: str(raw.coverImage),
    coverAlt: str(raw.coverAlt),
    category:
      cat && cat.id != null
        ? { id: Number(cat.id), name: String(cat.name ?? ''), slug: String(cat.slug ?? '') }
        : null,
    tags: Array.isArray(raw.tags) ? (raw.tags as unknown[]).map(String).filter(Boolean) : [],
    authorName: str(raw.authorName),
    isFeatured: raw.isFeatured === true,
    readingMinutes: Math.max(1, Number(raw.readingMinutes) || 1),
    viewCount: Number(raw.viewCount) || 0,
    publishedAt: iso(raw.publishedAt),
    updatedAt: iso(raw.updatedAt),
  };
}

export function mapArticle(raw: Record<string, unknown>): Article {
  return {
    ...mapArticleSummary(raw),
    content: String(raw.content ?? ''),
    status: raw.status === 'published' || raw.status === 'trash' ? raw.status : 'draft',
    categoryId: raw.categoryId == null ? null : Number(raw.categoryId),
    seoTitle: str(raw.seoTitle),
    seoDescription: str(raw.seoDescription),
    focusKeyword: str(raw.focusKeyword),
    canonicalUrl: str(raw.canonicalUrl),
    ogImage: str(raw.ogImage),
    noindex: raw.noindex === true,
    createdAt: iso(raw.createdAt),
  };
}

export function mapArticleCategory(raw: Record<string, unknown>): ArticleCategory {
  return {
    id: Number(raw.id),
    name: String(raw.name ?? '').trim(),
    slug: String(raw.slug ?? '').trim(),
    description: str(raw.description),
    sortOrder: Number(raw.sortOrder) || 0,
    ...(raw.articleCount != null ? { articleCount: Number(raw.articleCount) || 0 } : {}),
  };
}

export function formatArticleDate(value: string | null, withTime = false) {
  if (!value) return '—';
  const d = new Date(value);
  if (!Number.isFinite(d.getTime())) return '—';
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
    timeZone: 'Asia/Ho_Chi_Minh',
  });
}

/** Tiêu đề SEO cuối cùng (có hậu tố thương hiệu) */
export const ARTICLE_TITLE_SUFFIX = ' | Landify Nest';

/** Mô tả tự sinh khi chưa nhập meta description */
export function autoDescription(article: { excerpt?: string | null; content?: string }) {
  const base =
    article.excerpt?.trim() ||
    renderMarkdown(article.content || '').firstParagraph ||
    '';
  return base.length > 158 ? `${base.slice(0, 155).replace(/\s+\S*$/, '')}…` : base;
}

// ───────────────────────── Phân tích SEO ─────────────────────────

export type SeoCheckLevel = 'good' | 'ok' | 'bad';
export type SeoCheck = { id: string; level: SeoCheckLevel; text: string };

/** Bỏ dấu tiếng Việt + thường hoá để so khớp từ khoá */
function fold(s: string) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function containsKeyword(haystack: string, keyword: string) {
  const k = fold(keyword);
  return !!k && fold(haystack).includes(k);
}

function countOccurrences(haystack: string, keyword: string) {
  const h = fold(haystack);
  const k = fold(keyword);
  if (!k) return 0;
  let n = 0;
  let idx = h.indexOf(k);
  while (idx !== -1) {
    n += 1;
    idx = h.indexOf(k, idx + k.length);
  }
  return n;
}

export type SeoInput = {
  title: string;
  slug: string;
  content: string;
  excerpt?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  focusKeyword?: string | null;
  coverImage?: string | null;
  coverAlt?: string | null;
};

export type SeoReport = {
  score: number;
  level: SeoCheckLevel;
  checks: SeoCheck[];
  wordCount: number;
  finalTitle: string;
  finalDescription: string;
};

export function analyzeArticleSeo(input: SeoInput, opts: { siteHost?: string } = {}): SeoReport {
  const md = renderMarkdown(input.content || '', { siteHost: opts.siteHost });
  const wordCount = countWords(md.text);
  const kw = (input.focusKeyword || '').trim();
  const finalTitle = `${(input.seoTitle || input.title || '').trim()}${ARTICLE_TITLE_SUFFIX}`;
  const finalDescription = (input.seoDescription || '').trim() || autoDescription(input);
  const checks: SeoCheck[] = [];
  const add = (id: string, level: SeoCheckLevel, text: string) => checks.push({ id, level, text });

  // Từ khoá chính
  if (!kw) {
    add('kw', 'bad', 'Chưa đặt từ khoá chính — nhập cụm từ người dùng hay tìm (vd. "phòng trọ Ninh Kiều").');
  } else {
    const titleSrc = input.seoTitle || input.title;
    if (containsKeyword(titleSrc, kw)) {
      const atStart = fold(titleSrc).startsWith(fold(kw));
      add('kw-title', atStart ? 'good' : 'ok', atStart ? 'Từ khoá nằm ở đầu tiêu đề SEO.' : 'Tiêu đề SEO có từ khoá — đưa lên đầu sẽ tốt hơn.');
    } else add('kw-title', 'bad', 'Tiêu đề SEO chưa chứa từ khoá chính.');

    add(
      'kw-desc',
      containsKeyword(finalDescription, kw) ? 'good' : 'bad',
      containsKeyword(finalDescription, kw) ? 'Meta description có từ khoá.' : 'Meta description chưa chứa từ khoá.',
    );
    const kwSlug = slugifyListingTitle(kw);
    add(
      'kw-slug',
      kwSlug && input.slug.includes(kwSlug) ? 'good' : 'ok',
      kwSlug && input.slug.includes(kwSlug) ? 'Đường dẫn (slug) có từ khoá.' : 'Đường dẫn chưa có từ khoá — cân nhắc sửa slug.',
    );
    add(
      'kw-intro',
      containsKeyword(md.firstParagraph, kw) ? 'good' : 'ok',
      containsKeyword(md.firstParagraph, kw) ? 'Đoạn mở đầu nhắc tới từ khoá.' : 'Nên nhắc từ khoá trong đoạn mở đầu.',
    );
    const subHit = md.headings.some((h) => containsKeyword(h.text, kw));
    add('kw-heading', subHit ? 'good' : 'ok', subHit ? 'Có tiêu đề phụ (H2/H3) chứa từ khoá.' : 'Nên có ít nhất 1 tiêu đề phụ chứa từ khoá.');

    if (wordCount > 0) {
      const kwWords = Math.max(1, countWords(kw));
      const density = ((countOccurrences(md.text, kw) * kwWords) / wordCount) * 100;
      const d = Math.round(density * 10) / 10;
      if (density < 0.5) add('kw-density', 'ok', `Mật độ từ khoá ${d}% — hơi thấp (nên 0,5–2,5%).`);
      else if (density > 2.5) add('kw-density', 'bad', `Mật độ từ khoá ${d}% — quá cao, dễ bị coi là nhồi từ khoá.`);
      else add('kw-density', 'good', `Mật độ từ khoá ${d}% — hợp lý.`);
    }
  }

  // Tiêu đề SEO
  const tLen = (input.seoTitle || input.title || '').trim().length;
  if (tLen < 30) add('title-len', 'ok', `Tiêu đề SEO ${tLen} ký tự — hơi ngắn (nên 30–60).`);
  else if (tLen > 60) add('title-len', 'bad', `Tiêu đề SEO ${tLen} ký tự — dài, Google sẽ cắt bớt (nên ≤ 60).`);
  else add('title-len', 'good', `Tiêu đề SEO ${tLen} ký tự — vừa đẹp.`);

  // Meta description
  const dLen = finalDescription.length;
  if (!input.seoDescription?.trim()) {
    add('desc-set', 'ok', 'Chưa nhập meta description — đang tự lấy từ tóm tắt / đoạn đầu.');
  }
  if (dLen < 120) add('desc-len', 'ok', `Meta description ${dLen} ký tự — ngắn (nên 120–160).`);
  else if (dLen > 160) add('desc-len', 'bad', `Meta description ${dLen} ký tự — dài, sẽ bị cắt (nên ≤ 160).`);
  else add('desc-len', 'good', `Meta description ${dLen} ký tự — vừa đẹp.`);

  // Nội dung
  if (wordCount < 300) add('words', wordCount < 150 ? 'bad' : 'ok', `Nội dung ${wordCount} từ — nên ≥ 300 từ để đủ chiều sâu.`);
  else add('words', 'good', `Nội dung ${wordCount} từ.`);
  add(
    'headings',
    md.headings.length ? 'good' : 'ok',
    md.headings.length ? `Có ${md.headings.length} tiêu đề phụ giúp dễ đọc.` : 'Chưa có tiêu đề phụ (## …) — chia nhỏ nội dung sẽ dễ đọc hơn.',
  );
  const internal = md.links.filter((l) => l.internal).length;
  add(
    'internal-links',
    internal ? 'good' : 'ok',
    internal ? `Có ${internal} liên kết nội bộ.` : 'Chưa có liên kết nội bộ — thêm link tới /maps, /tin-dang-tro hoặc bài khác.',
  );
  const external = md.links.length - internal;
  if (external) add('external-links', 'good', `Có ${external} liên kết ra ngoài.`);
  const noAlt = md.images.filter((im) => !im.alt).length;
  if (md.images.length) {
    add(
      'img-alt',
      noAlt ? 'bad' : 'good',
      noAlt ? `${noAlt}/${md.images.length} ảnh trong bài thiếu mô tả (alt).` : 'Mọi ảnh trong bài đều có alt.',
    );
  }
  if (!input.coverImage) add('cover', 'ok', 'Chưa có ảnh đại diện — ảnh giúp nổi bật khi chia sẻ & trên Google.');
  else add('cover', input.coverAlt?.trim() ? 'good' : 'ok', input.coverAlt?.trim() ? 'Ảnh đại diện có alt.' : 'Ảnh đại diện nên có mô tả (alt).');
  if (input.slug.length > 75) add('slug-len', 'ok', `Đường dẫn dài ${input.slug.length} ký tự — nên rút gọn.`);

  const weight = { good: 1, ok: 0.5, bad: 0 } as const;
  const score = checks.length
    ? Math.round((checks.reduce((sum, c) => sum + weight[c.level], 0) / checks.length) * 100)
    : 0;
  return {
    score,
    level: score >= 75 ? 'good' : score >= 50 ? 'ok' : 'bad',
    checks: checks.sort((a, b) => ({ bad: 0, ok: 1, good: 2 })[a.level] - ({ bad: 0, ok: 1, good: 2 })[b.level]),
    wordCount,
    finalTitle,
    finalDescription,
  };
}
