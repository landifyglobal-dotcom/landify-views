'use client';

import { IMAGE_SHRINK_THRESHOLD_BYTES, LISTING_MEDIA_UPLOAD_PATH, type ListingMediaKind } from '@/lib/listing-media';

/** Cạnh dài tối đa của ảnh sau khi thu nhỏ — đủ nét cho gallery / phóng to trên màn hình lớn */
const IMAGE_MAX_EDGE = 2048;

/**
 * Ảnh lớn (ảnh chụp điện thoại 3–12MB) → thu nhỏ còn cạnh dài 2048px, nén WebP ngay trên trình duyệt.
 * Tải nhanh hơn, không vượt giới hạn 5MB. Lỗi / trình duyệt không hỗ trợ / không nhỏ hơn → giữ file gốc.
 */
export async function shrinkImageForUpload(file: File): Promise<File> {
  if (file.size <= IMAGE_SHRINK_THRESHOLD_BYTES || typeof createImageBitmap !== 'function') return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, IMAGE_MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.85));
    if (!blob || blob.type !== 'image/webp' || blob.size >= file.size) return file;
    const base = (file.name || 'anh').replace(/\.[^.]+$/, '');
    return new File([blob], `${base}.webp`, { type: 'image/webp' });
  } catch {
    return file;
  }
}

/**
 * Tải 1 file lên /api/listings/media (XHR để báo tiến trình). Trả URL đã lưu; lỗi → throw Error(thông báo tiếng Việt).
 * `signal` huỷ được khi người dùng gỡ file đang tải.
 */
export function uploadListingMedia(
  file: File,
  kind: ListingMediaKind,
  onProgress?: (percent: number) => void,
  signal?: AbortSignal,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', LISTING_MEDIA_UPLOAD_PATH);
    xhr.responseType = 'json';
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) onProgress(Math.min(99, Math.round((e.loaded / e.total) * 100)));
    };
    xhr.onload = () => {
      const body = (xhr.response ?? {}) as { url?: string | null; error?: string | null };
      if (xhr.status >= 200 && xhr.status < 300 && body.url) {
        onProgress?.(100);
        resolve(body.url);
        return;
      }
      if (xhr.status === 413) {
        reject(new Error('File quá lớn so với giới hạn của máy chủ.'));
        return;
      }
      reject(new Error(body.error || `Tải lên thất bại (mã ${xhr.status}).`));
    };
    xhr.onerror = () => reject(new Error('Mất kết nối khi tải lên — thử lại.'));
    xhr.onabort = () => reject(new DOMException('Đã huỷ tải lên', 'AbortError'));
    signal?.addEventListener('abort', () => xhr.abort(), { once: true });

    const form = new FormData();
    form.append('file', file);
    form.append('kind', kind);
    xhr.send(form);
  });
}
