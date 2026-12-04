import { promises as fs } from 'fs';
import path from 'path';
import { randomBytes } from 'crypto';
import { putMedia, R2_ROOTS } from '@/lib/server/r2-storage';
import {
  ALLOWED_IMAGE_EXT,
  ALLOWED_IMAGE_MIME,
  ALLOWED_VIDEO_EXT,
  ALLOWED_VIDEO_MIME,
  MAX_FILE_SIZE_BYTES,
  MAX_IMAGES,
  MAX_VIDEO_SIZE_BYTES,
  type ListingMediaKind,
} from '@/lib/listing-media';

function extFromFile(file: File) {
  const fromName = path.extname(file.name || '').toLowerCase();
  if (ALLOWED_IMAGE_EXT.has(fromName)) return fromName;
  if (file.type === 'image/png') return '.png';
  if (file.type === 'image/webp') return '.webp';
  return '.jpg';
}

export async function saveListingImageFiles(
  files: File[],
  ownerAccountId: number,
  listingId: string,
): Promise<{ urls: string[]; error: string | null }> {
  const validFiles = files.filter((f) => f && typeof f === 'object' && 'size' in f && f.size > 0);
  if (validFiles.length === 0) return { urls: [], error: null };

  if (validFiles.length > MAX_IMAGES) {
    return { urls: [], error: `Tối đa ${MAX_IMAGES} ảnh mỗi tin.` };
  }

  for (const file of validFiles) {
    if (file.size > MAX_FILE_SIZE_BYTES) {
      return { urls: [], error: `Ảnh "${file.name}" vượt quá 5MB.` };
    }
    const mime = (file.type || '').toLowerCase();
    const ext = path.extname(file.name || '').toLowerCase();
    if (!ALLOWED_IMAGE_MIME.has(mime) && !ALLOWED_IMAGE_EXT.has(ext)) {
      return {
        urls: [],
        error: `Định dạng không hỗ trợ: ${file.name}. Dùng jpg, jpeg, png, webp.`,
      };
    }
  }

  // R2: tindang/{accountId}/{listingId}/{file}
  const urls: string[] = [];
  try {
    for (const file of validFiles) {
      const buf = Buffer.from(await file.arrayBuffer());
      const filename = `${Date.now().toString(36)}-${randomBytes(4).toString('hex')}${extFromFile(file)}`;
      const { url } = await putMedia(
        R2_ROOTS.TIN_DANG,
        `${Math.trunc(Number(ownerAccountId))}/${listingId}/${filename}`,
        buf,
      );
      urls.push(url);
    }
  } catch (err) {
    console.error('[media] Lưu ảnh tin đăng thất bại', err);
    return { urls: [], error: 'Không lưu được ảnh, vui lòng thử lại.' };
  }

  return { urls, error: null };
}

/**
 * Lưu 1 file media tin đăng (ảnh hoặc video) — gọi từ Route Handler /api/listings/media, mỗi file 1 request.
 * R2: tindang/{accountId}/media/{file}. Kiểm cả MIME lẫn đuôi file.
 */
export async function saveListingMediaFile(
  file: File,
  kind: ListingMediaKind,
  ownerAccountId: number,
): Promise<{ url: string | null; error: string | null }> {
  if (!file || typeof file !== 'object' || !('size' in file) || file.size <= 0) {
    return { url: null, error: 'Chưa chọn file.' };
  }
  const accountId = Math.trunc(Number(ownerAccountId));
  if (!Number.isInteger(accountId) || accountId < 1) return { url: null, error: 'Thiếu tài khoản.' };

  const mime = (file.type || '').toLowerCase();
  const ext = path.extname(file.name || '').toLowerCase();
  let saveExt: string;
  if (kind === 'video') {
    if (file.size > MAX_VIDEO_SIZE_BYTES) {
      return { url: null, error: `Video vượt quá ${Math.round(MAX_VIDEO_SIZE_BYTES / 1024 / 1024)}MB.` };
    }
    if (!ALLOWED_VIDEO_EXT.has(ext) || (mime && !ALLOWED_VIDEO_MIME.has(mime))) {
      return { url: null, error: 'Định dạng video không hỗ trợ. Dùng mp4, webm, mov.' };
    }
    saveExt = ext;
  } else {
    if (file.size > MAX_FILE_SIZE_BYTES) {
      return { url: null, error: `Ảnh "${file.name}" vượt quá 5MB.` };
    }
    if (!ALLOWED_IMAGE_MIME.has(mime) && !ALLOWED_IMAGE_EXT.has(ext)) {
      return { url: null, error: `Định dạng không hỗ trợ: ${file.name}. Dùng jpg, jpeg, png, webp.` };
    }
    saveExt = extFromFile(file);
  }

  const filename = `${Date.now().toString(36)}-${randomBytes(6).toString('hex')}${saveExt}`;
  try {
    const buf = Buffer.from(await file.arrayBuffer());
    const { url } = await putMedia(R2_ROOTS.TIN_DANG, `${accountId}/media/${filename}`, buf);
    return { url, error: null };
  } catch (err) {
    console.error(`[media] Lưu ${kind === 'video' ? 'video' : 'ảnh'} tin đăng thất bại`, err);
    return { url: null, error: 'Không lưu được file, vui lòng thử lại.' };
  }
}

