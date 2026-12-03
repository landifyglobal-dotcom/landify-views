'use client';

import { todayIsoDate } from '@/lib/sample-room-listings';
import { useMemo, useState } from 'react';
import { formChipCls, formInputCls, formLabelTextCls } from '@/components/dashboard/listings/form-styles';

const inputClass = formInputCls;

type Mode = 'now' | 'from';

export function ListingAvailableFromField({
  compact = false,
  initialAvailableFrom,
}: {
  compact?: boolean;
  initialAvailableFrom?: string;
}) {
  const today = useMemo(() => todayIsoDate(), []);
  const initialDate = (initialAvailableFrom || '').slice(0, 10);
  const startsInFuture = Boolean(initialDate && initialDate > today);
  const [mode, setMode] = useState<Mode>(startsInFuture ? 'from' : 'now');
  const [fromDate, setFromDate] = useState(startsInFuture ? initialDate : today);

  const availableFrom = mode === 'now' ? today : fromDate;

  // Chip cao 32px để thẳng hàng với ô chọn ngày nằm cùng dòng
  const chip = (on: boolean) => `${formChipCls(on)} h-8 shrink-0`;

  return (
    <div className={compact ? 'min-w-0 space-y-1' : 'space-y-2 sm:col-span-3'}>
      <span className={formLabelTextCls}>Nhận phòng</span>
      {/* Một hàng: [Ngay] [Từ ngày] [ô chọn ngày — chỉ hiện khi "Từ ngày"] */}
      <div className="flex items-center gap-1.5">
        <label className={chip(mode === 'now')}>
          <input
            type="radio"
            name="availableMode"
            value="now"
            checked={mode === 'now'}
            onChange={() => setMode('now')}
            className="sr-only"
          />
          Ngay
        </label>
        <label className={chip(mode === 'from')}>
          <input
            type="radio"
            name="availableMode"
            value="from"
            checked={mode === 'from'}
            onChange={() => setMode('from')}
            className="sr-only"
          />
          Từ ngày
        </label>
        {mode === 'from' ? (
          <input
            type="date"
            min={today}
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value || today)}
            className={`${inputClass} h-8 w-auto min-w-0 max-w-[10rem] flex-1 tabular-nums`}
            required
            aria-label="Ngày bắt đầu nhận"
          />
        ) : null}
      </div>

      <input type="hidden" name="availableFrom" value={availableFrom} />
    </div>
  );
}
