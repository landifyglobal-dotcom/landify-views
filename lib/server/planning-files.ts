import type { PlanningMapFile } from '@/lib/planning-files';
import { requirePlanningAdmin } from '@/lib/server/planning-admin';
import { planningFetch } from '@/lib/server/planning-fetch';
import { NextResponse } from 'next/server';

/** File mbtiles có thể rất lớn (vài GB): cho phép tải lâu */
const UPLOAD_TIMEOUT_MS = 60 * 60_000;

/**
 * Chuyển nguyên request upload (multipart) sang dịch vụ quy hoạch DƯỚI DẠNG STREAM — không nạp cả file vào bộ nhớ Next.
 * Chỉ ADMIN (kiểm tra trước khi đọc body). Dịch vụ quy hoạch kiểm tra đuôi file, nội dung, dung lượng và các field.
 */
export async function forwardMapFileUpload(request: Request) {
  const fail = (error: string, status: number) => NextResponse.json({ data: null, error }, { status });

  const admin = await requirePlanningAdmin();
  if (!admin.ok) return fail(admin.error, admin.status);

  const contentType = request.headers.get('content-type') ?? '';
  if (!contentType.toLowerCase().startsWith('multipart/form-data') || !request.body) {
    return fail('Yêu cầu tải lên không hợp lệ.', 400);
  }
  const headers: Record<string, string> = { 'Content-Type': contentType };
  const length = request.headers.get('content-length');
  if (length) headers['Content-Length'] = length;

  const res = await planningFetch<{ data?: PlanningMapFile }>('/file-upload-planning', {
    method: 'POST',
    headers,
    body: request.body,
    // Node fetch bắt buộc khai báo khi body là stream
    duplex: 'half',
    timeoutMs: UPLOAD_TIMEOUT_MS,
  } as Parameters<typeof planningFetch>[1]);
  if (!res.ok) return fail(res.error, res.status || 502);
  const data = (res.data as { data?: PlanningMapFile } | null)?.data;
  if (!data) return fail('Dịch vụ quy hoạch trả dữ liệu không hợp lệ.', 502);
  return NextResponse.json({ data, error: null });
}
