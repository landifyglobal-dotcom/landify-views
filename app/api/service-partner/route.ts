import { randomBytes } from 'crypto';
import { getMyProfile } from '@/app/actions/profile.actions';
import { PARTNER_LIMITS } from '@/lib/service-partners';
import { deleteKycFiles, savePartnerDoc, sniff } from '@/lib/server/private-storage';
import { nestJson } from '@/lib/server/nest-json';
import { putMedia, R2_ROOTS } from '@/lib/server/r2-storage';
import { NextResponse } from 'next/server';

/**
 * Đăng ký / cập nhật hồ sơ đối tác dịch vụ — multipart/form-data:
 *   profile           JSON: businessName, partnerType, description, phone, zalo, address, taxCode,
 *                     categoryIds[], wardIds[], keepStorePhotoUrls[], keepProofDocKeys[],
 *                     keepIdCardFrontKey, keepIdCardBackKey, keepLicenseKeys[]
 *   storePhotos (n)   ảnh cửa hàng mới → R2 data_service/{accountId}/ (công khai)
 *   idCardFront, idCardBack   CCCD (bắt buộc với cá nhân)      ┐
 *   licenseDocs (n)   giấy phép kinh doanh (cửa hàng / công ty)  ├ đĩa riêng partner/{accountId}/,
 *   proofDocs (n)     giấy tờ bổ sung (không bắt buộc)          ┘ chỉ admin xem
 * Chỉ lưu giấy tờ đúng loại hình đang chọn (cá nhân bỏ qua giấy phép, cửa hàng / công ty bỏ qua CCCD).
 * Route Handler thay cho server action vì ảnh / PDF thường > 1MB.
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
const str = (v: unknown) => (typeof v === 'string' && v ? v : null);
const fileOf = (v: FormDataEntryValue | null) => (v instanceof File && v.size > 0 ? v : null);

export async function POST(request: Request) {
  const profile = await getMyProfile();
  const accountId = Number(profile?.id);
  if (!profile || !(accountId > 0)) {
    return NextResponse.json({ error: 'Vui lòng đăng nhập lại.' }, { status: 401 });
  }

  let form: FormData;
  let data: Record<string, unknown>;
  try {
    form = await request.formData();
    data = JSON.parse(String(form.get('profile') || '{}')) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Không đọc được dữ liệu gửi lên.' }, { status: 400 });
  }

  const photos = form.getAll('storePhotos').filter((f): f is File => f instanceof File && f.size > 0);
  const docs = form.getAll('proofDocs').filter((f): f is File => f instanceof File && f.size > 0);
  const keepPhotos = strings(data.keepStorePhotoUrls);
  const keepDocs = strings(data.keepProofDocKeys);
  const isPersonal = data.partnerType === 'CA_NHAN';
  const idFrontFile = isPersonal ? fileOf(form.get('idCardFront')) : null;
  const idBackFile = isPersonal ? fileOf(form.get('idCardBack')) : null;
  const licenseFiles = isPersonal
    ? []
    : form.getAll('licenseDocs').filter((f): f is File => f instanceof File && f.size > 0);
  const keepLicenses = isPersonal ? [] : strings(data.keepLicenseKeys);
  if (keepLicenses.length + licenseFiles.length > PARTNER_LIMITS.LICENSE_DOCS_MAX) {
    return NextResponse.json(
      { error: `Giấy phép kinh doanh tối đa ${PARTNER_LIMITS.LICENSE_DOCS_MAX} trang.` },
      { status: 400 },
    );
  }
  if (keepPhotos.length + photos.length > PARTNER_LIMITS.STORE_PHOTOS_MAX) {
    return NextResponse.json({ error: `Tối đa ${PARTNER_LIMITS.STORE_PHOTOS_MAX} ảnh cửa hàng.` }, { status: 400 });
  }
  if (keepDocs.length + docs.length > PARTNER_LIMITS.PROOF_DOCS_MAX) {
    return NextResponse.json({ error: `Tối đa ${PARTNER_LIMITS.PROOF_DOCS_MAX} giấy tờ.` }, { status: 400 });
  }

  // Ảnh cửa hàng: kiểm tra byte đầu file trước khi đưa lên bucket công khai
  const photoUploads: Array<{ buf: Buffer; ext: string }> = [];
  for (const file of photos) {
    if (file.size > PARTNER_LIMITS.PHOTO_MAX_BYTES) {
      return NextResponse.json({ error: `Ảnh "${file.name}" vượt quá 5MB.` }, { status: 400 });
    }
    const buf = Buffer.from(await file.arrayBuffer());
    const ext = sniff(buf);
    if (!ext || ext === 'pdf') {
      return NextResponse.json({ error: `"${file.name}" không phải ảnh jpg, png hoặc webp.` }, { status: 400 });
    }
    photoUploads.push({ buf, ext });
  }

  // Mọi giấy tờ mới lưu vào đĩa riêng; lỗi giữa chừng → xoá các file vừa lưu
  const newDocKeys: string[] = [];
  const saveDoc = async (file: File): Promise<string | NextResponse> => {
    const { key, error } = await savePartnerDoc(file, accountId);
    if (error || !key) {
      await deleteKycFiles(newDocKeys);
      return NextResponse.json({ error: error || 'Không lưu được giấy tờ.' }, { status: 400 });
    }
    newDocKeys.push(key);
    return key;
  };
  let idCardFrontKey = isPersonal ? str(data.keepIdCardFrontKey) : null;
  let idCardBackKey = isPersonal ? str(data.keepIdCardBackKey) : null;
  if (idFrontFile) {
    const r = await saveDoc(idFrontFile);
    if (r instanceof NextResponse) return r;
    idCardFrontKey = r;
  }
  if (idBackFile) {
    const r = await saveDoc(idBackFile);
    if (r instanceof NextResponse) return r;
    idCardBackKey = r;
  }
  const licenseKeys = [...keepLicenses];
  for (const file of licenseFiles) {
    const r = await saveDoc(file);
    if (r instanceof NextResponse) return r;
    licenseKeys.push(r);
  }
  const proofDocKeys = [...keepDocs];
  for (const file of docs) {
    const r = await saveDoc(file);
    if (r instanceof NextResponse) return r;
    proofDocKeys.push(r);
  }

  const newPhotoUrls: string[] = [];
  try {
    for (const { buf, ext } of photoUploads) {
      const name = `${Date.now().toString(36)}-${randomBytes(6).toString('hex')}.${ext}`;
      const { url } = await putMedia(R2_ROOTS.DATA_SERVICE, `${accountId}/${name}`, buf);
      newPhotoUrls.push(url);
    }
  } catch (err) {
    console.error('[service-partner] Lưu ảnh cửa hàng thất bại', err);
    await deleteKycFiles(newDocKeys);
    return NextResponse.json({ error: 'Không lưu được ảnh cửa hàng, vui lòng thử lại.' }, { status: 500 });
  }

  const body = {
    businessName: data.businessName,
    partnerType: data.partnerType,
    description: data.description || undefined,
    phone: data.phone,
    zalo: data.zalo || undefined,
    address: data.address || undefined,
    taxCode: data.taxCode || undefined,
    categoryIds: Array.isArray(data.categoryIds) ? data.categoryIds.map(Number) : [],
    wardIds: Array.isArray(data.wardIds) ? data.wardIds.map(Number) : [],
    storePhotoUrls: [...keepPhotos, ...newPhotoUrls],
    idCardFrontKey: idCardFrontKey ?? undefined,
    idCardBackKey: idCardBackKey ?? undefined,
    licenseKeys,
    proofDocKeys,
  };
  const result = await nestJson<unknown>('/service-partners/me', { method: 'PUT', body: JSON.stringify(body) });
  if (!result.ok) {
    await deleteKycFiles(newDocKeys);
    return NextResponse.json({ error: result.error }, { status: result.status || 400 });
  }
  return NextResponse.json(result.data);
}
