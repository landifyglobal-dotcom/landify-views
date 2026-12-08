import { randomBytes } from 'crypto';
import { NextResponse } from 'next/server';
import { getMyProfile } from '@/app/actions/profile.actions';
import { CHECKIN_LIMITS, type VerifyLocationResult } from '@/lib/location-checkin';
import { nestJson } from '@/lib/server/nest-json';
import { putMedia, R2_ROOTS } from '@/lib/server/r2-storage';

/**
 * Xác thực có mặt tại phòng — multipart/form-data:
 *   lat, lng, accuracy, timestamp (Unix ms), altitude?, speed?, heading?, proofImage (ảnh chụp trực tiếp, đã nén)
 *
 * Ảnh lên R2 (tindang/{accountId}/{listingId}/checkin/…) — quy định media tin đăng chỉ lưu R2, không lưu đĩa.
 * Sau đó gửi JSON (key ảnh + toạ độ) tới Nest qua nestFetch (ký HMAC máy chủ → máy chủ): Nest chỉ nhận
 * check-in đã ký, nên curl / Postman cầm JWT không gửi thẳng toạ độ được. IP / quốc gia Cloudflare của trình
 * duyệt được chuyển tiếp để Nest đối chiếu.
 * Route Handler thay server action vì server action Next 14 chặn body > 1MB.
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const IMAGE_TYPES: Array<{ mime: string; ext: string; magic: (b: Buffer) => boolean }> = [
  { mime: 'image/jpeg', ext: 'jpg', magic: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mime: 'image/png', ext: 'png', magic: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { mime: 'image/webp', ext: 'webp', magic: (b) => b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP' },
];

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

function numberField(form: FormData, name: string): number | null {
  const raw = form.get(name);
  if (typeof raw !== 'string' || raw.trim() === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

export async function POST(request: Request, { params }: { params: { id: string } }) {
  const listingId = String(params.id ?? '').trim();
  if (!/^\d{1,18}$/.test(listingId)) return fail('Mã tin không hợp lệ.');

  const profile = await getMyProfile();
  const accountId = Number(profile?.id);
  if (!profile || !(accountId > 0)) return fail('Vui lòng đăng nhập lại.', 401);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail('Không đọc được dữ liệu gửi lên.');
  }

  const lat = numberField(form, 'lat');
  const lng = numberField(form, 'lng');
  const accuracy = numberField(form, 'accuracy');
  const timestamp = numberField(form, 'timestamp');
  if (lat == null || lng == null || accuracy == null || timestamp == null) {
    return fail('Thiếu toạ độ GPS — hãy cho phép truy cập vị trí rồi thử lại.');
  }
  // Kiểm tra rẻ trước khi tải ảnh (Nest kiểm lại đầy đủ)
  if (accuracy > CHECKIN_LIMITS.MAX_ACCURACY_M) {
    return fail(`Tín hiệu GPS yếu (sai số ${Math.round(accuracy)} m > ${CHECKIN_LIMITS.MAX_ACCURACY_M} m).`);
  }
  if (Date.now() - timestamp > CHECKIN_LIMITS.MAX_FIX_AGE_MS) {
    return fail('Toạ độ đã cũ (lấy quá 60 giây). Hãy lấy lại vị trí rồi gửi ngay.');
  }

  const file = form.get('proofImage');
  if (!(file instanceof File) || file.size === 0) return fail('Hãy chụp một ảnh tại phòng.');
  if (file.size > CHECKIN_LIMITS.PROOF_MAX_BYTES) return fail('Ảnh quá lớn (tối đa 5MB).');
  const buf = Buffer.from(await file.arrayBuffer());
  const type = IMAGE_TYPES.find((t) => t.magic(buf));
  if (!type) return fail('Ảnh phải là JPG, PNG hoặc WebP.');

  let key: string;
  try {
    const name = `${Date.now()}-${randomBytes(6).toString('hex')}.${type.ext}`;
    ({ key } = await putMedia(R2_ROOTS.TIN_DANG, `${accountId}/${listingId}/checkin/${name}`, buf, type.mime));
  } catch (err) {
    return fail((err as Error)?.message || 'Không tải được ảnh lên kho lưu trữ.', 500);
  }

  // Chuyển tiếp thông tin mạng của trình duyệt (Cloudflare gắn vào request tới Next)
  const forward: Record<string, string> = {};
  for (const h of ['cf-connecting-ip', 'cf-ipcountry', 'cf-ipcity']) {
    const v = request.headers.get(h);
    if (v) forward[h] = v.slice(0, 120);
  }
  const ua = request.headers.get('user-agent');
  if (ua) forward['x-client-user-agent'] = ua.slice(0, 400);

  const result = await nestJson<VerifyLocationResult>(`/listings/${listingId}/verify-location`, {
    method: 'POST',
    headers: forward,
    body: JSON.stringify({
      lat,
      lng,
      accuracy,
      timestamp,
      altitude: numberField(form, 'altitude'),
      speed: numberField(form, 'speed'),
      heading: numberField(form, 'heading'),
      proofKey: key,
    }),
  });
  if (!result.ok) {
    const payload = (result.payload ?? {}) as { code?: string; lockedUntil?: string | null };
    return NextResponse.json(
      { error: result.error, code: payload.code ?? null, lockedUntil: payload.lockedUntil ?? null },
      { status: result.status || 400 },
    );
  }
  return NextResponse.json(result.data);
}
