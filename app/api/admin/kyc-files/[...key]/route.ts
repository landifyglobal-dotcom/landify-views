import { readKycFile } from '@/lib/server/private-storage';
import { nestJson } from '@/lib/server/nest-json';

/**
 * Xem giấy tờ riêng tư — chỉ ADMIN / MANAGER:
 *   kyc/…      CCCD / chứng chỉ của hồ sơ xác thực môi giới
 *   partner/…  giấy tờ chứng minh hoạt động của đối tác dịch vụ (ảnh hoặc PDF)
 * Quyền được xác nhận bằng cách gọi thử API quản trị của Nest trước khi đọc file.
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_request: Request, { params }: { params: { key: string[] } }) {
  const check = await nestJson<unknown>('/admin/broker-verifications?limit=1', {
    forbiddenMessage: 'Chỉ quản trị viên được xem giấy tờ xác thực.',
  });
  if (!check.ok) {
    return new Response(check.error, { status: check.status === 401 ? 401 : 403 });
  }

  const key = (params.key || []).join('/');
  const file = await readKycFile(key);
  if (!file) return new Response('Không tìm thấy file', { status: 404 });

  return new Response(new Uint8Array(file.body), {
    headers: {
      'Content-Type': file.contentType,
      'Content-Length': String(file.body.length),
      // Giấy tờ cá nhân: không cache ở trình duyệt / proxy
      'Cache-Control': 'private, no-store, max-age=0',
      'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': 'inline',
      'Referrer-Policy': 'no-referrer',
      // File do người dùng tải lên: không cho chạy script (kể cả JS trong PDF) trên origin web
      'Content-Security-Policy': "sandbox; default-src 'none'; img-src 'self'; style-src 'unsafe-inline'",
    },
  });
}
