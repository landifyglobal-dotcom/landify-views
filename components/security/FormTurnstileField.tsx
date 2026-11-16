'use client';

import { useEffect, useRef, useState } from 'react';
import { TurnstileWidget, type TurnstileHandle } from '@/components/security/TurnstileWidget';
import { TURNSTILE_FIELD, TURNSTILE_SITE_KEY } from '@/lib/turnstile';

/**
 * Turnstile cho form dùng server action (`<form action={formAction}>`):
 * render widget + trường ẩn `cf-turnstile-response` để token đi theo FormData.
 * Token dùng 1 lần → tự reset mỗi khi `resetSignal` đổi (vd. state trả về từ useFormState).
 */
export function FormTurnstileField({
  action,
  resetSignal,
  className = '',
}: {
  /** Phải khớp @TurnstileAction(...) phía NestJS */
  action: string;
  resetSignal?: unknown;
  className?: string;
}) {
  const [token, setToken] = useState<string | null>(null);
  const ref = useRef<TurnstileHandle>(null);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    ref.current?.reset();
  }, [resetSignal]);

  return (
    <div className={className}>
      <input type="hidden" name={TURNSTILE_FIELD} value={token ?? ''} />
      <TurnstileWidget ref={ref} siteKey={TURNSTILE_SITE_KEY} action={action} onToken={setToken} />
    </div>
  );
}
