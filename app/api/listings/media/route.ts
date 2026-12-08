import { getMyProfile } from '@/app/actions/profile.actions';
import type { ListingMediaKind } from '@/lib/listing-media';
import { saveListingMediaFile } from '@/lib/listing-media.server';
import { NextResponse } from 'next/server';

/**
 * Tải 1 file media của tin đăng (ảnh hoặc video) — người đăng đã đăng nhập.
 * Dùng Route Handler thay cho server action: server action Next 14 chặn body > 1MB (ảnh điện thoại, video).
 * Next chỉ chuyển tiếp file cho API Nest (lưu tạm → đẩy R2), không ghi R2 trực tiếp.
 * POST multipart/form-data { file, kind: 'image' | 'video' } → { url, key, error }
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const profile = await getMyProfile();
  if (!profile?.id) {
    return NextResponse.json({ url: null, error: 'Vui lòng đăng nhập để tải ảnh / video.' }, { status: 401 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ url: null, error: 'Không đọc được file tải lên.' }, { status: 400 });
  }
  const file = form.get('file');
  const kind: ListingMediaKind = form.get('kind') === 'video' ? 'video' : 'image';
  if (!(file instanceof File)) {
    return NextResponse.json({ url: null, error: 'Chưa chọn file.' }, { status: 400 });
  }

  const result = await saveListingMediaFile(file, kind);
  return NextResponse.json(result, { status: result.error ? 400 : 200 });
}
