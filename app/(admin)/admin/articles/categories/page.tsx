import { AdminArticleCategories } from '@/components/admin/articles/AdminArticleCategories';
import { getAdminArticleCategories } from '@/app/actions/articles.actions';

export const metadata = { title: 'Danh mục bài viết | Quản trị' };

export default async function AdminArticleCategoriesPage() {
  const categories = await getAdminArticleCategories();
  return <AdminArticleCategories categories={categories} />;
}
