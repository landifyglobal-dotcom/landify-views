import { AdminArticlesList } from '@/components/admin/articles/AdminArticlesList';
import { getAdminArticleCategories, getAdminArticles } from '@/app/actions/articles.actions';

export const metadata = { title: 'Bài viết | Quản trị' };

type SearchParams = { status?: string; q?: string; page?: string; categoryId?: string };

export default async function AdminArticlesPage({ searchParams }: { searchParams?: SearchParams }) {
  const allowed = ['all', 'published', 'scheduled', 'draft', 'trash'];
  const status = allowed.includes(String(searchParams?.status)) ? String(searchParams?.status) : 'all';
  const q = String(searchParams?.q || '').trim();
  const page = Math.max(1, Number(searchParams?.page) || 1);
  const categoryId = Number(searchParams?.categoryId) || undefined;
  const [data, categories] = await Promise.all([
    getAdminArticles({ status, q, page, categoryId }),
    getAdminArticleCategories(),
  ]);
  return <AdminArticlesList data={data} categories={categories} status={status} q={q} categoryId={categoryId} />;
}
