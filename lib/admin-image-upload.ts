'use client';

/** Thư mục ảnh nội bộ — khớp ADMIN_IMAGE_FOLDERS (lib/listing-media.server.ts) */
export type AdminImageUploadFolder = 'payment-icons' | 'promo-banners';

/**
 * Tải ảnh nội bộ (ADMIN) lên /api/admin/uploads/[folder] — không giới hạn dung lượng.
 * Dùng XMLHttpRequest để báo tiến độ (%) khi file lớn.
 */
export function uploadAdminImage(
  folder: AdminImageUploadFolder,
  file: File,
  onProgress?: (percent: number) => void,
): Promise<{ url: string | null; error: string | null }> {
  return new Promise((resolve) => {
    const fd = new FormData();
    fd.set('file', file);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `/api/admin/uploads/${folder}`);
    xhr.responseType = 'json';
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      const body = (xhr.response ?? null) as { url?: string | null; error?: string | null } | null;
      if (xhr.status >= 200 && xhr.status < 300 && body?.url) {
        resolve({ url: body.url, error: null });
        return;
      }
      if (xhr.status === 413) {
        resolve({ url: null, error: 'Máy chủ từ chối file quá lớn (413) — kiểm tra giới hạn upload của proxy / nginx.' });
        return;
      }
      resolve({ url: null, error: body?.error || `Tải ảnh thất bại (${xhr.status || 'mất kết nối'}).` });
    };
    xhr.onerror = () => resolve({ url: null, error: 'Mất kết nối khi tải ảnh, vui lòng thử lại.' });
    xhr.send(fd);
  });
}
