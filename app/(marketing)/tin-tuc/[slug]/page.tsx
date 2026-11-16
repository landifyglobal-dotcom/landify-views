import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArticleCard } from '@/components/articles/ArticleCard';
import { NewsShell } from '@/components/articles/NewsShell';
import { getPublicArticle } from '@/app/actions/articles.actions';
import { BRAND_NAME, BRAND_OG_IMAGE } from '@/lib/brand';
import {
  ARTICLE_TITLE_SUFFIX,
  articleCategoryPath,
  articlePath,
  autoDescription,
  formatArticleDate,
  siteUrl,
} from '@/lib/articles';
import { renderMarkdown } from '@/lib/markdown';

type PageProps = { params: { slug: string } };

function absolute(url: string) {
  return /^https?:\/\//i.test(url) ? url : `${siteUrl()}${url.startsWith('/') ? '' : '/'}${url}`;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const article = await getPublicArticle(params.slug);
  // notFound() ở đây (trước khi stream) → trả đúng HTTP 404 dù route có loading.tsx
  if (!article) notFound();

  const title = `${article.seoTitle || article.title}${ARTICLE_TITLE_SUFFIX}`;
  const description = article.seoDescription || autoDescription(article);
  const canonical = absolute(article.canonicalUrl || articlePath(article.slug));
  const image = article.ogImage || article.coverImage || BRAND_OG_IMAGE;
  return {
    title,
    description,
    alternates: { canonical },
    ...(article.noindex ? { robots: { index: false, follow: true } } : {}),
    keywords: [article.focusKeyword, ...article.tags].filter(Boolean) as string[],
    authors: article.authorName ? [{ name: article.authorName }] : undefined,
    openGraph: {
      type: 'article',
      title,
      description,
      url: articlePath(article.slug),
      siteName: BRAND_NAME,
      locale: 'vi_VN',
      publishedTime: article.publishedAt ?? undefined,
      modifiedTime: article.updatedAt ?? undefined,
      section: article.category?.name,
      tags: article.tags,
      images: [{ url: image, alt: article.coverAlt || article.title }],
    },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  };
}

