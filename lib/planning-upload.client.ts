import type { PlanningFileUploadResult } from '@/lib/planning-types';
import { appendUploadParams, type UploadParams } from '@/lib/planning-upload-params';

/** POST multipart lên /api/admin/planning/file-uploads bằng XHR để có tiến độ tải lên (chạy ở trình duyệt). */
export function postPlanningFile(file: File, onProgress: (pct: number) => void, params?: UploadParams) {
  return new Promise<{ data: PlanningFileUploadResult | null; error: string | null }>((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/admin/planning/file-uploads');
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onerror = () => resolve({ data: null, error: 'Mất kết nối khi tải lên.' });
    xhr.ontimeout = () => resolve({ data: null, error: 'Tải lên quá lâu.' });
    xhr.onload = () => {
      try {
        const body = JSON.parse(xhr.responseText) as {
          data: PlanningFileUploadResult | null;
          error: string | null;
        };
        resolve(
          xhr.status >= 200 && xhr.status < 300
            ? body
            : { data: null, error: body.error ?? `Lỗi ${xhr.status}` },
        );
      } catch {
        resolve({ data: null, error: `Máy chủ trả lỗi ${xhr.status}.` });
      }
    };
    const fd = new FormData();
    fd.append('file', file, file.name);
    if (params) appendUploadParams(fd, params);
    xhr.send(fd);
  });
}
