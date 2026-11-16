'use client';

import {
  ChangePasswordFormState,
  changePasswordAction,
} from '@/app/actions/profile.actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { StatusAlert } from '@/components/ui/StatusAlert';
import { useFormState } from 'react-dom';

const INITIAL_STATE: ChangePasswordFormState = { error: null, message: null };

export function ChangePasswordForm() {
  const [state, formAction] = useFormState(changePasswordAction, INITIAL_STATE);

  return (
    <form action={formAction} className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="space-y-1.5">
        <Label htmlFor="current-password">Mật khẩu hiện tại</Label>
        <Input
          id="current-password"
          name="currentPassword"
          type="password"
          placeholder="••••••••"
          minLength={8}
          required
          autoComplete="current-password"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="new-password">Mật khẩu mới</Label>
        <Input
          id="new-password"
          name="newPassword"
          type="password"
          placeholder="••••••••"
          minLength={8}
          required
          autoComplete="new-password"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="confirm-password">Nhập lại mật khẩu mới</Label>
        <Input
          id="confirm-password"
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
        Cập nhật mật khẩu
      </Button>

      {state.error ? (
        <StatusAlert status={false} message={state.error} />
      ) : state.message ? (
        <StatusAlert status message={state.message} />
      ) : null}
    </form>
  );
}
