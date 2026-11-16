import type { Metadata } from 'next';
import { ArticleListing } from '@/components/articles/ArticleListing';
import { NewsShell } from '@/components/articles/NewsShell';
import { getPublicArticleCategories, getPublicArticles } from '@/app/actions/articles.actions';
import { BRAND_NAME } from '@/lib/brand';
import { siteUrl } from '@/lib/articles';

type PageProps = { searchParams?: { page?: string } };

/** 1 bài lớn + lưới 12 bài */
const ARTICLES_PER_PAGE = 13;

const DESCRIPTION =
  'Kinh nghiệm thuê trọ, giá phòng trọ và thị trường cho thuê tại Cần Thơ — cẩm nang từ Landify Nest giúp bạn tìm trọ gần, ở an tâm.';

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const page = Math.max(1, Number(searchParams?.page) || 1);
  const title = page > 1 ? `Tin tức & cẩm nang thuê trọ — Trang ${page} | ${BRAND_NAME}` : `Tin tức & cẩm nang thuê trọ Cần Thơ | ${BRAND_NAME}`;
  return {
    title,
    description: DESCRIPTION,
    alternates: { canonical: `${siteUrl()}${page > 1 ? `/tin-tuc?page=${page}` : '/tin-tuc'}` },
    openGraph: { title, description: DESCRIPTION, type: 'website', url: '/tin-tuc' },
  };
}

export default async function NewsPage({ searchParams }: PageProps) {
  const page = Math.max(1, Number(searchParams?.page) || 1);
  const [list, categories] = await Promise.all([
    getPublicArticles({ page, limit: ARTICLES_PER_PAGE }),
    getPublicArticleCategories(),
  ]);
  return (
    <NewsShell>
      <ArticleListing
        eyebrow="Tin tức & cẩm nang"
        title="Tìm trọ thông minh hơn"
        description={DESCRIPTION}
        categories={categories.filter((c) => (c.articleCount ?? 0) > 0)}
        items={list.items}
        page={list.page}
        totalPages={list.totalPages}
        basePath="/tin-tuc"
      />
    </NewsShell>
  );
}
