import { forwardArticleForm } from '@/lib/server/planning-articles';
import { NextResponse } from 'next/server';

/** Sửa bài viết quy hoạch (multipart; image tuỳ chọn) — chỉ ADMIN. */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ data: null, error: 'Mã bài viết không hợp lệ.' }, { status: 400 });
  }
  return forwardArticleForm(request, { method: 'PATCH', path: `/planning-articles/${id}`, imageRequired: false });
}
