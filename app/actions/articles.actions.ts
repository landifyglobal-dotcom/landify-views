'use server';

import { nestFetch } from '@/lib/server/nest-fetch';
import path from 'path';
import { randomBytes } from 'crypto';
import { putMedia, R2_ROOTS } from '@/lib/server/r2-storage';
import { revalidatePath, revalidateTag } from 'next/cache';
import { getAccessToken } from '@/lib/cookies';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import { getMyProfile } from '@/app/actions/profile.actions';
import { ALLOWED_IMAGE_EXT, ALLOWED_IMAGE_MIME, MAX_FILE_SIZE_BYTES } from '@/lib/listing-media';
import {
  mapArticle,
  mapArticleCategory,
  mapArticleSummary,
  type Article,
  type ArticleCategory,
  type ArticleStatus,
  type ArticleSummary,
} from '@/lib/articles';

const API = getNestApiBaseUrl();
const ADMIN_ROLES = new Set(['ADMIN', 'MANAGER']);

type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string; status: number };

function parseError(payload: unknown, fallback: string) {
  if (!payload || typeof payload !== 'object') return fallback;
  const msg = (payload as { message?: unknown }).message;
  if (Array.isArray(msg)) return String(msg[0] ?? fallback);
  if (typeof msg === 'string' && msg.trim()) return msg;
  return fallback;
}

async function api<T = unknown>(
  pathname: string,
  init: { method?: string; body?: unknown; auth?: boolean; revalidate?: number } = {},
): Promise<ApiResult<T>> {
  const headers: Record<string, string> = {};
  if (init.auth) {
    const token = getAccessToken();
    if (!token) return { ok: false, error: 'Vui lòng đăng nhập lại.', status: 401 };
    headers.Authorization = `Bearer ${token}`;
  }
  if (init.body !== undefined) headers['Content-Type'] = 'application/json';
  try {
    const response = await nestFetch(`${API}${pathname}`, {
      method: init.method || 'GET',
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      ...(init.auth || init.method
        ? { cache: 'no-store' as const }
        : { next: { revalidate: init.revalidate ?? 60, tags: ['articles'] } }),
    });
    let payload: unknown = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
    if (!response.ok) {
      return { ok: false, error: parseError(payload, `Lỗi API (${response.status})`), status: response.status };
    }
    return { ok: true, data: payload as T };
  } catch {
    return { ok: false, error: 'Không kết nối được máy chủ.', status: 0 };
  }
}

function refreshPublic(slug?: string | null) {
  revalidateTag('articles');
  revalidatePath('/tin-tuc');
  revalidatePath('/sitemap.xml');
  if (slug) revalidatePath(`/tin-tuc/${slug}`);
}

// ───────────────────────── Công khai ─────────────────────────

export type ArticleListResult = {
  items: ArticleSummary[];
  total: number;
  page: number;
  totalPages: number;
};

export async function getPublicArticles(query: {
  page?: number;
  limit?: number;
  category?: string;
  tag?: string;
  q?: string;
} = {}): Promise<ArticleListResult> {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== '') qs.set(k, String(v));
  const res = await api<{ items?: unknown[]; total?: number; page?: number; totalPages?: number }>(
    `/articles${qs.size ? `?${qs}` : ''}`,
  );
  if (!res.ok) return { items: [], total: 0, page: 1, totalPages: 1 };
  return {
    items: (res.data.items ?? []).map((r) => mapArticleSummary(r as Record<string, unknown>)),
    total: Number(res.data.total) || 0,
    page: Number(res.data.page) || 1,
    totalPages: Number(res.data.totalPages) || 1,
  };
}

export async function getPublicArticle(
  slug: string,
  opts: { countView?: boolean } = {},
): Promise<(Article & { related: ArticleSummary[] }) | null> {
  const key = String(slug || '').trim();
  if (!key || key.length > 200) return null;
  const res = await api<Record<string, unknown>>(
    `/articles/${encodeURIComponent(key)}${opts.countView ? '?countView=1' : ''}`,
    opts.countView ? { method: 'GET', revalidate: 0 } : {},
  );
  if (!res.ok) return null;
  return {
    ...mapArticle(res.data),
    related: Array.isArray(res.data.related)
      ? (res.data.related as Record<string, unknown>[]).map(mapArticleSummary)
      : [],
  };
}

