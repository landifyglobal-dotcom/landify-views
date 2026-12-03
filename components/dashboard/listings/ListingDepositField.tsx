'use client';

import { useState } from 'react';
import { ListingMoneyInput } from '@/components/dashboard/listings/ListingMoneyInput';
import { DecimalInput } from '@/components/dashboard/listings/DecimalInput';
import { FieldLabel, formHintCls, formInputCls } from '@/components/dashboard/listings/form-styles';
import { normalizeRentalTerm, rentalTermSpec } from '@/lib/rental-terms';

type Mode = 'none' | 'zero' | 'months' | 'amount';

const MONTHS_SPEC = rentalTermSpec('depositMonths');

const MODE_OPTIONS: Array<{ value: Mode; label: string }> = [
  { value: 'none', label: 'Không nêu' },
  { value: 'zero', label: 'Không cọc' },
  { value: 'months', label: 'Theo tháng' },
  { value: 'amount', label: 'Số tiền' },
];

function initialMode(deposit: number, months: number | null): Mode {
  if (deposit > 0) return 'amount';
  if (months === 0) return 'zero';
  if (months != null && months > 0) return 'months';
  return 'none';
}

/**
 * Ô kép: select (kiểu cọc) dính liền ô giá trị — cùng chiều cao 36px với các ô chi phí khác.
 * appearance-none + mũi tên tự vẽ: mũi tên mặc định của trình duyệt chiếm thêm chỗ ngoài padding → cắt chữ.
 */
const selectCls = `${formInputCls} w-full cursor-pointer appearance-none truncate rounded-r-none border-r-0 bg-slate-50 pr-7 font-medium text-slate-700`;
const valueCls = `${formInputCls} min-w-0 flex-1 rounded-l-none tabular-nums`;

/**
 * "Đặt cọc" gộp 1 trường, đặt chung hàng với Điện / Nước / Phí dịch vụ.
 * Vẫn gửi 2 field cũ cho API:
 * - Không nêu   → deposit = 0, depositMonths = ''   (xoá)
 * - Không cọc   → deposit = 0, depositMonths = 0
 * - Theo tháng  → deposit = 0, depositMonths = n    (trang tin tự ước tính số tiền theo giá thuê)
 * - Số tiền     → deposit = số tiền, depositMonths = ''
 */
export function ListingDepositField({
  initialDeposit,
  initialMonths,
  className = '',
}: {
  initialDeposit?: number | null;
  initialMonths?: number | null;
  className?: string;
}) {
  const deposit0 = Number(initialDeposit) || 0;
  const months0 = normalizeRentalTerm('depositMonths', initialMonths);
  const [mode, setMode] = useState<Mode>(() => initialMode(deposit0, months0));
  const [monthsText, setMonthsText] = useState(() => (months0 && months0 > 0 ? String(months0) : '1'));

  const monthsValue = normalizeRentalTerm('depositMonths', monthsText);
  const monthsInvalid = mode === 'months' && (monthsValue == null || monthsValue === 0);
  const submittedMonths = mode === 'zero' ? '0' : mode === 'months' && !monthsInvalid ? String(monthsValue) : '';

  return (
    <div className={`min-w-0 space-y-1 ${className}`}>
      <FieldLabel>Đặt cọc</FieldLabel>

      {/* Field gửi đi — luôn có depositMonths ('' = xoá) */}
      <input type="hidden" name="depositMonths" value={submittedMonths} />
      {mode !== 'amount' ? <input type="hidden" name="deposit" value="0" /> : null}

      <div className="flex">
        <span className="relative block w-[7.5rem] shrink-0">
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value as Mode)}
            aria-label="Hình thức đặt cọc"
            title={MODE_OPTIONS.find((o) => o.value === mode)?.label}
            className={selectCls}
          >
            {MODE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <svg
            viewBox="0 0 20 20"
            className="pointer-events-none absolute top-1/2 right-2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden
          >
            <path d="m5 7.5 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>

        {mode === 'amount' ? (
          <span className="relative block min-w-0 flex-1">
            <ListingMoneyInput
              name="deposit"
              min={0}
              defaultValue={deposit0 > 0 ? deposit0 : ''}
              placeholder="2.000.000"
              className={`${valueCls} w-full pr-7`}
            />
            <span className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-[11.5px] text-slate-400">
              đ
            </span>
          </span>
        ) : mode === 'months' ? (
          <span className="relative block min-w-0 flex-1">
            {/* Nhận "1,5" lẫn "1.5"; field depositMonths gửi qua input hidden phía trên (đã làm tròn 0,5) */}
            <DecimalInput
              name="depositMonthsRaw"
              min={0.5}
              max={MONTHS_SPEC.max}
              required
              value={monthsText}
              onChange={setMonthsText}
              ariaLabel="Số tháng tiền phòng đặt cọc"
              className={`${valueCls} w-full pr-12 ${monthsInvalid ? 'border-rose-400' : ''}`}
            />
            <span className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-[11.5px] text-slate-400">
              tháng
            </span>
          </span>
        ) : (
          <input
            disabled
            aria-hidden
            tabIndex={-1}
            value={mode === 'zero' ? 'Không cần cọc' : 'Thoả thuận'}
            className={valueCls}
            readOnly
          />
        )}
      </div>

      {monthsInvalid ? (
        <span className="block text-[11px] text-rose-600">Nhập từ 0,5 đến {MONTHS_SPEC.max} tháng (bước 0,5).</span>
      ) : mode === 'months' ? (
        <span className={formHintCls}>Tự ước tính số tiền theo giá thuê</span>
      ) : null}
    </div>
  );
}
