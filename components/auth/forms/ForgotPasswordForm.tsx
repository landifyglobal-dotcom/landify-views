'use client';

import { forgotPasswordAction } from '@/app/actions/auth.actions';
import { AuthPageTitle } from '@/components/auth/layout/AuthPageTitle';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { StatusAlert } from '@/components/ui/StatusAlert';
import Link from 'next/link';
import { useFormState } from 'react-dom';
import { FormTurnstileField } from '@/components/security/FormTurnstileField';
import { TURNSTILE_ACTION_FORGOT_PASSWORD } from '@/lib/turnstile';

const INITIAL = { error: null as string | null, message: null as string | null };

export function ForgotPasswordForm() {
  const [state, formAction] = useFormState(forgotPasswordAction, INITIAL);

  return (
    <div className="space-y-6">
      <AuthPageTitle>Quên mật khẩu</AuthPageTitle>
      <p className="text-sm leading-relaxed text-slate-600">
        Nhập email đã đăng ký. Bạn sẽ nhận link đặt lại mật khẩu (hiệu lực trong 1 giờ, chỉ dùng một lần).
      </p>
      <form action={formAction} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="forgot-email">Email</Label>
          <Input
            id="forgot-email"
            name="email"
            type="email"
            placeholder="you@example.com"
            required
            autoComplete="email"
          />
        </div>
        {/* Chống robot spam email — NestJS @TurnstileAction('quen-mat-khau') */}
        <FormTurnstileField action={TURNSTILE_ACTION_FORGOT_PASSWORD} resetSignal={state} />
        <Button type="submit" className="w-full">
          Gửi link đặt lại mật khẩu
        </Button>
        {state.error ? <StatusAlert status={false} message={state.error} /> : null}
        {state.message ? <StatusAlert status message={state.message} /> : null}
      </form>
      <p className="text-center text-sm text-slate-600">
        <Link href="/login" className="font-medium text-brand-600 hover:underline">
          Quay lại đăng nhập
        </Link>
      </p>
    </div>
  );
}
