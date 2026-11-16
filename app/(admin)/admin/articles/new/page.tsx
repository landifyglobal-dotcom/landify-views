import { ArticleEditor } from '@/components/admin/articles/ArticleEditor';
import { getAdminArticleCategories } from '@/app/actions/articles.actions';
import { siteUrl } from '@/lib/articles';

export const metadata = { title: 'Viết bài mới | Quản trị' };

export default async function AdminNewArticlePage() {
  const categories = await getAdminArticleCategories();
  return <ArticleEditor article={null} categories={categories} siteUrl={siteUrl()} />;
}
