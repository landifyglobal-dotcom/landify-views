import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArticleListing } from '@/components/articles/ArticleListing';
import { NewsShell } from '@/components/articles/NewsShell';
import { getPublicArticleCategories, getPublicArticles } from '@/app/actions/articles.actions';
import { BRAND_NAME } from '@/lib/brand';
import { articleCategoryPath, siteUrl } from '@/lib/articles';

type PageProps = { params: { slug: string }; searchParams?: { page?: string } };

const PER_PAGE = 13;

async function findCategory(slug: string) {
  const categories = await getPublicArticleCategories();
  return { categories, category: categories.find((c) => c.slug === slug) ?? null };
}

export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
  const { category } = await findCategory(params.slug);
  if (!category) notFound(); // 404 thật (trước khi stream)
  const page = Math.max(1, Number(searchParams?.page) || 1);
  const title = `${category.name}${page > 1 ? ` — Trang ${page}` : ''} | ${BRAND_NAME}`;
  const description =
    category.description || `Bài viết chủ đề ${category.name} — cẩm nang thuê trọ Cần Thơ từ ${BRAND_NAME}.`;
  const path = articleCategoryPath(category.slug);
  return {
    title,
    description,
    alternates: { canonical: `${siteUrl()}${page > 1 ? `${path}?page=${page}` : path}` },
    // Danh mục chưa có bài → không index (tránh trang mỏng)
    ...(category.articleCount ? {} : { robots: { index: false, follow: true } }),
    openGraph: { title, description, type: 'website', url: path },
  };
}

export default async function ArticleCategoryPage({ params, searchParams }: PageProps) {
  const { categories, category } = await findCategory(params.slug);
  if (!category) notFound();
  const page = Math.max(1, Number(searchParams?.page) || 1);
  const list = await getPublicArticles({ category: category.slug, page, limit: PER_PAGE });
  return (
    <NewsShell>
      <ArticleListing
        eyebrow="Chủ đề"
        title={category.name}
        description={category.description || `Các bài viết về ${category.name.toLowerCase()}.`}
        categories={categories.filter((c) => (c.articleCount ?? 0) > 0 || c.slug === category.slug)}
        activeCategory={category.slug}
        items={list.items}
        page={list.page}
        totalPages={list.totalPages}
        basePath={articleCategoryPath(category.slug)}
      />
    </NewsShell>
  );
}
