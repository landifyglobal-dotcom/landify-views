import { getMyProfile } from '@/app/actions/profile.actions';
import { deleteKycFiles, saveKycImage } from '@/lib/server/private-storage';
import { nestJson } from '@/lib/server/nest-json';
import { NextResponse } from 'next/server';

/**
 * Nộp hồ sơ xác thực (Môi giới hoặc Chủ nhà) — multipart/form-data:
 *   targetRole ('moi_gioi' mặc định | 'chu_nha'), requestedLevel (1|2, chủ nhà luôn 1),
 *   idFullName, idNumber, idFront, idBack (file),
 *   Môi giới cấp 2: certificateNumber, certificateIssuedDate, certificateIssuedBy, certificate (file)
 *   Chủ nhà: propertyAddress, propertyDoc (file giấy tờ đất / giấy chứng nhận kinh doanh, BẮT BUỘC)
 *   note
 * Ảnh lưu đĩa riêng (lib/server/private-storage.ts), rồi gửi khoá file sang Nest.
 * Route Handler thay cho server action vì ảnh chụp CCCD thường > 1MB.
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const TEXT_FIELDS = [
  'idFullName',
  'idNumber',
  'certificateNumber',
  'certificateIssuedDate',
  'certificateIssuedBy',
  'propertyAddress',
  'note',
] as const;

const FILE_FIELDS = [
  ['idFront', 'idFrontKey'],
  ['idBack', 'idBackKey'],
  ['certificate', 'certificateKey'],
  ['propertyDoc', 'propertyDocKey'],
] as const;

export async function POST(request: Request) {
  const profile = await getMyProfile();
  const accountId = Number(profile?.id);
  if (!profile || !(accountId > 0)) {
    return NextResponse.json({ error: 'Vui lòng đăng nhập lại.' }, { status: 401 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: 'Không đọc được dữ liệu gửi lên.' }, { status: 400 });
  }

  const targetRole = form.get('targetRole') === 'chu_nha' ? 'chu_nha' : 'moi_gioi';
  const body: Record<string, unknown> = {
    targetRole,
    requestedLevel: targetRole === 'moi_gioi' && Number(form.get('requestedLevel')) === 2 ? 2 : 1,
  };
  for (const field of TEXT_FIELDS) {
    const v = form.get(field);
    if (typeof v === 'string' && v.trim()) body[field] = v.trim();
  }

  const saved: string[] = [];
  for (const [fileField, keyField] of FILE_FIELDS) {
    const file = form.get(fileField);
    if (!(file instanceof File) || file.size === 0) continue;
    const { key, error } = await saveKycImage(file, accountId);
    if (error || !key) {
      await deleteKycFiles(saved);
      return NextResponse.json({ error: error || 'Không lưu được ảnh.' }, { status: 400 });
    }
    saved.push(key);
    body[keyField] = key;
  }

  const result = await nestJson<unknown>('/broker-verification', {
    method: 'POST',
    body: JSON.stringify(body),
  });
  if (!result.ok) {
    await deleteKycFiles(saved);
    return NextResponse.json({ error: result.error }, { status: result.status || 400 });
  }
  return NextResponse.json({ request: result.data });
}