export async function getPublicArticleCategories(): Promise<ArticleCategory[]> {
  const res = await api<unknown[]>('/articles/categories');
  return res.ok && Array.isArray(res.data)
    ? res.data.map((r) => mapArticleCategory(r as Record<string, unknown>))
    : [];
}

export async function getArticleSitemap(): Promise<{
  articles: Array<{ slug: string; updatedAt: string | null }>;
  categories: Array<{ slug: string }>;
}> {
  const res = await api<{ articles?: Array<Record<string, unknown>>; categories?: Array<Record<string, unknown>> }>(
    '/articles/sitemap',
    { revalidate: 300 },
  );
  if (!res.ok) return { articles: [], categories: [] };
  return {
    articles: (res.data.articles ?? []).map((a) => ({
      slug: String(a.slug ?? ''),
      updatedAt: a.updatedAt ? String(a.updatedAt) : null,
    })),
    categories: (res.data.categories ?? []).map((c) => ({ slug: String(c.slug ?? '') })),
  };
}

// ───────────────────────── Quản trị ─────────────────────────

export type AdminArticleListResult = {
  items: Article[];
  total: number;
  page: number;
  totalPages: number;
  counts: { all: number; published: number; scheduled: number; draft: number; trash: number };
  error: string | null;
};

export async function getAdminArticles(query: {
  page?: number;
  status?: string;
  categoryId?: number;
  q?: string;
} = {}): Promise<AdminArticleListResult> {
  const qs = new URLSearchParams({ limit: '20' });
  for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== '' && v !== null) qs.set(k, String(v));
  const res = await api<{
    items?: unknown[];
    total?: number;
    page?: number;
    totalPages?: number;
    counts?: Record<string, number>;
  }>(`/admin/articles?${qs}`, { auth: true });
  const empty = { all: 0, published: 0, scheduled: 0, draft: 0, trash: 0 };
  if (!res.ok) return { items: [], total: 0, page: 1, totalPages: 1, counts: empty, error: res.error };
  return {
    items: (res.data.items ?? []).map((r) => mapArticle(r as Record<string, unknown>)),
    total: Number(res.data.total) || 0,
    page: Number(res.data.page) || 1,
    totalPages: Number(res.data.totalPages) || 1,
    counts: { ...empty, ...(res.data.counts ?? {}) },
    error: null,
  };
}

export async function getAdminArticle(id: string): Promise<Article | null> {
  if (!/^\d+$/.test(String(id))) return null;
  const res = await api<Record<string, unknown>>(`/admin/articles/${id}`, { auth: true });
  return res.ok ? mapArticle(res.data) : null;
}

export type ArticleInput = {
  title?: string;
  slug?: string;
  excerpt?: string | null;
  content?: string;
  coverImage?: string | null;
  coverAlt?: string | null;
  status?: ArticleStatus;
  categoryId?: number | null;
  tags?: string[];
  seoTitle?: string | null;
  seoDescription?: string | null;
  focusKeyword?: string | null;
  canonicalUrl?: string | null;
  ogImage?: string | null;
  noindex?: boolean;
  isFeatured?: boolean;
  publishedAt?: string | null;
};

export type ArticleSaveResult = { ok: true; article: Article } | { ok: false; error: string };

export async function saveArticleAction(id: string | null, input: ArticleInput): Promise<ArticleSaveResult> {
  const body: Record<string, unknown> = { ...input };
  // DTO: chuỗi rỗng → null cho các trường tuỳ chọn
  for (const key of ['excerpt', 'coverImage', 'coverAlt', 'seoTitle', 'seoDescription', 'focusKeyword', 'canonicalUrl', 'ogImage'] as const) {
    if (typeof body[key] === 'string' && !(body[key] as string).trim()) body[key] = null;
  }
  if (!id) {
    const profile = await getMyProfile();
    if (profile?.fullname?.trim()) body.authorName = profile.fullname.trim();
  }
  const res = id
    ? await api<Record<string, unknown>>(`/admin/articles/${id}`, { method: 'PATCH', body, auth: true })
    : await api<Record<string, unknown>>('/admin/articles', { method: 'POST', body, auth: true });
  if (!res.ok) return { ok: false, error: res.error };
  const article = mapArticle(res.data);
  refreshPublic(article.slug);
  revalidatePath('/admin/articles');
  return { ok: true, article };
}

