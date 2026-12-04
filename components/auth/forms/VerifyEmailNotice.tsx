'use client';

import {
  resendVerificationEmailAction,
  VerifyEmailActionState,
} from '@/app/actions/auth.actions';
import { AuthPageTitle } from '@/components/auth/layout/AuthPageTitle';
import { Button } from '@/components/ui/button';
import { StatusAlert } from '@/components/ui/StatusAlert';
import Link from 'next/link';
import { useFormState } from 'react-dom';
import { FormTurnstileField } from '@/components/security/FormTurnstileField';
import { TURNSTILE_ACTION_RESEND_VERIFICATION } from '@/lib/turnstile';

const INITIAL_STATE: VerifyEmailActionState = { error: null, message: null };

type VerifyEmailNoticeProps = {
  email: string;
  status: string;
};

export function VerifyEmailNotice({ email, status }: VerifyEmailNoticeProps) {
  const [state, formAction] = useFormState(resendVerificationEmailAction, INITIAL_STATE);
  const isFailed = status === 'failed';

  return (
    <div className="space-y-6">
      <AuthPageTitle>Xác nhận email</AuthPageTitle>
      {isFailed ? (
        <StatusAlert
          status={false}
          message="Liên kết xác thực không hợp lệ hoặc đã hết hạn. Vui lòng yêu cầu gửi lại email."
        />
      ) : (
        <StatusAlert
          status
          message="Đăng ký thành công. Vui lòng kiểm tra email để xác thực tài khoản trước khi đăng nhập."
        />
      )}

      {email ? (
        <p className="text-sm text-slate-600">
          Email đăng ký: <span className="font-medium text-slate-900">{email}</span>
        </p>
      ) : null}

      <form action={formAction} className="space-y-4">
        <input type="hidden" name="email" value={email} />
        {/* Chống robot spam email — NestJS @TurnstileAction('gui-lai-xac-minh') */}
        {email ? (
          <FormTurnstileField action={TURNSTILE_ACTION_RESEND_VERIFICATION} resetSignal={state} />
        ) : null}
        <Button type="submit" variant="outline" className="w-full" disabled={!email}>
          Gửi lại email xác thực
        </Button>
        {state.error ? <StatusAlert status={false} message={state.error} /> : null}
        {state.message ? <StatusAlert status message={state.message} /> : null}
      </form>

      <Link
        href="/login"
        className="block text-center text-sm font-medium text-brand-600 hover:underline"
      >
        Quay lại đăng nhập
      </Link>
    </div>
  );
}
