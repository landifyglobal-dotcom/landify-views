import Link from 'next/link';
import { ArticleCard } from '@/components/articles/ArticleCard';
import { articleCategoryPath, type ArticleCategory, type ArticleSummary } from '@/lib/articles';

/** Khối danh sách bài: tiêu đề, chip danh mục, lưới bài, phân trang bằng link thật (Google lần được). */
export function ArticleListing({
  eyebrow,
  title,
  description,
  categories,
  activeCategory,
  items,
  page,
  totalPages,
  basePath,
}: {
  eyebrow: string;
  title: string;
  description: string;
  categories: ArticleCategory[];
  activeCategory?: string;
  items: ArticleSummary[];
  page: number;
  totalPages: number;
  basePath: string;
}) {
  const pageHref = (p: number) => (p <= 1 ? basePath : `${basePath}?page=${p}`);
  const [lead, ...rest] = items;
  const showLead = Boolean(lead);

  return (
    <main>
      <section className="border-b border-teal-100 bg-gradient-to-b from-white to-[#F0FDFA]/60">
        <div className="mx-auto max-w-6xl px-4 py-9 sm:px-6 sm:py-12 lg:px-8">
          <p className="text-xs font-bold tracking-[0.18em] text-[#F59E0B] uppercase">{eyebrow}</p>
          <h1 className="mt-2 font-display text-3xl font-extrabold tracking-[-0.03em] text-[#115E59] sm:text-4xl">{title}</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600 sm:text-[15px]">{description}</p>

          {categories.length ? (
            <nav className="mt-6 -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" aria-label="Danh mục bài viết">
              <Link
                href="/tin-tuc"
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
                  !activeCategory ? 'bg-[#0F766E] text-white' : 'border border-slate-200 bg-white text-slate-700 hover:border-teal-300'
                }`}
                aria-current={!activeCategory ? 'page' : undefined}
              >
                Tất cả
              </Link>
              {categories.map((c) => (
                <Link
                  key={c.id}
                  href={articleCategoryPath(c.slug)}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
                    activeCategory === c.slug
                      ? 'bg-[#0F766E] text-white'
                      : 'border border-slate-200 bg-white text-slate-700 hover:border-teal-300'
                  }`}
                  aria-current={activeCategory === c.slug ? 'page' : undefined}
                >
                  {c.name}
                  {c.articleCount ? <span className="ml-1 opacity-60">{c.articleCount}</span> : null}
                </Link>
              ))}
            </nav>
          ) : null}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        {items.length === 0 ? (
          <div className="mx-auto max-w-lg rounded-3xl border border-slate-200/80 bg-white p-8 text-center shadow-[0_10px_30px_rgba(17,94,89,0.05)]">
            <h2 className="font-display text-xl font-bold text-[#115E59]">Chưa có bài viết</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-500">
              Nội dung đang được cập nhật. Trong lúc chờ, bạn có thể tìm phòng trên bản đồ hoặc xem tin đăng mới nhất.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Link href="/maps" className="rounded-xl bg-[#0F766E] px-5 py-2.5 text-sm font-semibold text-white">
                Mở bản đồ
              </Link>
              <Link href="/tin-dang-tro" className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700">
                Xem tin đăng
              </Link>
            </div>
          </div>
        ) : (
          <>
            {showLead ? (
              <div className="mb-6">
                <ArticleCard article={lead} large />
              </div>
            ) : null}
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {(showLead ? rest : items).map((a) => (
                <ArticleCard key={a.id} article={a} />
              ))}
            </div>
          </>
        )}

        {totalPages > 1 ? (
          <nav className="mt-10 flex flex-wrap items-center justify-center gap-1.5" aria-label="Phân trang">
            {page > 1 ? (
              <Link href={pageHref(page - 1)} rel="prev" className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:border-teal-300">
                ← Trước
              </Link>
            ) : null}
            {Array.from({ length: totalPages }, (_, i) => i + 1)
              .filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
              .map((p, idx, arr) => (
                <span key={p} className="flex items-center gap-1.5">
                  {idx > 0 && p - arr[idx - 1] > 1 ? <span className="px-1 text-slate-400">…</span> : null}
                  <Link
                    href={pageHref(p)}
                    aria-current={p === page ? 'page' : undefined}
                    className={`inline-flex h-9 min-w-9 items-center justify-center rounded-lg px-2 text-sm font-semibold ${
                      p === page ? 'bg-[#0F766E] text-white' : 'border border-slate-200 bg-white text-slate-700 hover:border-teal-300'
                    }`}
                  >
                    {p}
                  </Link>
                </span>
              ))}
            {page < totalPages ? (
              <Link href={pageHref(page + 1)} rel="next" className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:border-teal-300">
                Sau →
              </Link>
            ) : null}
          </nav>
        ) : null}
      </section>
    </main>
  );
}
