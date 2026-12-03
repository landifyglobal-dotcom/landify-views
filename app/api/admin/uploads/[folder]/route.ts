import { ADMIN_IMAGE_FOLDERS, saveAdminImageFile, type AdminImageFolder } from '@/lib/listing-media.server';
import { nestJson } from '@/lib/server/nest-json';
import { NextResponse } from 'next/server';

/**
 * Upload ảnh nội bộ của ADMIN — không giới hạn dung lượng.
 * Dùng Route Handler thay cho server action (server action Next 14 chặn body > 1MB).
 * POST multipart/form-data { file } → { url, error }
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** API Nest dùng để xác thực quyền ADMIN trước khi ghi file, theo từng thư mục */
const PERMISSION_PROBE: Record<AdminImageFolder, string> = {
  'payment-icons': '/admin/payment-methods',
  'promo-banners': '/admin/topup-campaigns',
};

export async function POST(request: Request, { params }: { params: { folder: string } }) {
  const folder = params.folder as AdminImageFolder;
  if (!(ADMIN_IMAGE_FOLDERS as readonly string[]).includes(folder)) {
    return NextResponse.json({ url: null, error: 'Thư mục lưu ảnh không hợp lệ.' }, { status: 404 });
  }

  // Chỉ ADMIN: gọi thử API quản trị tương ứng trước khi đọc / ghi file
  const check = await nestJson<unknown>(PERMISSION_PROBE[folder], {
    forbiddenMessage: 'Chỉ tài khoản ADMIN được tải ảnh lên.',
  });
  if (!check.ok) {
    return NextResponse.json({ url: null, error: check.error }, { status: check.status || 403 });
  }

  let file: FormDataEntryValue | null = null;
  try {
    file = (await request.formData()).get('file');
  } catch {
    return NextResponse.json({ url: null, error: 'Không đọc được file tải lên.' }, { status: 400 });
  }
  if (!(file instanceof File)) {
    return NextResponse.json({ url: null, error: 'Chưa chọn ảnh.' }, { status: 400 });
  }

  const result = await saveAdminImageFile(file, folder);
  return NextResponse.json(result, { status: result.error ? 400 : 200 });
}
