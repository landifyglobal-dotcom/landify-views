'use client';

import { useState } from 'react';
import { formLabelTextCls } from '@/components/dashboard/listings/form-styles';
import {
  formatRentalTermValue,
  normalizeRentalTerm,
  FORM_RENTAL_TERM_SPECS,
  type ListingRentalTerms,
  type RentalTermSpec,
} from '@/lib/rental-terms';

type Mode = 'none' | 'preset' | 'custom';

function initialMode(spec: RentalTermSpec, value: number | null): Mode {
  if (value == null) return 'none';
  return spec.presets.includes(value) ? 'preset' : 'custom';
}

function TermRow({ spec, initial }: { spec: RentalTermSpec; initial: number | null }) {
  const [mode, setMode] = useState<Mode>(() => initialMode(spec, initial));
  const [preset, setPreset] = useState<number | null>(() =>
    initial != null && spec.presets.includes(initial) ? initial : null,
  );
  const [custom, setCustom] = useState(() =>
    initial != null && !spec.presets.includes(initial) ? String(initial) : '',
  );

  const customValue = normalizeRentalTerm(spec.key, custom);
  const customInvalid = mode === 'custom' && custom.trim() !== '' && customValue == null;
  // Luôn gửi field: '' = xoá điều kiện cũ
  const submitted = mode === 'preset' ? preset : mode === 'custom' ? customValue : null;

  const chip = (active: boolean) =>
    `inline-flex h-8 items-center rounded-full border px-3 text-[13px] font-semibold transition ${
      active
        ? 'border-[#0F766E] bg-[#0F766E] text-white'
        : 'border-slate-300 bg-white text-slate-700 hover:border-[#0F766E]/60 hover:bg-teal-50'
    }`;

  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between gap-2">
        <span className={formLabelTextCls}>{spec.label}</span>
        <span className="text-[11px] text-slate-400">{spec.hint}</span>
      </div>
      <input type="hidden" name={spec.key} value={submitted == null ? '' : String(submitted)} />
      <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label={spec.label}>
        <button
          type="button"
          role="radio"
          aria-checked={mode === 'none'}
          className={chip(mode === 'none')}
          onClick={() => setMode('none')}
        >
          {spec.noneLabel}
        </button>
        {spec.presets.map((v) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={mode === 'preset' && preset === v}
            className={chip(mode === 'preset' && preset === v)}
            onClick={() => {
              setMode('preset');
              setPreset(v);
            }}
          >
            {formatRentalTermValue(spec.key, v)}
          </button>
        ))}
        <button
          type="button"
          role="radio"
          aria-checked={mode === 'custom'}
          className={chip(mode === 'custom')}
          onClick={() => setMode('custom')}
        >
          Tuỳ chỉnh
        </button>
        {mode === 'custom' ? (
          <span className="inline-flex items-center gap-1.5">
            <input
              type="number"
              inputMode="decimal"
              min={spec.min}
              max={spec.max}
              step={spec.step}
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              placeholder={`${spec.min}–${spec.max}`}
              aria-label={`${spec.label} (${spec.unit})`}
              aria-invalid={customInvalid}
              autoFocus
              className={`h-8 w-24 rounded-lg border px-2 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-200 ${
                customInvalid ? 'border-rose-400' : 'border-slate-300'
              }`}
            />
            <span className="text-[12.5px] text-slate-600">{spec.unit}</span>
          </span>
        ) : null}
      </div>
      {customInvalid ? (
        <p className="text-[11.5px] text-rose-600">
          Nhập từ {spec.min} đến {spec.max} {spec.unit}
          {spec.step < 1 ? ' (bước 0,5)' : ''}.
        </p>
      ) : mode === 'custom' && customValue != null ? (
        <p className="text-[11.5px] text-slate-500">= {formatRentalTermValue(spec.key, customValue)}</p>
      ) : null}
    </div>
  );
}

/**
 * Điều kiện thuê dạng số (thuê tối thiểu, số người tối đa): chip gợi ý + tuỳ chỉnh.
 * `bare`: chỉ các dòng — dùng khi gộp vào thẻ "Điều kiện thuê" chung (ListingAmenitiesFields).
 */
export function RentalTermsFields({
  initial,
  legendClass,
  bare = false,
}: {
  initial?: ListingRentalTerms | null;
  legendClass?: string;
  bare?: boolean;
}) {
  if (bare) {
    return (
      <div className="grid gap-3">
        {FORM_RENTAL_TERM_SPECS.map((spec) => (
          <TermRow key={spec.key} spec={spec} initial={normalizeRentalTerm(spec.key, initial?.[spec.key])} />
        ))}
      </div>
    );
  }
  return (
    <fieldset className="grid gap-3">
      <legend className={legendClass}>Điều kiện thuê</legend>
      {/* Cọc nhập ở "Đặt cọc" (thẻ Chi phí đi kèm) — không lặp ở đây */}
      {FORM_RENTAL_TERM_SPECS.map((spec) => (
        <TermRow key={spec.key} spec={spec} initial={normalizeRentalTerm(spec.key, initial?.[spec.key])} />
      ))}
    </fieldset>
  );
}
