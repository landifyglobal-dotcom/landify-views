import Link from 'next/link';
import { articleCategoryPath, articlePath, formatArticleDate, type ArticleSummary } from '@/lib/articles';

export function ArticleCard({ article, large = false }: { article: ArticleSummary; large?: boolean }) {
  const href = articlePath(article.slug);
  return (
    <article
      className={`group flex overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_2px_14px_rgba(15,23,42,0.04)] transition hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-[0_12px_28px_rgba(15,118,110,0.12)] ${
        large ? 'flex-col md:flex-row' : 'flex-col'
      }`}
    >
      <Link
        href={href}
        className={`relative block shrink-0 overflow-hidden bg-[#F0FDFA] ${large ? 'aspect-[16/9] md:aspect-auto md:w-[55%]' : 'aspect-[16/9]'}`}
        tabIndex={-1}
        aria-hidden
      >
        {article.coverImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={article.coverImage}
            alt={article.coverAlt || article.title}
            loading={large ? 'eager' : 'lazy'}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <span className="flex h-full w-full items-center justify-center text-sm font-semibold text-teal-700/50">Landify Nest</span>
        )}
        {article.isFeatured ? (
          <span className="absolute top-3 left-3 rounded-full bg-[#F59E0B] px-2.5 py-1 text-[11px] font-bold text-slate-900">Nổi bật</span>
        ) : null}
      </Link>
      <div className={`flex min-w-0 flex-1 flex-col ${large ? 'p-5 sm:p-7' : 'p-4 sm:p-5'}`}>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
          {article.category ? (
            <Link href={articleCategoryPath(article.category.slug)} className="font-semibold text-[#0F766E] hover:underline">
              {article.category.name}
            </Link>
          ) : null}
          {article.category ? <span aria-hidden>·</span> : null}
          <time dateTime={article.publishedAt ?? undefined}>{formatArticleDate(article.publishedAt)}</time>
          <span aria-hidden>·</span>
          <span>{article.readingMinutes} phút đọc</span>
        </div>
        <h2
          className={`mt-2 font-display font-bold tracking-[-0.02em] text-slate-900 group-hover:text-[#115E59] ${
            large ? 'text-2xl sm:text-3xl' : 'text-lg leading-snug'
          }`}
        >
          <Link href={href}>{article.title}</Link>
        </h2>
        {article.excerpt ? (
          <p className={`mt-2 text-sm leading-relaxed text-slate-600 ${large ? 'line-clamp-4' : 'line-clamp-3'}`}>{article.excerpt}</p>
        ) : null}
        <span className="mt-auto pt-4 text-sm font-semibold text-[#0F766E]">
          <Link href={href}>Đọc tiếp →</Link>
        </span>
      </div>
    </article>
  );
}
