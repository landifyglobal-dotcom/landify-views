'use client';

import {
  ChangePasswordFormState,
  setInitialPasswordAction,
} from '@/app/actions/profile.actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { StatusAlert } from '@/components/ui/StatusAlert';
import { useFormState } from 'react-dom';

const INITIAL_STATE: ChangePasswordFormState = { error: null, message: null };

export function SetInitialPasswordForm() {
  const [state, formAction] = useFormState(setInitialPasswordAction, INITIAL_STATE);

  return (
    <form action={formAction} className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <p className="text-sm text-slate-600">
        Tài khoản của bạn đang đăng nhập bằng Google và chưa có mật khẩu nội bộ. Thiết lập mật khẩu để có thể đăng nhập bằng email/mật khẩu.
      </p>

      <div className="space-y-1.5">
        <Label htmlFor="setup-new-password">Mật khẩu mới</Label>
        <Input
          id="setup-new-password"
          name="newPassword"
          type="password"
          placeholder="••••••••"
          minLength={8}
          required
          autoComplete="new-password"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="setup-confirm-password">Nhập lại mật khẩu mới</Label>
        <Input
          id="setup-confirm-password"
          name="confirmPassword"
          type="password"
          placeholder="••••••••"
          minLength={8}
          required
          autoComplete="new-password"
        />
      </div>

      <p className="text-xs text-slate-500">
        Mật khẩu nên có tối thiểu 8 ký tự, gồm chữ hoa, số và ký tự đặc biệt.
      </p>

      <Button type="submit" size="md">
        Thiết lập mật khẩu
      </Button>

      {state.error ? (
        <StatusAlert status={false} message={state.error} />
      ) : state.message ? (
        <StatusAlert status message={state.message} />
      ) : null}
    </form>
  );
}
