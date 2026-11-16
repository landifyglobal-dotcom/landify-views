import { promises as fs } from 'fs';
import path from 'path';
import { randomBytes } from 'crypto';
import {
  ALLOWED_IMAGE_EXT,
  ALLOWED_IMAGE_MIME,
  MAX_FILE_SIZE_BYTES,
  MAX_IMAGES,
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

  const relDir = path.join('uploads', 'listings', String(ownerAccountId), listingId);
  const absDir = path.join(process.cwd(), 'public', relDir);
  await fs.mkdir(absDir, { recursive: true });

  const urls: string[] = [];
  for (const file of validFiles) {
    const buf = Buffer.from(await file.arrayBuffer());
    const filename = `${Date.now().toString(36)}-${randomBytes(4).toString('hex')}${extFromFile(file)}`;
    await fs.writeFile(path.join(absDir, filename), buf);
    urls.push(`/${relDir.replace(/\\/g, '/')}/${filename}`);
  }

  return { urls, error: null };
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
