import { planningFetch, type PlanningResult } from '@/lib/server/planning-fetch';
import type { PlanningFileUploadResult } from '@/lib/planning-types';
import { appendUploadParams, type UploadParams } from '@/lib/planning-upload-params';

export const PLANNING_UPLOAD_EXTENSIONS = ['.zip', '.geojson', '.json'] as const;

/**
 * Chuyển file lên /file-upload-layers của dịch vụ quy hoạch (multipart, field "file").
 * Hàm này KHÔNG kiểm tra quyền — chỉ gọi sau khi `requirePlanningAdmin()` đã qua (xem route file-uploads).
 */
export async function uploadPlanningFile(
  file: File,
  params?: UploadParams,
): Promise<PlanningResult<PlanningFileUploadResult>> {
  const fd = new FormData();
  fd.append('file', file, file.name);
  if (params) appendUploadParams(fd, params);

  const res = await planningFetch<{ success?: boolean; data?: PlanningFileUploadResult }>(
    '/file-upload-layers',
    { method: 'POST', body: fd, timeoutMs: 5 * 60_000 },
  );
  if (!res.ok) return res;
  if (!res.data?.data) {
    return { ok: false, status: 502, error: 'Dịch vụ quy hoạch trả dữ liệu không hợp lệ.' };
  }
  return { ok: true, data: res.data.data };
}
