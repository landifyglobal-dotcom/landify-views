'use client';

import { todayIsoDate } from '@/lib/sample-room-listings';
import { useMemo, useState } from 'react';

const inputClass =
  'h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-100';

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

  const chip = (on: boolean) =>
    [
      'inline-flex cursor-pointer items-center rounded-lg border px-2.5 py-1.5 text-xs transition',
      on
        ? 'border-teal-600 bg-teal-50 font-semibold text-teal-900'
        : 'border-slate-200 bg-white font-medium text-slate-600 hover:border-slate-300',
    ].join(' ');

  return (
    <div className={compact ? 'space-y-1.5 sm:col-span-1' : 'space-y-2 sm:col-span-3'}>
      <span className="block text-sm font-medium text-slate-700">Nhận phòng</span>
      <div className="flex flex-wrap gap-1.5">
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
      </div>

      {mode === 'from' ? (
        <input
          type="date"
          min={today}
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value || today)}
          className={inputClass}
          required
          aria-label="Ngày bắt đầu nhận"
        />
      ) : null}

      <input type="hidden" name="availableFrom" value={availableFrom} />
    </div>
  );
}
