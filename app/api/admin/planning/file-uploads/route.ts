import { requirePlanningAdmin } from '@/lib/server/planning-admin';
import { PLANNING_UPLOAD_EXTENSIONS, uploadPlanningFile } from '@/lib/server/planning-upload';
import { parseBuildLocations } from '@/lib/planning-build';
import { validateUploadParams } from '@/lib/planning-upload-params';
import { NextResponse } from 'next/server';

/**
 * Upload .zip (nhiều .dgn) / .geojson / .json lên dịch vụ quy hoạch — chỉ ADMIN.
 * Dùng Route Handler (server action Next 14 chặn body > 1MB).
 * POST multipart/form-data { file, year?, levels? ("1,5,63"), central? } → { data, error }
 * levels + central bắt buộc với .zip; year tuỳ chọn.
 * wardId? = các xã/phường cũ, cách nhau dấu phẩy (cột ward_id); locations? = JSON mảng vị trí build gắn với lần upload (xã/phường mới hoặc quận/huyện cũ).
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  // Chỉ ADMIN — dịch vụ quy hoạch không xác thực nên quyền được chặn ở đây, trước khi đọc file
  const admin = await requirePlanningAdmin();
  if (!admin.ok) {
    return NextResponse.json({ data: null, error: admin.error }, { status: admin.status });
  }

  let file: FormDataEntryValue | null = null;
  let form: FormData;
  try {
    form = await request.formData();
    file = form.get('file');
  } catch {
    return NextResponse.json({ data: null, error: 'Không đọc được file tải lên.' }, { status: 400 });
  }
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ data: null, error: 'Chưa chọn file.' }, { status: 400 });
  }
  const lower = file.name.toLowerCase();
  if (!PLANNING_UPLOAD_EXTENSIONS.some((ext) => lower.endsWith(ext))) {
    return NextResponse.json(
      { data: null, error: 'Chỉ nhận file .zip, .geojson hoặc .json.' },
      { status: 400 },
    );
  }

  // year (tuỳ chọn) · levels + central (bắt buộc với .zip) — kiểm tra lại ở server, không tin dữ liệu từ trình duyệt
  const strField = (k: string) => (typeof form.get(k) === 'string' ? (form.get(k) as string) : '');
  const levels = strField('levels')
    .split(/[\s,;]+/)
    .filter(Boolean)
    .map(Number);
  const check = validateUploadParams(file.name, { year: strField('year'), levels, central: strField('central') });
  if (!check.ok) {
    return NextResponse.json({ data: null, error: check.error }, { status: 400 });
  }

  const locations = parseBuildLocations(strField('locations'));
  if (!locations.ok) {
    return NextResponse.json({ data: null, error: locations.error }, { status: 400 });
  }

  const wardIds = strField('wardId').split(',').map((x) => x.trim()).filter(Boolean);
  if (wardIds.some((x) => !/^[A-Za-z0-9_-]{1,32}$/.test(x))) {
    return NextResponse.json({ data: null, error: 'Mã xã/phường không hợp lệ.' }, { status: 400 });
  }

  const res = await uploadPlanningFile(file, {
    ...check.value,
    locations: locations.value,
    wardIds,
  });
  if (!res.ok) {
    return NextResponse.json({ data: null, error: res.error }, { status: res.status || 502 });
  }
  return NextResponse.json({ data: res.data, error: null });
}
