'use client';

import { resetPasswordAction } from '@/app/actions/auth.actions';
import { AuthPageTitle } from '@/components/auth/layout/AuthPageTitle';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { StatusAlert } from '@/components/ui/StatusAlert';
import Link from 'next/link';
import { useFormState } from 'react-dom';

const INITIAL = { error: null as string | null };

type ResetPasswordFormProps = {
  token: string;
};

export function ResetPasswordForm({ token }: ResetPasswordFormProps) {
  const [state, formAction] = useFormState(resetPasswordAction, INITIAL);

  if (!token) {
    return (
      <div className="space-y-6">
        <AuthPageTitle>Đặt lại mật khẩu</AuthPageTitle>
        <StatusAlert
          status={false}
          message="Link không hợp lệ. Vui lòng yêu cầu gửi lại email từ trang quên mật khẩu."
        />
        <Link
          href="/forgot-password"
          className="block text-center text-sm font-medium text-brand-600 hover:underline"
        >
          Quên mật khẩu
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <AuthPageTitle>Đặt lại mật khẩu</AuthPageTitle>
      <p className="text-sm leading-relaxed text-slate-600">
        Nhập mật khẩu mới. Link chỉ dùng một lần và hết hạn sau 1 giờ.
      </p>
      <form action={formAction} className="space-y-4">
        <input type="hidden" name="token" value={token} />
        <div className="space-y-1.5">
          <Label htmlFor="reset-new">Mật khẩu mới</Label>
          <Input
            id="reset-new"
            name="newPassword"
            type="password"
            placeholder="••••••••"
            minLength={8}
            required
            autoComplete="new-password"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="reset-confirm">Nhập lại mật khẩu mới</Label>
          <Input
            id="reset-confirm"
            name="confirmPassword"
            type="password"
            placeholder="••••••••"
            minLength={8}
            required
            autoComplete="new-password"
          />
        </div>
        <p className="text-xs text-slate-500">Ít nhất 8 ký tự, gồm chữ hoa, số và ký tự đặc biệt.</p>
        <Button type="submit" className="w-full">
          Cập nhật mật khẩu
        </Button>
        {state.error ? <StatusAlert status={false} message={state.error} /> : null}
      </form>
      <p className="text-center text-sm text-slate-600">
        <Link href="/login" className="font-medium text-brand-600 hover:underline">
          Quay lại đăng nhập
        </Link>
      </p>
    </div>
  );
}