/** Ảnh đại diện tài khoản — lưu local dưới public/uploads/avatars/{accountId}/ */
export async function saveAvatarImageFile(
  file: File,
  accountId: number,
): Promise<{ url: string | null; error: string | null }> {
  if (!file || typeof file !== 'object' || !('size' in file) || file.size <= 0) {
    return { url: null, error: null };
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return { url: null, error: 'Ảnh đại diện vượt quá 5MB.' };
  }
  const mime = (file.type || '').toLowerCase();
  const ext = path.extname(file.name || '').toLowerCase();
  if (!ALLOWED_IMAGE_MIME.has(mime) && !ALLOWED_IMAGE_EXT.has(ext)) {
    return {
      url: null,
      error: 'Định dạng không hỗ trợ. Dùng jpg, jpeg, png, webp.',
    };
  }

  const relDir = path.join('uploads', 'avatars', String(accountId));
  const absDir = path.join(process.cwd(), 'public', relDir);
  await fs.mkdir(absDir, { recursive: true });

  const filename = `avatar-${Date.now().toString(36)}-${randomBytes(4).toString('hex')}${extFromFile(file)}`;
  const buf = Buffer.from(await file.arrayBuffer());
  await fs.writeFile(path.join(absDir, filename), buf);
  return { url: `/${relDir.replace(/\\/g, '/')}/${filename}`, error: null };
}

/** Ảnh người dùng gửi qua server action (biên lai) — dưới giới hạn body mặc định 1MB của Next 14. */
export const PAYMENT_IMAGE_MAX_BYTES = 1_000_000;

/** Thư mục ảnh do ADMIN tải lên (upload nội bộ) — R2: system_setting/{folder}/ */
export const ADMIN_IMAGE_FOLDERS = ['payment-icons', 'promo-banners'] as const;
export type AdminImageFolder = (typeof ADMIN_IMAGE_FOLDERS)[number];

/**
 * Upload nội bộ của ADMIN (icon ngân hàng, banner khuyến mãi…) — KHÔNG giới hạn dung lượng.
 * Gọi qua Route Handler /api/admin/uploads/[folder] (không qua server action vì body tối đa 1MB).
 * Vẫn bắt buộc đúng MIME + đuôi ảnh (jpg, jpeg, png, webp; không nhận SVG).
 */
export async function saveAdminImageFile(
  file: File,
  folder: AdminImageFolder,
): Promise<{ url: string | null; error: string | null }> {
  if (!file || typeof file !== 'object' || !('size' in file) || file.size <= 0) {
    return { url: null, error: 'Chưa chọn ảnh.' };
  }
  if (!(ADMIN_IMAGE_FOLDERS as readonly string[]).includes(folder)) {
    return { url: null, error: 'Thư mục lưu ảnh không hợp lệ.' };
  }
  const mime = (file.type || '').toLowerCase();
  const ext = path.extname(file.name || '').toLowerCase();
  if (!ALLOWED_IMAGE_MIME.has(mime) || !ALLOWED_IMAGE_EXT.has(ext)) {
    return { url: null, error: 'Định dạng không hỗ trợ. Dùng jpg, jpeg, png, webp.' };
  }

  const filename = `${Date.now().toString(36)}-${randomBytes(6).toString('hex')}${extFromFile(file)}`;
  const buf = Buffer.from(await file.arrayBuffer());
  try {
    const { url } = await putMedia(R2_ROOTS.SYSTEM_SETTING, `${folder}/${filename}`, buf);
    return { url, error: null };
  } catch (err) {
    console.error('[media] Lưu ảnh hệ thống thất bại', err);
    return { url: null, error: 'Không lưu được ảnh, vui lòng thử lại.' };
  }
}

/** Ảnh biên lai chuyển khoản (yêu cầu kiểm tra nạp LAND) — public/uploads/topup-proofs/{accountId}/ */
export async function saveTopupProofFile(
  file: File,
  accountId: number,
): Promise<{ url: string | null; error: string | null }> {
  if (!file || typeof file !== 'object' || !('size' in file) || file.size <= 0) {
    return { url: null, error: 'Chưa chọn ảnh.' };
  }
  if (file.size > PAYMENT_IMAGE_MAX_BYTES) {
    return { url: null, error: 'Ảnh vượt quá 1MB.' };
  }
  const mime = (file.type || '').toLowerCase();
  const ext = path.extname(file.name || '').toLowerCase();
  if (!ALLOWED_IMAGE_MIME.has(mime) || !ALLOWED_IMAGE_EXT.has(ext)) {
    return { url: null, error: 'Định dạng không hỗ trợ. Dùng jpg, jpeg, png, webp.' };
  }
  const safeId = Math.trunc(Number(accountId));
  if (!Number.isInteger(safeId) || safeId < 1) return { url: null, error: 'Thiếu tài khoản.' };

  const relDir = path.join('uploads', 'topup-proofs', String(safeId));
  const absDir = path.join(process.cwd(), 'public', relDir);
  await fs.mkdir(absDir, { recursive: true });

  const filename = `${Date.now().toString(36)}-${randomBytes(6).toString('hex')}${extFromFile(file)}`;
  const buf = Buffer.from(await file.arrayBuffer());
  await fs.writeFile(path.join(absDir, filename), buf);
  return { url: `/${relDir.replace(/\\/g, '/')}/${filename}`, error: null };
}
