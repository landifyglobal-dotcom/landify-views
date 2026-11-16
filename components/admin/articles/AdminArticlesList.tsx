'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import {
  deleteArticleAction,
  setArticleStatusAction,
  type AdminArticleListResult,
} from '@/app/actions/articles.actions';
import {
  ARTICLE_STATUS_META,
  analyzeArticleSeo,
  articlePath,
  displayStatus,
  formatArticleDate,
  type ArticleCategory,
} from '@/lib/articles';

const TABS = [
  { key: 'all', label: 'Tất cả' },
  { key: 'published', label: 'Đã xuất bản' },
  { key: 'scheduled', label: 'Hẹn giờ' },
  { key: 'draft', label: 'Nháp' },
  { key: 'trash', label: 'Thùng rác' },
] as const;

function buildHref(params: Record<string, string | number | undefined>) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '' && v !== 'all') qs.set(k, String(v));
  const s = qs.toString();
  return `/admin/articles${s ? `?${s}` : ''}`;
}

const SEO_DOT = { good: 'bg-emerald-500', ok: 'bg-amber-400', bad: 'bg-rose-500' } as const;

export function AdminArticlesList({
  data,
  categories,
  status,
  q,
  categoryId,
}: {
  data: AdminArticleListResult;
  categories: ArticleCategory[];
  status: string;
  q: string;
  categoryId?: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(data.error);
  const [search, setSearch] = useState(q);

  const run = (task: () => Promise<{ ok: boolean; error?: string }>) => {
    setError(null);
    startTransition(async () => {
      const res = await task();
      if (!res.ok) setError(res.error || 'Thao tác thất bại');
      router.refresh();
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Bài viết</h1>
          <p className="mt-1 text-sm text-slate-500">Tin tức &amp; cẩm nang hiển thị tại /tin-tuc — hỗ trợ SEO cho website.</p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/admin/articles/categories"
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Danh mục
          </Link>
          <Link
            href="/admin/articles/new"
            className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
          >
            + Viết bài mới
          </Link>
        </div>
      </div>

      {/* Tab trạng thái kiểu WordPress */}
      <div className="flex flex-wrap items-center gap-x-1 gap-y-2 text-sm">
        {TABS.map((tab, i) => {
          const active = status === tab.key;
          const count = data.counts[tab.key as keyof typeof data.counts] ?? 0;
          return (
            <span key={tab.key} className="inline-flex items-center">
              {i > 0 ? <span className="mx-1.5 text-slate-300">|</span> : null}
              <Link
                href={buildHref({ status: tab.key, q, categoryId })}
                className={active ? 'font-semibold text-slate-900' : 'text-teal-700 hover:underline'}
              >
                {tab.label} <span className="text-slate-400">({count})</span>
              </Link>
            </span>
          );
        })}
      </div>

      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          router.push(buildHref({ status, q: search.trim(), categoryId }));
        }}
      >
        <select
          defaultValue={categoryId ?? ''}
          onChange={(e) => router.push(buildHref({ status, q, categoryId: e.target.value || undefined }))}
          className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-sm"
          aria-label="Lọc theo danh mục"
        >
          <option value="">Tất cả danh mục</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm theo tiêu đề / slug…"
          className="h-9 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm sm:max-w-xs"
        />
        <button type="submit" className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50">
          Tìm bài viết
        </button>
      </form>

      {error ? (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>
      ) : null}

      <div className={`overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm ${pending ? 'opacity-60' : ''}`}>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold tracking-wide text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3">Tiêu đề</th>
                <th className="px-4 py-3">Danh mục</th>
                <th className="px-4 py-3">Tác giả</th>
                <th className="px-4 py-3 text-center">SEO</th>
                <th className="px-4 py-3">Ngày</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                    {status === 'trash' ? 'Thùng rác trống.' : 'Chưa có bài viết nào.'}{' '}
                    {status !== 'trash' ? (
                      <Link href="/admin/articles/new" className="font-semibold text-teal-700 hover:underline">
                        Viết bài đầu tiên →
                      </Link>
                    ) : null}
                  </td>
                </tr>
              ) : null}
              {data.items.map((a) => {
                const ds = displayStatus(a);
                const seo = analyzeArticleSeo(a);
                return (
                  <tr key={a.id} className="group align-top hover:bg-slate-50/70">
                    <td className="max-w-[420px] px-4 py-3">
                      <Link href={`/admin/articles/${a.id}`} className="font-semibold text-slate-900 hover:text-teal-700">
                        {a.title || '(Không có tiêu đề)'}
                      </Link>
                      {ds !== 'published' ? (
                        <span className={`ml-2 inline-flex rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${ARTICLE_STATUS_META[ds].cls}`}>
                          {ARTICLE_STATUS_META[ds].label}
                        </span>
                      ) : null}
                      {a.isFeatured ? <span className="ml-1.5 text-[11px] font-semibold text-amber-600">★ Nổi bật</span> : null}
                      <p className="mt-0.5 truncate font-mono text-[11px] text-slate-400">/tin-tuc/{a.slug}</p>
                      {/* Thao tác hàng — hiện khi rê chuột (luôn hiện trên màn hình cảm ứng) */}
                      <div className="mt-1 flex flex-wrap gap-x-2 text-xs opacity-100 transition md:opacity-0 md:group-hover:opacity-100">
                        {a.status !== 'trash' ? (
                          <>
                            <Link href={`/admin/articles/${a.id}`} className="text-teal-700 hover:underline">
                              Sửa
                            </Link>
                            {ds === 'published' ? (
                              <a href={articlePath(a.slug)} target="_blank" rel="noreferrer" className="text-teal-700 hover:underline">
                                Xem
                              </a>
                            ) : null}
                            <button
                              type="button"
                              className="text-rose-600 hover:underline"
                              onClick={() => run(() => setArticleStatusAction(a.id, 'trash'))}
                            >
                              Bỏ vào thùng rác
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              className="text-teal-700 hover:underline"
                              onClick={() => run(() => setArticleStatusAction(a.id, 'draft'))}
                            >
                              Khôi phục
                            </button>
                            <button
                              type="button"
                              className="text-rose-600 hover:underline"
                              onClick={() => {
                                if (window.confirm(`Xoá vĩnh viễn "${a.title}"? Không thể hoàn tác.`)) {
                                  run(() => deleteArticleAction(a.id));
                                }
                              }}
                            >
                              Xoá vĩnh viễn
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{a.category?.name ?? '—'}</td>
                    <td className="px-4 py-3 text-slate-600">{a.authorName ?? '—'}</td>
                    <td className="px-4 py-3 text-center">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600" title={`Điểm SEO ${seo.score}/100`}>
                        <span className={`h-2.5 w-2.5 rounded-full ${SEO_DOT[seo.level]}`} aria-hidden />
                        {seo.score}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap text-slate-500">
                      <span className="block font-medium text-slate-700">
                        {ds === 'scheduled' ? 'Hẹn giờ' : ds === 'published' ? 'Đã xuất bản' : 'Sửa lần cuối'}
                      </span>
                      {formatArticleDate(ds === 'draft' || ds === 'trash' ? a.updatedAt : a.publishedAt, true)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {data.totalPages > 1 ? (
        <div className="flex items-center justify-end gap-2 text-sm">
          <span className="text-slate-500">
            Trang {data.page}/{data.totalPages} · {data.total} bài
          </span>
          {data.page > 1 ? (
            <Link href={buildHref({ status, q, categoryId, page: data.page - 1 })} className="rounded-md border border-slate-300 bg-white px-2.5 py-1 hover:bg-slate-50">
              ‹
            </Link>
          ) : null}
          {data.page < data.totalPages ? (
            <Link href={buildHref({ status, q, categoryId, page: data.page + 1 })} className="rounded-md border border-slate-300 bg-white px-2.5 py-1 hover:bg-slate-50">
              ›
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