export default async function ArticlePage({ params }: PageProps) {
  const article = await getPublicArticle(params.slug, { countView: true });
  if (!article) notFound();

  let siteHost: string | undefined;
  try {
    siteHost = new URL(siteUrl()).host;
  } catch {
    siteHost = undefined;
  }
  const md = renderMarkdown(article.content, { siteHost });
  const url = absolute(articlePath(article.slug));
  const image = absolute(article.ogImage || article.coverImage || BRAND_OG_IMAGE);
  const toc = md.headings.filter((h) => h.level === 2);

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: article.title,
      description: article.seoDescription || autoDescription(article),
      image: [image],
      datePublished: article.publishedAt,
      dateModified: article.updatedAt || article.publishedAt,
      author: { '@type': 'Person', name: article.authorName || BRAND_NAME },
      publisher: {
        '@type': 'Organization',
        name: BRAND_NAME,
        logo: { '@type': 'ImageObject', url: absolute('/assets/png/icon-tile-512.png') },
      },
      mainEntityOfPage: { '@type': 'WebPage', '@id': url },
      ...(article.category ? { articleSection: article.category.name } : {}),
      ...(article.tags.length ? { keywords: article.tags.join(', ') } : {}),
      wordCount: md.text.split(/\s+/).filter(Boolean).length,
      inLanguage: 'vi-VN',
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: absolute('/') },
        { '@type': 'ListItem', position: 2, name: 'Tin tức', item: absolute('/tin-tuc') },
        ...(article.category
          ? [{ '@type': 'ListItem', position: 3, name: article.category.name, item: absolute(articleCategoryPath(article.category.slug)) }]
          : []),
        { '@type': 'ListItem', position: article.category ? 4 : 3, name: article.title, item: url },
      ],
    },
  ];

  return (
    <NewsShell>
      <script
        type="application/ld+json"
        // JSON.stringify + thoát "<" để không thể đóng thẻ script
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <main className="pb-14">
        <article>
          <header className="border-b border-teal-100 bg-gradient-to-b from-white to-[#F0FDFA]/50">
            <div className="mx-auto max-w-3xl px-4 pt-6 pb-8 sm:px-6 sm:pt-8">
              <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                <Link href="/" className="hover:text-[#0F766E]">
                  Trang chủ
                </Link>
                <span aria-hidden>›</span>
                <Link href="/tin-tuc" className="hover:text-[#0F766E]">
                  Tin tức
                </Link>
                {article.category ? (
                  <>
                    <span aria-hidden>›</span>
                    <Link href={articleCategoryPath(article.category.slug)} className="font-semibold text-[#0F766E] hover:underline">
                      {article.category.name}
                    </Link>
                  </>
                ) : null}
              </nav>
              <h1 className="mt-4 font-display text-3xl leading-tight font-extrabold tracking-[-0.03em] text-[#115E59] sm:text-[2.6rem]">
                {article.title}
              </h1>
              {article.excerpt ? <p className="mt-4 text-[17px] leading-relaxed text-slate-600">{article.excerpt}</p> : null}
              <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-500">
                <span className="inline-flex items-center gap-2">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#0F766E] text-xs font-bold text-white">
                    {(article.authorName || BRAND_NAME).trim().charAt(0).toUpperCase()}
                  </span>
                  <span className="font-semibold text-slate-700">{article.authorName || BRAND_NAME}</span>
                </span>
                <span aria-hidden>·</span>
                <time dateTime={article.publishedAt ?? undefined}>{formatArticleDate(article.publishedAt)}</time>
                <span aria-hidden>·</span>
                <span>{article.readingMinutes} phút đọc</span>
              </div>
            </div>
          </header>

          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            {article.coverImage ? (
              <figure className="-mt-px pt-6">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={article.coverImage}
                  alt={article.coverAlt || article.title}
                  className="aspect-[1200/630] w-full rounded-3xl object-cover shadow-[0_14px_40px_rgba(15,23,42,0.12)]"
                  fetchPriority="high"
                />
              </figure>
            ) : null}

            {toc.length >= 3 ? (
              <nav aria-label="Mục lục" className="mt-8 rounded-2xl border border-teal-100 bg-[#F0FDFA] p-5">
                <p className="text-xs font-bold tracking-[0.16em] text-[#115E59] uppercase">Nội dung bài viết</p>
                <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm marker:text-[#F59E0B]">
                  {toc.map((h) => (
                    <li key={h.id}>
                      <a href={`#${h.id}`} className="text-slate-700 hover:text-[#0F766E]">
                        {h.text}
                      </a>
                    </li>
                  ))}
                </ol>
              </nav>
            ) : null}

            <div className="article-content mt-8" dangerouslySetInnerHTML={{ __html: md.html }} />

            {article.tags.length ? (
              <div className="mt-10 flex flex-wrap gap-2">
                {article.tags.map((t) => (
                  <span key={t} className="rounded-full border border-teal-100 bg-white px-3 py-1 text-xs font-medium text-[#115E59]">
                    #{t}
                  </span>
                ))}
              </div>
            ) : null}

            <aside className="mt-10 overflow-hidden rounded-3xl bg-gradient-to-br from-[#115E59] to-[#0F766E] p-6 text-white sm:p-8">
              <p className="text-xs font-bold tracking-[0.16em] text-[#FBBF24] uppercase">Landify Nest</p>
              <p className="mt-2 font-display text-xl font-bold sm:text-2xl">Tìm phòng trọ Cần Thơ ngay trên bản đồ</p>
              <p className="mt-2 text-sm text-teal-50/85">Tin có vị trí thật, lọc theo bán kính, giá và tiện nghi.</p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Link href="/maps" className="rounded-xl bg-[#F59E0B] px-5 py-2.5 text-sm font-bold text-slate-900">
                  Mở bản đồ
                </Link>
                <Link href="/tin-dang-tro" className="rounded-xl bg-white/15 px-5 py-2.5 text-sm font-semibold text-white ring-1 ring-white/25">
                  Xem tin đăng
                </Link>
              </div>
            </aside>
          </div>
        </article>

        {article.related.length ? (
          <section className="mx-auto mt-14 max-w-6xl px-4 sm:px-6 lg:px-8" aria-labelledby="related-heading">
            <h2 id="related-heading" className="font-display text-2xl font-bold tracking-[-0.02em] text-[#115E59]">
              Bài viết liên quan
            </h2>
            <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {article.related.map((a) => (
                <ArticleCard key={a.id} article={a} />
              ))}
            </div>
          </section>
        ) : null}
      </main>
    </NewsShell>
  );
}
