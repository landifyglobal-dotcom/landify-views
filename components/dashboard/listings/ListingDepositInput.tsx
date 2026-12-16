'use client';

import { useEffect, useRef, useState } from 'react';
import { DEPOSIT_MONTH_OPTIONS, parseVnd, type DepositValue } from '@/lib/deposit';
import { formatVnd } from '@/lib/sample-room-listings';

export type DepositChange = DepositValue & { error: string | null };

const AMOUNT_ERROR = 'Nhập số tiền cọc, ví dụ: 3tr, 4tr5 hoặc 4500000.';

/**
 * Ô nhập tiền cọc: chọn "Số tiền" (gõ 3tr, 4tr5...) hoặc "Theo tháng" (1, 2, 3 tháng...).
 * - Trong form tin: `named` → gửi `deposit` + `depositMonths` qua FormData.
 * - Trong form khu: nhận giá trị qua `onChange`.
 */
export function ListingDepositInput({
  label,
  defaultAmount,
  defaultMonths,
  price,
  named = false,
  disabled = false,
  className,
  onChange,
}: {
  label: React.ReactNode;
  defaultAmount?: number | null;
  defaultMonths?: number | null;
  /** Giá thuê / tháng — để hiện số tiền tương ứng khi cọc theo tháng */
  price?: number | null;
  named?: boolean;
  disabled?: boolean;
  className: string;
  onChange?: (value: DepositChange) => void;
}) {
  const amountRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<'amount' | 'months'>(defaultMonths ? 'months' : 'amount');
  const [months, setMonths] = useState(defaultMonths || 1);
  const [text, setText] = useState(defaultAmount != null ? defaultAmount.toLocaleString('vi-VN') : '');

  const read = (nextMode: typeof mode, nextMonths: number, nextText: string): DepositChange => {
    if (nextMode === 'months') return { deposit: null, depositMonths: nextMonths, error: null };
    const amount = parseVnd(nextText);
    return {
      deposit: amount,
      depositMonths: null,
      error: nextText.trim() && amount == null ? AMOUNT_ERROR : null,
    };
  };
  const current = read(mode, months, text);

  const update = (nextMode: typeof mode, nextMonths: number, nextText: string) => {
    setMode(nextMode);
    setMonths(nextMonths);
    setText(nextText);
    onChange?.(read(nextMode, nextMonths, nextText));
  };

  // Chặn "Tiếp tục" / "Gửi tin" khi số tiền không đọc được
  useEffect(() => {
    amountRef.current?.setCustomValidity(current.error ?? '');
  }, [current.error, mode]);

  const monthOptions = DEPOSIT_MONTH_OPTIONS.includes(months)
    ? DEPOSIT_MONTH_OPTIONS
    : [...DEPOSIT_MONTH_OPTIONS, months].sort((a, b) => a - b);

  const hint = current.error
    ? 'Chưa đọc được số tiền'
    : mode === 'amount' && current.deposit != null
      ? `= ${formatVnd(current.deposit)}`
      : mode === 'months' && price
        ? `= ${formatVnd(months * price)}`
        : '';

  return (
    <>
      <span className="flex items-center justify-between gap-2">
        <span>{label}</span>
        <span
          className={`truncate text-[11px] font-medium ${current.error ? 'text-rose-600' : 'text-slate-500'}`}
          title={current.error ?? undefined}
        >
          {hint}
        </span>
      </span>
      {named ? (
        <>
          <input type="hidden" name="deposit" value={current.deposit ?? 0} disabled={disabled} />
          <input type="hidden" name="depositMonths" value={current.depositMonths ?? ''} disabled={disabled} />
        </>
      ) : null}
      <div className="flex gap-2">
        <select
          aria-label="Cách tính cọc"
          className={`${className} !w-28 shrink-0 !px-2`}
          value={mode}
          disabled={disabled}
          onChange={(e) => update(e.target.value as typeof mode, months, text)}
        >
          <option value="amount">Số tiền</option>
          <option value="months">Theo tháng</option>
        </select>
        {mode === 'months' ? (
          <select
            aria-label="Số tháng cọc"
            className={`${className} min-w-0`}
            value={months}
            disabled={disabled}
            onChange={(e) => update(mode, Number(e.target.value), text)}
          >
            {monthOptions.map((n) => (
              <option key={n} value={n}>
                Cọc {n} tháng
              </option>
            ))}
          </select>
        ) : (
          <input
            ref={amountRef}
            aria-label="Số tiền cọc"
            className={`${className} min-w-0`}
            value={text}
            disabled={disabled}
            autoComplete="off"
            placeholder="VD: 3tr, 4tr5"
            onChange={(e) => update(mode, months, e.target.value)}
            onBlur={() => {
              const amount = parseVnd(text);
              if (amount != null) setText(amount.toLocaleString('vi-VN'));
            }}
          />
        )}
      </div>
    </>
  );
}
