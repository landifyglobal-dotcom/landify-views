'use client';

import { loginAction } from '@/app/actions/auth.actions';
import { DeviceFingerprintFields } from '@/components/auth/DeviceFingerprintFields';
import { GoogleAuthButton } from '@/components/auth/GoogleAuthButton';
import { StatusAlert } from '@/components/ui/StatusAlert';
import {
  AuthSplitDivider,
  AuthSplitShell,
  authInputClass,
  authLabelClass as labelClass,
  authSubmitClass,
} from '@/components/auth/layout/AuthSplitShell';
import Link from 'next/link';
import { useFormState } from 'react-dom';
import { FormTurnstileField } from '@/components/security/FormTurnstileField';
import { TURNSTILE_ACTION_LOGIN } from '@/lib/turnstile';

type LoginFormProps = {
  verified?: boolean;
  passwordReset?: boolean;
  /** Redirect nội bộ sau đăng nhập (vd. /dashboard/tin-dang?tab=dang-tin) */
  nextPath?: string | null;
  /** true = mở tab mới tới nextPath sau đăng nhập */
  openNew?: boolean;
};


function EmailFieldIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" aria-hidden>
      <rect x="1" y="3" width="14" height="10" rx="2" stroke="currentColor" strokeWidth="1.3" />
      <path d="M1 5l7 5 7-5" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  );
}

function LockFieldIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" aria-hidden>
      <rect x="3" y="7" width="10" height="8" rx="1.5" stroke="currentColor" strokeWidth="1.3" />
      <path d="M5 7V5a3 3 0 016 0v2" stroke="currentColor" strokeWidth="1.3" />
      <circle cx="8" cy="11" r="1.2" fill="currentColor" />
    </svg>
  );
}

const inputClass = `${authInputClass} pl-[42px]`;
const fieldIconClass = 'pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400';

export function LoginForm({
  verified = false,
  passwordReset = false,
  nextPath = null,
  openNew = false,
}: LoginFormProps) {
  const [state, formAction] = useFormState(loginAction, { error: null });

  return (
    <AuthSplitShell
      title="Đăng nhập"
      subtitle={openNew ? 'Đăng nhập để mở trang đăng tin phòng trọ' : 'Chào mừng bạn quay lại Landify Nest'}
    >
      {verified ? (
        <div className="mb-5">
          <StatusAlert status message="Xác thực email thành công. Bạn có thể đăng nhập ngay bây giờ." />
        </div>
      ) : null}
      {passwordReset ? (
        <div className="mb-5">
          <StatusAlert status message="Đặt lại mật khẩu thành công. Vui lòng đăng nhập bằng mật khẩu mới." />
        </div>
      ) : null}

      <form action={formAction} className="space-y-4">
        <DeviceFingerprintFields />
        {nextPath ? <input type="hidden" name="next" value={nextPath} /> : null}
        {openNew ? <input type="hidden" name="openNew" value="1" /> : null}

        <div>
          <label htmlFor="login-email" className={`${labelClass} mb-1.5 block`}>
            Email
          </label>
          <div className="relative">
            <EmailFieldIcon className={fieldIconClass} />
            <input
              id="login-email"
              name="email"
              type="text"
              inputMode="email"
              autoComplete="email"
              placeholder="you@example.com"
              spellCheck={false}
              required
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-3">
            <label htmlFor="login-password" className={labelClass}>
              Mật khẩu
            </label>
            <Link
              href="/forgot-password"
              className="rounded px-0.5 text-[13px] font-medium text-teal-700 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-teal-300"
            >
              Quên mật khẩu?
            </Link>
          </div>
          <div className="relative">
            <LockFieldIcon className={fieldIconClass} />
            <input
              id="login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              spellCheck={false}
              required
              className={inputClass}
            />
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <input
            id="login-remember"
            name="rememberMe"
            type="checkbox"
            className="login-checkbox-landifi h-[17px] w-[17px] shrink-0 cursor-pointer appearance-none rounded-[5px] border-[1.5px] border-slate-300 bg-white checked:border-teal-700 checked:bg-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-300 focus-visible:ring-offset-2"
          />
          <label htmlFor="login-remember" className="cursor-pointer text-sm text-slate-600">
            Ghi nhớ đăng nhập
          </label>
        </div>

        {/* Chống robot dò mật khẩu — NestJS @TurnstileAction('dang-nhap') */}
        <FormTurnstileField action={TURNSTILE_ACTION_LOGIN} resetSignal={state} />

        <button type="submit" className={authSubmitClass}>
          Đăng nhập
        </button>

        {state.error ? <StatusAlert status={false} message={state.error} /> : null}
      </form>

      <AuthSplitDivider />

      <GoogleAuthButton appearance="light" nextPath={nextPath} openNew={openNew} />

      <p className="mt-5 text-center text-sm text-slate-600">
        Chưa có tài khoản?{' '}
        <Link href="/register" className="font-semibold text-teal-700 hover:underline">
          Đăng ký ngay
        </Link>
      </p>
    </AuthSplitShell>
  );
}
