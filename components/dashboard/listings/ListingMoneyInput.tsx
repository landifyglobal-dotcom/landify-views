'use client';

import { useLayoutEffect, useRef, useState } from 'react';

const MAX_DIGITS = 12;

function digitsOnly(value: string): string {
  return value.replace(/\D/g, '');
}

function stripLeadingZeros(digits: string): string {
  if (!digits) return '';
  return digits.replace(/^0+(?=\d)/, '');
}

function formatGrouped(digits: string): string {
  if (!digits) return '';
  return Number(digits).toLocaleString('vi-VN');
}

function toInitialDigits(value: number | string | undefined): string {
  if (value === '' || value == null) return '';
  const raw = typeof value === 'number' ? String(Math.trunc(value)) : digitsOnly(String(value));
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return '';
  return stripLeadingZeros(String(Math.trunc(n)));
}

function caretIndexForDigitCount(formatted: string, digitCount: number): number {
  if (digitCount <= 0) return 0;
  let seen = 0;
  for (let i = 0; i < formatted.length; i += 1) {
    if (/\d/.test(formatted[i]!)) {
      seen += 1;
      if (seen >= digitCount) return i + 1;
    }
  }
  return formatted.length;
}

export function ListingMoneyInput({
  name,
  className,
  defaultValue,
  min = 0,
  required = false,
  disabled = false,
  placeholder,
}: {
  name: string;
  className?: string;
  defaultValue?: number | string;
  min?: number;
  required?: boolean;
  /** Tắt hẳn ô (không kiểm tra hợp lệ, không gửi trong FormData) */
  disabled?: boolean;
  placeholder?: string;
}) {
  const visibleRef = useRef<HTMLInputElement>(null);
  const caretDigitsRef = useRef<number | null>(null);
  const [digits, setDigits] = useState(() => toInitialDigits(defaultValue));
  const display = formatGrouped(digits);

  useLayoutEffect(() => {
    const el = visibleRef.current;
    const want = caretDigitsRef.current;
    if (!el || want == null) return;
    caretDigitsRef.current = null;
    const pos = caretIndexForDigitCount(display, want);
    el.setSelectionRange(pos, pos);
  }, [display]);

  function syncValidity(nextDigits: string) {
    const el = visibleRef.current;
    if (!el) return;
    if (!nextDigits) {
      el.setCustomValidity('');
      return;
    }
    const n = Number(nextDigits);
    if (n < min) {
      el.setCustomValidity(`Giá trị tối thiểu là ${formatGrouped(String(min))}.`);
      return;
    }
    el.setCustomValidity('');
  }

  return (
    <>
      <input type="hidden" name={name} value={digits} disabled={disabled} />
      <input
        ref={visibleRef}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        required={required}
        disabled={disabled}
        placeholder={placeholder}
        className={className}
        value={display}
        onChange={(event) => {
          const el = event.target;
          const caret = el.selectionStart ?? el.value.length;
          caretDigitsRef.current = digitsOnly(el.value.slice(0, caret)).length;
          const next = stripLeadingZeros(digitsOnly(el.value)).slice(0, MAX_DIGITS);
          setDigits(next);
          syncValidity(next);
        }}
        onBlur={() => syncValidity(digits)}
      />
    </>
  );
}
