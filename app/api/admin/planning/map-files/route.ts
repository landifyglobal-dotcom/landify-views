import { forwardMapFileUpload } from '@/lib/server/planning-files';

/**
 * Upload file .mbtiles / .kmz lên dịch vụ quy hoạch (/v1/file-upload-planning) — chỉ ADMIN.
 * POST multipart/form-data { file, title?, year?, note?, ssn?, provinceId?, districtId?, wardId?, provinceNewId?, wardNewId? }
 * Chuyển tiếp dạng stream (server action Next 14 chặn body > 1MB, và file có thể hàng GB).
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  return forwardMapFileUpload(request);
}
