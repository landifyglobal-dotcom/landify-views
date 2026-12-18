import { getPlanningApiBaseUrl } from '@/lib/planning-api';
import { requirePlanningAdmin } from '@/lib/server/planning-admin';
import { NextResponse } from 'next/server';

/** Ảnh bài viết quy hoạch — chỉ ADMIN (dịch vụ quy hoạch không xác thực nên quyền chặn ở đây). */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_request: Request, { params }: { params: { id: string } }) {
  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) return new NextResponse(null, { status: 400 });
  const admin = await requirePlanningAdmin();
  if (!admin.ok) return new NextResponse(null, { status: admin.status });
  const base = getPlanningApiBaseUrl();
  if (!base) return new NextResponse(null, { status: 503 });

  try {
    const res = await fetch(`${base}/planning-articles/${id}/image`, { cache: 'no-store', signal: AbortSignal.timeout(15_000) });
    if (!res.ok || !res.body) return new NextResponse(null, { status: res.status === 404 ? 404 : 502 });
    return new NextResponse(res.body, {
      headers: {
        'Content-Type': res.headers.get('content-type') ?? 'application/octet-stream',
        'Cache-Control': 'private, max-age=300',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return new NextResponse(null, { status: 502 });
  }
}
