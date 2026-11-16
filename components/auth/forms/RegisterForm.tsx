'use client';

import { registerAction } from '@/app/actions/auth.actions';
import { DeviceFingerprintFields } from '@/components/auth/DeviceFingerprintFields';
import { GoogleAuthButton } from '@/components/auth/GoogleAuthButton';
import { StatusAlert } from '@/components/ui/StatusAlert';
import {
  AuthSplitDivider,
  AuthSplitShell,
  authInputClass,
  authLabelClass,
  authSubmitClass,
} from '@/components/auth/layout/AuthSplitShell';
import Link from 'next/link';
import { useState } from 'react';
import { useFormState } from 'react-dom';
import { FormTurnstileField } from '@/components/security/FormTurnstileField';
import { TURNSTILE_ACTION_REGISTER } from '@/lib/turnstile';


const inputClass = `${authInputClass} pl-3.5`;
const fieldLabelClass = `${authLabelClass} mb-1.5 block`;
const errorClass = 'mt-1.5 text-xs text-red-600';
const Required = () => <span className="text-red-600">*</span>;

type RegisterFieldErrors = Partial<{
  fullname: string;
  phone: string;
  email: string;
  password: string;
  confirmPassword: string;
}>;

function validateRegisterForm(formData: FormData): RegisterFieldErrors {
  const fullname = String(formData.get('fullname') ?? '').trim();
  const phone = String(formData.get('phone') ?? '').trim();
  const email = String(formData.get('email') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  const confirmPassword = String(formData.get('confirmPassword') ?? '');
  const errors: RegisterFieldErrors = {};

  if (!fullname) {
    errors.fullname = 'Vui lòng nhập họ và tên.';
  }

  if (!email) {
    errors.email = 'Vui lòng nhập email.';
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Email không đúng định dạng.';
  }

  if (phone && !/^0\d{9}$/.test(phone)) {
    errors.phone = 'Số điện thoại phải gồm 10 chữ số và bắt đầu bằng 0.';
  }

  if (!password) {
    errors.password = 'Vui lòng nhập mật khẩu.';
  }

  if (!confirmPassword) {
    errors.confirmPassword = 'Vui lòng nhập lại mật khẩu.';
  } else if (password && confirmPassword !== password) {
    errors.confirmPassword = 'Hai mật khẩu không giống nhau.';
  }

  return errors;
}

export function RegisterForm() {
  const [state, formAction] = useFormState(registerAction, { error: null });
  const [fieldErrors, setFieldErrors] = useState<RegisterFieldErrors>({});

  return (
    <AuthSplitShell title="Đăng ký tài khoản" subtitle="Tạo tài khoản để tìm phòng và đăng tin trên Landify Nest">
      <form
        action={formAction}
        noValidate
        className="space-y-4"
        onSubmit={(event) => {
          const errors = validateRegisterForm(new FormData(event.currentTarget));
          setFieldErrors(errors);
          if (Object.keys(errors).length > 0) {
            event.preventDefault();
          }
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="reg-fullname" className={fieldLabelClass}>
              Họ và tên <Required />
            </label>
            <input
              id="reg-fullname"
              name="fullname"
              type="text"
              autoComplete="name"
              placeholder="Nguyễn Văn A"
              required
              className={inputClass}
            />
            {fieldErrors.fullname ? <p className={errorClass}>{fieldErrors.fullname}</p> : null}
          </div>

          <div>
            <label htmlFor="reg-phone" className={fieldLabelClass}>
              Số điện thoại
            </label>
            <input
              id="reg-phone"
              name="phone"
              type="tel"
              autoComplete="tel"
              placeholder="09xxxxxxxx"
              className={inputClass}
            />
            {fieldErrors.phone ? <p className={errorClass}>{fieldErrors.phone}</p> : null}
          </div>
        </div>

        <div>
          <label htmlFor="reg-email" className={fieldLabelClass}>
            Email <Required />
          </label>
          <input
            id="reg-email"
            name="email"
            type="email"
            autoComplete="email"
            spellCheck={false}
            placeholder="you@example.com"
            required
            className={inputClass}
          />
          {fieldErrors.email ? <p className={errorClass}>{fieldErrors.email}</p> : null}
        </div>

        <div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="reg-password" className={fieldLabelClass}>
                Mật khẩu <Required />
              </label>
              <input
                id="reg-password"
                name="password"
                type="password"
                autoComplete="new-password"
                spellCheck={false}
                placeholder="••••••••"
                minLength={8}
                required
                className={inputClass}
              />
              {fieldErrors.password ? <p className={errorClass}>{fieldErrors.password}</p> : null}
            </div>

            <div>
              <label htmlFor="reg-confirm" className={fieldLabelClass}>
                Nhập lại mật khẩu <Required />
              </label>
              <input
                id="reg-confirm"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                spellCheck={false}
                placeholder="••••••••"
                minLength={8}
                required
                className={inputClass}
              />
              {fieldErrors.confirmPassword ? <p className={errorClass}>{fieldErrors.confirmPassword}</p> : null}
            </div>
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            Mật khẩu cần ít nhất 8 ký tự, có 1 chữ hoa, 1 số và 1 ký tự đặc biệt.
          </p>
        </div>

        <DeviceFingerprintFields />

        {/* Chống robot tạo tài khoản hàng loạt — NestJS @TurnstileAction('dang-ky') */}
        <FormTurnstileField action={TURNSTILE_ACTION_REGISTER} resetSignal={state} />

        <button type="submit" className={authSubmitClass}>
          Tạo tài khoản
        </button>

        {state.error ? <StatusAlert status={false} message={state.error} /> : null}
      </form>

      <AuthSplitDivider />

      <GoogleAuthButton variant="signup" appearance="light" />

      <p className="mt-5 text-center text-sm text-slate-600">
        Đã có tài khoản?{' '}
        <Link href="/login" className="font-semibold text-teal-700 hover:underline">
          Đăng nhập
        </Link>
      </p>
    </AuthSplitShell>
  );
}
