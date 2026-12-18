'use client';

import {
  UPLOAD_CENTRAL_MAX,
  UPLOAD_CENTRAL_MIN,
  UPLOAD_LEVEL_MAX,
  UPLOAD_LEVEL_MIN,
  UPLOAD_LEVELS,
  UPLOAD_YEAR_MAX,
  UPLOAD_YEAR_MIN,
} from '@/lib/planning-upload-params';

const field =
  'h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-[#115E59] focus:ring-2 focus:ring-[#115E59]/15 disabled:bg-slate-50 disabled:text-slate-400';

/**
 * Thuộc tính của lần upload: năm (tuỳ chọn) · kinh tuyến trục (bắt buộc với .zip, tuỳ chọn với GeoJSON) · với file .zip thêm level 1–63.
 * Dùng ở modal upload dữ liệu địa chính và trang quản lý file uploads.
 */
export function UploadParamsFields({
  isZip,
  hasFile,
  year,
  onYear,
  levels,
  onLevels,
  central,
  onCentral,
  defaultCentral,
  onResetCentral,
  disabled,
  error,
}: {
  isZip: boolean;
  hasFile: boolean;
  year: string;
  onYear: (v: string) => void;
  levels: Set<number>;
  onLevels: (next: Set<number>) => void;
  central: string;
  /** gọi khi NGƯỜI DÙNG sửa kinh tuyến trục (không gọi khi tự điền) */
  onCentral: (v: string) => void;
  /** giá trị mặc định theo tỉnh/thành đang chọn (địa chỉ cũ/mới), vd "105.00"; không có = không gợi ý */
  defaultCentral?: string | null;
  /** đặt lại kinh tuyến trục về giá trị mặc định */
  onResetCentral?: () => void;
  disabled: boolean;
  /** lỗi kiểm tra hiện tại (null = hợp lệ / chưa chọn file) */
  error: string | null;
}) {
  const toggle = (n: number) => {
    const next = new Set(levels);
    if (next.has(n)) next.delete(n);
    else next.add(n);
    onLevels(next);
  };

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block space-y-1.5">
          <span className="text-xs font-semibold text-slate-600">
            Năm <span className="font-normal text-slate-400">(không bắt buộc)</span>
          </span>
          <input
            type="number"
            inputMode="numeric"
            min={UPLOAD_YEAR_MIN}
            max={UPLOAD_YEAR_MAX}
            step={1}
            value={year}
            disabled={disabled}
            onChange={(e) => onYear(e.target.value)}
            placeholder={`vd ${new Date().getFullYear()}`}
            className={field}
          />
        </label>

        <label className="block space-y-1.5">
          <span className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-600">
            <span>
              Kinh tuyến trục (central){isZip ? ' *' : ''}
              {isZip ? null : <span className="font-normal text-slate-400"> (không bắt buộc)</span>}
            </span>
            {defaultCentral && central.trim() !== defaultCentral && onResetCentral ? (
              <button
                type="button"
                disabled={disabled}
                onClick={onResetCentral}
                title={`Đặt lại về giá trị mặc định của tỉnh đã chọn (${defaultCentral})`}
                className="rounded-md px-1.5 py-0.5 font-semibold text-[#115E59] hover:bg-teal-50 disabled:text-slate-400"
              >
                Đặt lại {defaultCentral}
              </button>
            ) : null}
          </span>
          <input
            type="text"
            inputMode="decimal"
            value={central}
            disabled={disabled}
            onChange={(e) => onCentral(e.target.value)}
            placeholder={`${UPLOAD_CENTRAL_MIN}–${UPLOAD_CENTRAL_MAX}, vd 105.00`}
            title={defaultCentral ? 'Mặc định theo tỉnh/thành đã chọn, sửa được' : undefined}
            className={field}
          />
        </label>
      </div>

      {isZip ? (
        <fieldset disabled={disabled}>
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
            <legend className="text-xs font-semibold text-slate-600">
              Level cần lấy ({UPLOAD_LEVEL_MIN}–{UPLOAD_LEVEL_MAX}) *{' '}
              <span className="font-normal text-slate-500">· đã chọn {levels.size}</span>
            </legend>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => onLevels(new Set(UPLOAD_LEVELS))}
                className="rounded-md px-1.5 py-0.5 text-xs font-semibold text-[#115E59] hover:bg-teal-50 disabled:text-slate-400 disabled:hover:bg-transparent"
              >
                Chọn tất cả
              </button>
              <button
                type="button"
                disabled={levels.size === 0}
                onClick={() => onLevels(new Set())}
                className="rounded-md px-1.5 py-0.5 text-xs font-semibold text-[#115E59] hover:bg-teal-50 disabled:text-slate-400 disabled:hover:bg-transparent"
              >
                Bỏ chọn
              </button>
            </div>
          </div>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(1.75rem,1fr))] gap-[3px]">
            {UPLOAD_LEVELS.map((n) => {
              const on = levels.has(n);
              return (
                <button
                  key={n}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(n)}
                  className={`h-6 rounded text-[11px] font-semibold tabular-nums transition disabled:opacity-60 ${
                    on ? 'bg-[#115E59] text-white' : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {n}
                </button>
              );
            })}
          </div>
        </fieldset>
      ) : hasFile ? null : (
        <p className="text-[11px] text-slate-400">File .zip cần thêm level (1–63) và kinh tuyến trục.</p>
      )}

      {error ? <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{error}</p> : null}
    </div>
  );
}
