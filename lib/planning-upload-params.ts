/**
 * Thuộc tính kèm lần upload dữ liệu địa chính — dùng chung cho form (trình duyệt) và route handler (server),
 * khớp src/file-upload-layers/upload-params.util.ts của dịch vụ quy hoạch.
 *
 *  - year: tuỳ chọn, cho .zip và .geojson / .json
 *  - levels (1–63) + central (kinh tuyến trục): BẮT BUỘC với .zip (file DGN)
 *  - central với .geojson / .json: tuỳ chọn (có thì phải hợp lệ) — lưu cùng lần upload và ghi vào từng vùng
 *  - levels: không dùng cho .geojson
 */
import type { PlanningBuildLocation } from '@/lib/planning-types';

export const UPLOAD_YEAR_MIN = 1900;
export const UPLOAD_YEAR_MAX = 2100;
export const UPLOAD_LEVEL_MIN = 1;
export const UPLOAD_LEVEL_MAX = 63;
export const UPLOAD_CENTRAL_MIN = 100;
export const UPLOAD_CENTRAL_MAX = 112;

export const UPLOAD_LEVELS = Array.from({ length: UPLOAD_LEVEL_MAX - UPLOAD_LEVEL_MIN + 1 }, (_, i) => UPLOAD_LEVEL_MIN + i);

export type UploadParamsInput = {
  /** chuỗi người dùng nhập; rỗng = không có */
  year: string;
  levels: number[];
  /** chuỗi người dùng nhập, chấp nhận dấu phẩy thập phân */
  central: string;
};

export type UploadParams = {
  year: number | null;
  levels: number[] | null;
  central: number | null;
  /** vị trí build gắn với lần upload (xã/phường mới hoặc quận/huyện cũ), tuỳ chọn — không do validateUploadParams tạo ra */
  locations?: PlanningBuildLocation[] | null;
  /** các xã/phường CŨ đã chọn (địa chỉ cũ) → cột ward_id */
  wardIds?: string[] | null;
};

export type UploadParamsCheck = { ok: true; value: UploadParams } | { ok: false; error: string };

export function isZipFileName(name: string) {
  return name.trim().toLowerCase().endsWith('.zip');
}

export function validateUploadParams(fileName: string, input: UploadParamsInput): UploadParamsCheck {
  let year: number | null = null;
  const rawYear = input.year.trim();
  if (rawYear) {
    const n = Number(rawYear);
    if (!Number.isInteger(n) || n < UPLOAD_YEAR_MIN || n > UPLOAD_YEAR_MAX) {
      return { ok: false, error: `Năm phải là số nguyên từ ${UPLOAD_YEAR_MIN} đến ${UPLOAD_YEAR_MAX}.` };
    }
    year = n;
  }

  if (!isZipFileName(fileName)) {
    // GeoJSON: kinh tuyến trục tuỳ chọn — để trống thì không lưu
    const optional = input.central.trim().replace(',', '.');
    if (!optional) return { ok: true, value: { year, levels: null, central: null } };
    const c = Number(optional);
    if (!Number.isFinite(c) || c < UPLOAD_CENTRAL_MIN || c > UPLOAD_CENTRAL_MAX) {
      return {
        ok: false,
        error: `Kinh tuyến trục phải từ ${UPLOAD_CENTRAL_MIN} đến ${UPLOAD_CENTRAL_MAX} (vd 105.00), hoặc để trống.`,
      };
    }
    return { ok: true, value: { year, levels: null, central: Math.round(c * 100) / 100 } };
  }

  const levels = Array.from(new Set(input.levels)).sort((a, b) => a - b);
  if (levels.length === 0) {
    return { ok: false, error: `File .zip cần chọn ít nhất 1 level (từ ${UPLOAD_LEVEL_MIN} đến ${UPLOAD_LEVEL_MAX}).` };
  }
  if (levels.some((l) => !Number.isInteger(l) || l < UPLOAD_LEVEL_MIN || l > UPLOAD_LEVEL_MAX)) {
    return { ok: false, error: `Level phải từ ${UPLOAD_LEVEL_MIN} đến ${UPLOAD_LEVEL_MAX}.` };
  }

  const rawCentral = input.central.trim().replace(',', '.');
  if (!rawCentral) return { ok: false, error: 'File .zip cần nhập kinh tuyến trục (central).' };
  const central = Number(rawCentral);
  if (!Number.isFinite(central) || central < UPLOAD_CENTRAL_MIN || central > UPLOAD_CENTRAL_MAX) {
    return {
      ok: false,
      error: `Kinh tuyến trục phải từ ${UPLOAD_CENTRAL_MIN} đến ${UPLOAD_CENTRAL_MAX} (vd 105.00).`,
    };
  }
  return { ok: true, value: { year, levels, central: Math.round(central * 100) / 100 } };
}

/** Ghi các thuộc tính vào multipart (bỏ field không có giá trị) */
export function appendUploadParams(fd: FormData, p: UploadParams) {
  if (p.year !== null) fd.append('year', String(p.year));
  if (p.levels?.length) fd.append('levels', p.levels.join(','));
  if (p.central !== null) fd.append('central', String(p.central));
  if (p.locations?.length) fd.append('locations', JSON.stringify(p.locations));
  if (p.wardIds?.length) fd.append('wardId', p.wardIds.join(','));
}
