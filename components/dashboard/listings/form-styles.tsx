import type { ReactNode } from 'react';

/**
 * Bộ style chuẩn cho form đăng / sửa tin (CreateListingForm + các nhóm trường con).
 * Ô nhập gọn 36px, chữ 13px; nhãn 12px; nhóm trường là thẻ (card) có tiêu đề nhỏ in hoa.
 * Sửa ở đây để mọi bước của form đồng nhất.
 */

/** Ô nhập / select / date — cao 36px */
export const formInputCls =
  'h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-[13px] text-slate-900 placeholder:text-slate-400 transition focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-100 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400 aria-[invalid=true]:border-rose-400 aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-rose-100';

/** Textarea cùng tông với ô nhập */
export const formTextareaCls =
  'w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-[13px] text-slate-900 placeholder:text-slate-400 transition focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-100';

/** Bọc 1 trường (nhãn + ô + gợi ý) */
export const formFieldCls = 'block min-w-0 space-y-1';

/** Chữ nhãn trường */
export const formLabelTextCls = 'block text-[12px] font-medium text-slate-600';

/** Gợi ý / ghi chú dưới trường */
export const formHintCls = 'block text-[11px] leading-snug text-slate-400';

/** Thẻ nhóm trường */
export const formCardCls = 'rounded-xl border border-slate-200 bg-white p-3.5 sm:p-4';

/** Tiêu đề nhóm (legend) */
export const formLegendCls = 'mb-2.5 text-[11px] font-bold uppercase tracking-[0.08em] text-slate-500';

/** Lưới trường trong nhóm */
export const formGridCls = 'grid gap-x-3 gap-y-2.5';

/** Nút phụ / nút chính — cao 36px */
export const formBtnGhostCls =
  'inline-flex h-9 items-center justify-center rounded-lg border border-slate-300 bg-white px-3.5 text-[13px] font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60';
export const formBtnPrimaryCls =
  'inline-flex h-9 items-center justify-center rounded-lg bg-teal-700 px-4 text-[13px] font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60';

/** Chip chọn (radio / checkbox dạng nút) */
export function formChipCls(on: boolean) {
  return [
    'inline-flex cursor-pointer items-center rounded-lg border px-2.5 py-1 text-[12px] transition',
    on
      ? 'border-teal-600 bg-teal-50 font-semibold text-teal-900'
      : 'border-slate-200 bg-white font-medium text-slate-600 hover:border-slate-300',
  ].join(' ');
}

/** Nhãn trường: chữ + dấu * bắt buộc */
export function FieldLabel({ children, required = false }: { children: ReactNode; required?: boolean }) {
  return (
    // data-field-label: để thông báo lỗi (Toast) lấy đúng tên trường
    <span className={formLabelTextCls} data-field-label>
      {children}
      {required ? <span className="ml-0.5 text-rose-500">*</span> : null}
    </span>
  );
}

/**
 * Ô nhập có đơn vị bên phải (đ, m², đ/kWh…) — đơn vị nằm trong ô, nhãn ngắn gọn.
 * Ô con cần thêm padding phải (`pr-12` hoặc `pr-16`) tuỳ độ dài đơn vị.
 */
export function WithUnit({ unit, children }: { unit: string; children: ReactNode }) {
  return (
    <span className="relative block">
      {children}
      <span className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-[11.5px] text-slate-400">
        {unit}
      </span>
    </span>
  );
}
