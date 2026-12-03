'use client';

import { useLayoutEffect, useRef } from 'react';

/** "3,5" / "3.5" / " 22 " → 3.5 / 22; rỗng → null; sai định dạng → NaN */
export function parseDecimal(raw: string): number | null {
  const t = String(raw ?? '').trim();
  if (!t) return null;
  if (!/^\d*[.,]?\d*$/.test(t) || t === '.' || t === ',') return Number.NaN;
  return Number(t.replace(',', '.'));
}

const vn = (n: number) => n.toLocaleString('vi-VN');

/**
 * Ô số thập phân thân thiện người Việt: nhận cả dấu phẩy và dấu chấm (3,5 = 3.5).
 *
 * Thay cho <input type="number">: trình duyệt khác locale (Chrome tiếng Anh, Safari) coi "3,5" là sai định dạng
 * → ô rỗng + checkValidity() thất bại → chặn nút "Tiếp tục"; server lại đọc "22,5" thành 225.
 * - Ô hiển thị: text + inputMode="decimal" (bàn phím số), KHÔNG có name.
 * - Field gửi đi: input hidden `name` với giá trị đã chuẩn hoá (dấu chấm) hoặc rỗng.
 * - Kiểm tra (bắt buộc / định dạng / min / max) qua setCustomValidity → thông báo tiếng Việt (Toast của form).
 */
export function DecimalInput({
  name,
  value,
  onChange,
  onBlur,
  min,
  max,
  required = false,
  disabled = false,
  placeholder,
  className,
  ariaLabel,
}: {
  name: string;
  value: string;
  onChange: (raw: string) => void;
  onBlur?: () => void;
  min?: number;
  max?: number;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  ariaLabel?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const parsed = parseDecimal(value);
  const normalized = parsed != null && Number.isFinite(parsed) ? String(parsed) : '';

  const problem =
    parsed == null
      ? required
        ? 'vui lòng nhập.'
        : ''
      : Number.isNaN(parsed)
        ? 'chỉ nhập số (vd. 3,5).'
        : min != null && parsed < min
          ? `tối thiểu ${vn(min)}.`
          : max != null && parsed > max
            ? `tối đa ${vn(max)}.`
            : '';

  useLayoutEffect(() => {
    ref.current?.setCustomValidity(problem);
  }, [problem]);

  return (
    <>
      <input type="hidden" name={name} value={normalized} disabled={disabled} />
      <input
        ref={ref}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        aria-required={required || undefined}
        aria-label={ariaLabel}
        disabled={disabled}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/[^\d.,]/g, ''))}
        onBlur={onBlur}
        placeholder={placeholder}
        className={className}
      />
    </>
  );
}
