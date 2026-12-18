import { forwardArticleForm } from '@/lib/server/planning-articles';

/** Tạo bài viết quy hoạch (multipart: image + các trường) — chỉ ADMIN. */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  return forwardArticleForm(request, { method: 'POST', path: '/planning-articles', imageRequired: true });
}