export async function setArticleStatusAction(id: string, status: ArticleStatus): Promise<{ ok: boolean; error?: string }> {
  const res = await api(`/admin/articles/${id}`, { method: 'PATCH', body: { status }, auth: true });
  if (!res.ok) return { ok: false, error: res.error };
  refreshPublic();
  revalidatePath('/admin/articles');
  return { ok: true };
}

export async function deleteArticleAction(id: string): Promise<{ ok: boolean; error?: string }> {
  const res = await api(`/admin/articles/${id}`, { method: 'DELETE', auth: true });
  if (!res.ok) return { ok: false, error: res.error };
  revalidatePath('/admin/articles');
  return { ok: true };
}

export async function getAdminArticleCategories(): Promise<ArticleCategory[]> {
  // Danh sách danh mục là dữ liệu công khai; admin cần bản mới nhất
  const res = await api<unknown[]>('/articles/categories', { method: 'GET' });
  return res.ok && Array.isArray(res.data)
    ? res.data.map((r) => mapArticleCategory(r as Record<string, unknown>))
    : [];
}

export async function saveArticleCategoryAction(
  id: number | null,
  input: { name?: string; slug?: string; description?: string | null; sortOrder?: number },
): Promise<{ ok: true; category: ArticleCategory } | { ok: false; error: string }> {
  const res = id
    ? await api<Record<string, unknown>>(`/admin/article-categories/${id}`, { method: 'PATCH', body: input, auth: true })
    : await api<Record<string, unknown>>('/admin/article-categories', { method: 'POST', body: input, auth: true });
  if (!res.ok) return { ok: false, error: res.error };
  revalidatePath('/admin/articles/categories');
  refreshPublic();
  return { ok: true, category: mapArticleCategory(res.data) };
}

export async function deleteArticleCategoryAction(id: number): Promise<{ ok: boolean; error?: string }> {
  const res = await api(`/admin/article-categories/${id}`, { method: 'DELETE', auth: true });
  if (!res.ok) return { ok: false, error: res.error };
  revalidatePath('/admin/articles/categories');
  refreshPublic();
  return { ok: true };
}

/** Upload ảnh cho bài viết (ảnh đại diện / chèn vào nội dung) — chỉ ADMIN / MANAGER. */
export async function uploadArticleImageAction(
  formData: FormData,
): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const profile = await getMyProfile();
  if (!profile || !ADMIN_ROLES.has(String(profile.role || '').toUpperCase())) {
    return { ok: false, error: 'Chỉ quản trị viên được tải ảnh bài viết.' };
  }
  const file = formData.get('file');
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: 'Chưa chọn ảnh.' };
  if (file.size > MAX_FILE_SIZE_BYTES) return { ok: false, error: 'Ảnh vượt quá 5MB.' };
  const mime = (file.type || '').toLowerCase();
  const ext = path.extname(file.name || '').toLowerCase();
  if (!ALLOWED_IMAGE_MIME.has(mime) || !ALLOWED_IMAGE_EXT.has(ext)) {
    return { ok: false, error: 'Chỉ hỗ trợ ảnh jpg, jpeg, png, webp.' };
  }
  const now = new Date();
  // R2: system_setting/articles/{YYYY}/{MM}/{file}
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const filename = `${now.getTime().toString(36)}-${randomBytes(4).toString('hex')}${ext}`;
  try {
    const { url } = await putMedia(
      R2_ROOTS.SYSTEM_SETTING,
      `articles/${now.getFullYear()}/${month}/${filename}`,
      Buffer.from(await file.arrayBuffer()),
    );
    return { ok: true, url };
  } catch (err) {
    console.error('[media] Lưu ảnh bài viết thất bại', err);
    return { ok: false, error: 'Không lưu được ảnh, vui lòng thử lại.' };
  }
}
