import { promises as fs } from 'fs';
import path from 'path';
import { randomBytes } from 'crypto';

/**
 * Lưu file NHẠY CẢM trên đĩa server — KHÔNG nằm trong public/, không lên R2.
 * Chỉ đọc lại qua route có kiểm quyền admin (/api/admin/kyc-files/...).
 *   kyc/{accountId}/…      CCCD, chứng chỉ hành nghề môi giới (chỉ ảnh)
 *   partner/{accountId}/…  giấy tờ chứng minh hoạt động của đối tác dịch vụ (ảnh hoặc PDF)
 *
 * Thư mục gốc: PRIVATE_STORAGE_DIR (mặc định <project>/storage/private).
 * Khi chạy nhiều máy chủ / deploy xoá đĩa: trỏ PRIVATE_STORAGE_DIR vào ổ dùng chung có sao lưu.
 */
export const KYC_MAX_BYTES = 8 * 1024 * 1024;
export const PARTNER_DOC_MAX_BYTES = 10 * 1024 * 1024;

export type PrivatePrefix = 'kyc' | 'partner';

const PRIVATE_KEY_RE = /^(kyc|partner)\/(\d+)\/[a-z0-9-]{8,80}\.(jpe?g|png|webp|pdf)$/;

const CONTENT_TYPE: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  pdf: 'application/pdf',
};

function storageRoot() {
  const configured = (process.env.PRIVATE_STORAGE_DIR || '').trim();
  return path.resolve(configured || path.join(process.cwd(), 'storage', 'private'));
}

/** Đoán định dạng từ byte đầu file — không tin đuôi / MIME trình duyệt gửi lên. */
export function sniff(buf: Buffer): 'jpg' | 'png' | 'webp' | 'pdf' | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return 'png';
  }
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  if (buf.length >= 5 && buf.subarray(0, 5).toString('ascii') === '%PDF-') return 'pdf';
  return null;
}

function absPathOfKey(key: string): string | null {
  if (!PRIVATE_KEY_RE.test(key)) return null;
  // PDF chỉ hợp lệ trong partner/
  if (key.endsWith('.pdf') && !key.startsWith('partner/')) return null;
  const root = storageRoot();
  const abs = path.resolve(root, ...key.split('/'));
  return abs.startsWith(root + path.sep) ? abs : null;
}

/** Lưu 1 file riêng tư; trả về khoá `{prefix}/{accountId}/{tên}.{đuôi}`. */
export async function savePrivateFile(
  file: File,
  accountId: number,
  opts: { prefix: PrivatePrefix; maxBytes: number; allowPdf: boolean },
): Promise<{ key: string | null; error: string | null }> {
  if (!file || typeof file !== 'object' || !('size' in file) || file.size <= 0) {
    return { key: null, error: 'Chưa chọn file.' };
  }
  if (file.size > opts.maxBytes) {
    return { key: null, error: `"${file.name}" vượt quá ${Math.round(opts.maxBytes / 1024 / 1024)}MB.` };
  }
  const id = Math.trunc(Number(accountId));
  if (!Number.isInteger(id) || id < 1) return { key: null, error: 'Thiếu tài khoản.' };

  const buf = Buffer.from(await file.arrayBuffer());
  const ext = sniff(buf);
  if (!ext || (ext === 'pdf' && !opts.allowPdf)) {
    return {
      key: null,
      error: `"${file.name}" không phải ${opts.allowPdf ? 'ảnh jpg / png / webp hoặc PDF' : 'ảnh jpg, png hoặc webp'}.`,
    };
  }

  const key = `${opts.prefix}/${id}/${Date.now().toString(36)}-${randomBytes(8).toString('hex')}.${ext}`;
  const abs = absPathOfKey(key);
  if (!abs) return { key: null, error: 'Không tạo được tên file.' };
  await fs.mkdir(path.dirname(abs), { recursive: true, mode: 0o700 });
  await fs.writeFile(abs, buf, { mode: 0o600 });
  return { key, error: null };
}

/** Ảnh CCCD / chứng chỉ môi giới (kyc/…) */
export function saveKycImage(file: File, accountId: number) {
  return savePrivateFile(file, accountId, { prefix: 'kyc', maxBytes: KYC_MAX_BYTES, allowPdf: false });
}

/** Giấy tờ chứng minh hoạt động của đối tác (partner/…), nhận ảnh hoặc PDF */
export function savePartnerDoc(file: File, accountId: number) {
  return savePrivateFile(file, accountId, { prefix: 'partner', maxBytes: PARTNER_DOC_MAX_BYTES, allowPdf: true });
}

export async function readKycFile(key: string): Promise<{ body: Buffer; contentType: string } | null> {
  const abs = absPathOfKey(key);
  if (!abs) return null;
  try {
    const body = await fs.readFile(abs);
    const ext = key.slice(key.lastIndexOf('.') + 1);
    return { body, contentType: CONTENT_TYPE[ext] || 'application/octet-stream' };
  } catch {
    return null;
  }
}

/** Xoá các file vừa lưu khi nộp hồ sơ thất bại (bỏ qua lỗi). */
export async function deleteKycFiles(keys: Array<string | null | undefined>) {
  await Promise.all(
    keys.map(async (key) => {
      const abs = key ? absPathOfKey(key) : null;
      if (abs) await fs.unlink(abs).catch(() => undefined);
    }),
  );
}
