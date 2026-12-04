import { promises as fs } from 'fs';
import path from 'path';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';

/**
 * Lưu media (ảnh / video) lên Cloudflare R2 — bucket `landify-main`.
 *
 * Thư mục gốc trong bucket:
 *   - tindang/         ảnh, video của tin đăng   → tindang/{accountId}/{listingId}/{file}
 *   - system_setting/  media do hệ thống / ADMIN → system_setting/{payment-icons|promo-banners|articles}/...
 *   - data_service/    ảnh cửa hàng đối tác dịch vụ → data_service/{accountId}/{file}
 *
 * URL trả về là URL công khai: `${R2_PUBLIC_URL}/{key}` (custom domain hoặc r2.dev của bucket).
 *
 * QUY ĐỊNH: toàn bộ ảnh & video tin đăng (tindang/) LUÔN lên R2 — kể cả máy dev. Thiếu cấu hình → báo lỗi,
 * không ghi đĩa. Các thư mục khác khi dev chưa có R2 mới ghi tạm public/uploads/{key}; production luôn báo lỗi.
 */

export const R2_ROOTS = {
  TIN_DANG: 'tindang',
  SYSTEM_SETTING: 'system_setting',
  /** Ảnh cửa hàng của đối tác dịch vụ (công khai): data_service/{accountId}/{file} */
  DATA_SERVICE: 'data_service',
} as const;
export type R2Root = (typeof R2_ROOTS)[keyof typeof R2_ROOTS];

/** Thư mục bắt buộc R2 ở mọi môi trường (không có đường lưu đĩa dự phòng) */
const R2_ONLY_ROOTS: ReadonlySet<R2Root> = new Set<R2Root>([R2_ROOTS.TIN_DANG]);

const R2_MISSING_CONFIG =
  'Chưa cấu hình lưu trữ R2 (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_PUBLIC_URL).';

const CONTENT_TYPE_BY_EXT: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.m4v': 'video/x-m4v',
};

export function contentTypeFromExt(ext: string): string {
  return CONTENT_TYPE_BY_EXT[ext.toLowerCase()] || 'application/octet-stream';
}

type R2Config = {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  publicUrl: string;
  endpoint: string;
};

function readConfig(): R2Config | null {
  const accountId = (process.env.R2_ACCOUNT_ID || '').trim();
  const accessKeyId = (process.env.R2_ACCESS_KEY_ID || '').trim();
  const secretAccessKey = (process.env.R2_SECRET_ACCESS_KEY || '').trim();
  const publicUrl = (process.env.R2_PUBLIC_URL || '').trim().replace(/\/+$/, '');
  if (!accountId || !accessKeyId || !secretAccessKey || !publicUrl) return null;
  return {
    accountId,
    accessKeyId,
    secretAccessKey,
    publicUrl,
    bucket: (process.env.R2_BUCKET || 'landify-main').trim(),
    endpoint:
      (process.env.R2_ENDPOINT || '').trim().replace(/\/+$/, '') ||
      `https://${accountId}.r2.cloudflarestorage.com`,
  };
}

let cached: { client: S3Client; config: R2Config } | null = null;

function getR2(): { client: S3Client; config: R2Config } | null {
  if (cached) return cached;
  const config = readConfig();
  if (!config) return null;
  const client = new S3Client({
    region: 'auto',
    endpoint: config.endpoint,
    credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
  });
  cached = { client, config };
  return cached;
}

export function isR2Enabled(): boolean {
  return readConfig() !== null;
}

/**
 * URL có phải file do hệ thống lưu dưới thư mục `root` không — vd. chỉ nhận ảnh / video tin đăng đã tải lên
 * qua Landify, không nhận link ngoài. tindang/ chỉ nhận URL R2; thư mục khác nhận thêm /uploads khi dev.
 */
export function isStoredMediaUrl(url: string, root: R2Root): boolean {
  const u = url.trim();
  if (!u || u.includes('..')) return false;
  const publicUrl = (process.env.R2_PUBLIC_URL || '').trim().replace(/\/+$/, '');
  if (publicUrl && u.startsWith(`${publicUrl}/${root}/`)) return true;
  if (R2_ONLY_ROOTS.has(root)) return false;
  return u.startsWith(`/uploads/${root}/`);
}

/**
 * Key trong bucket của URL R2 do hệ thống lưu (vd `tindang/12/media/a.webp`); null nếu không phải URL R2 dưới `root`.
 * API Nest không nhận URL ảnh / video — gửi key này thay thế.
 */
export function storedMediaKey(url: string, root: R2Root): string | null {
  const u = String(url || '').trim();
  const publicUrl = (process.env.R2_PUBLIC_URL || '').trim().replace(/\/+$/, '');
  if (!publicUrl || u.includes('..') || !u.startsWith(`${publicUrl}/${root}/`)) return null;
  return u.slice(publicUrl.length + 1);
}

/** Chuẩn hoá key: chỉ cho ký tự an toàn, không có '..' hay '/' đầu. */
function normalizeKey(root: R2Root, subPath: string): string {
  const parts = subPath
    .replace(/\\/g, '/')
    .split('/')
    .filter(Boolean);
  if (parts.length === 0) throw new Error('Thiếu tên file media.');
  for (const p of parts) {
    if (!/^[A-Za-z0-9._-]+$/.test(p) || /^\.+$/.test(p)) {
      throw new Error(`Tên đường dẫn media không hợp lệ: ${p}`);
    }
  }
  return [root, ...parts].join('/');
}

/**
 * Ghi một file media; trả về URL để lưu DB và hiển thị.
 * @param root     thư mục gốc trong bucket (tindang | system_setting)
 * @param subPath  đường dẫn bên dưới root, gồm cả tên file (vd. `12/345/abc.webp`)
 */
export async function putMedia(
  root: R2Root,
  subPath: string,
  body: Buffer,
  contentType?: string,
): Promise<{ url: string; key: string }> {
  const key = normalizeKey(root, subPath);
  const type = contentType || contentTypeFromExt(path.extname(key));
  const r2 = getR2();

  if (r2) {
    await r2.client.send(
      new PutObjectCommand({
        Bucket: r2.config.bucket,
        Key: key,
        Body: body,
        ContentType: type,
        // Tên file luôn ngẫu nhiên → nội dung không đổi, cache lâu được
        CacheControl: 'public, max-age=31536000, immutable',
      }),
    );
    return { url: `${r2.config.publicUrl}/${key}`, key };
  }

  if (process.env.NODE_ENV === 'production' || R2_ONLY_ROOTS.has(root)) {
    throw new Error(R2_MISSING_CONFIG);
  }

  // Dev chưa có R2 (thư mục không bắt buộc R2): ghi tạm public/uploads/{key}
  const absPath = path.join(process.cwd(), 'public', 'uploads', ...key.split('/'));
  await fs.mkdir(path.dirname(absPath), { recursive: true });
  await fs.writeFile(absPath, body);
  return { url: `/uploads/${key}`, key };
}
