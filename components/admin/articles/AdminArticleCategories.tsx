'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { deleteArticleCategoryAction, saveArticleCategoryAction } from '@/app/actions/articles.actions';
import { articleCategoryPath, type ArticleCategory } from '@/lib/articles';

const inputCls =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-100 focus:outline-none';

type Draft = { name: string; slug: string; description: string; sortOrder: string };
const EMPTY: Draft = { name: '', slug: '', description: '', sortOrder: '0' };

export function AdminArticleCategories({ categories }: { categories: ArticleCategory[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY);

  const submit = () => {
    if (!draft.name.trim()) {
      setError('Vui lòng nhập tên danh mục.');
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await saveArticleCategoryAction(editingId, {
        name: draft.name.trim(),
        ...(draft.slug.trim() ? { slug: draft.slug.trim() } : {}),
        description: draft.description.trim() || null,
        sortOrder: Number(draft.sortOrder) || 0,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setDraft(EMPTY);
      setEditingId(null);
      router.refresh();
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/admin/articles" className="text-sm font-medium text-teal-700 hover:underline">
            ← Bài viết
          </Link>
          <h1 className="mt-1 text-2xl font-semibold text-slate-900">Danh mục bài viết</h1>
          <p className="mt-1 text-sm text-slate-500">Mỗi danh mục có trang riêng tại /tin-tuc/danh-muc/… — tốt cho SEO theo chủ đề.</p>
        </div>
      </div>

      {error ? <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p> : null}

      <div className="grid gap-5 lg:grid-cols-[340px_minmax(0,1fr)]">
        <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:self-start">
          <h2 className="text-sm font-semibold text-slate-800">{editingId ? 'Sửa danh mục' : 'Thêm danh mục mới'}</h2>
          <label className="block text-sm">
            <span className="font-medium text-slate-700">Tên</span>
            <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} maxLength={120} className={`${inputCls} mt-1`} />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-slate-700">Đường dẫn (slug)</span>
            <input
              value={draft.slug}
              onChange={(e) => setDraft({ ...draft, slug: e.target.value })}
              placeholder="Tự tạo từ tên nếu để trống"
              maxLength={140}
              className={`${inputCls} mt-1 font-mono text-xs`}
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-slate-700">Mô tả (hiện ở trang danh mục & meta description)</span>
            <textarea
              value={draft.description}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              rows={3}
              maxLength={2000}
              className={`${inputCls} mt-1`}
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-slate-700">Thứ tự</span>
            <input
              type="number"
              value={draft.sortOrder}
              onChange={(e) => setDraft({ ...draft, sortOrder: e.target.value })}
              className={`${inputCls} mt-1 w-28`}
            />
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={pending}
              onClick={submit}
              className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              {editingId ? 'Lưu thay đổi' : 'Thêm danh mục'}
            </button>
            {editingId ? (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setDraft(EMPTY);
                }}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Huỷ
              </button>
            ) : null}
          </div>
        </section>

        <div className={`overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm ${pending ? 'opacity-60' : ''}`}>
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold tracking-wide text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3">Tên</th>
                <th className="px-4 py-3">Slug</th>
                <th className="px-4 py-3 text-center">Bài đã đăng</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {categories.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                    Chưa có danh mục.
                  </td>
                </tr>
              ) : null}
              {categories.map((c) => (
                <tr key={c.id} className="align-top">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{c.name}</p>
                    {c.description ? <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">{c.description}</p> : null}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">{c.slug}</td>
                  <td className="px-4 py-3 text-center tabular-nums text-slate-700">{c.articleCount ?? 0}</td>
                  <td className="px-4 py-3 text-right text-xs whitespace-nowrap">
                    <a href={articleCategoryPath(c.slug)} target="_blank" rel="noreferrer" className="mr-3 font-semibold text-slate-600 hover:underline">
                      Xem
                    </a>
                    <button
                      type="button"
                      className="mr-3 font-semibold text-teal-700 hover:underline"
                      onClick={() => {
                        setEditingId(c.id);
                        setDraft({ name: c.name, slug: c.slug, description: c.description ?? '', sortOrder: String(c.sortOrder) });
                      }}
                    >
                      Sửa
                    </button>
                    <button
                      type="button"
                      className="font-semibold text-rose-600 hover:underline"
                      onClick={() => {
                        if (!window.confirm(`Xoá danh mục "${c.name}"? Bài viết thuộc danh mục sẽ chuyển thành "Không phân loại".`)) return;
                        startTransition(async () => {
                          const res = await deleteArticleCategoryAction(c.id);
                          if (!res.ok) setError(res.error || 'Không xoá được');
                          router.refresh();
                        });
                      }}
                    >
                      Xoá
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
