import { notFound } from 'next/navigation';
import { ArticleEditor } from '@/components/admin/articles/ArticleEditor';
import { getAdminArticle, getAdminArticleCategories } from '@/app/actions/articles.actions';
import { siteUrl } from '@/lib/articles';

export const metadata = { title: 'Sửa bài viết | Quản trị' };

export default async function AdminEditArticlePage({ params }: { params: { id: string } }) {
  const [article, categories] = await Promise.all([getAdminArticle(params.id), getAdminArticleCategories()]);
  if (!article) notFound();
  return <ArticleEditor key={article.id} article={article} categories={categories} siteUrl={siteUrl()} />;
}
