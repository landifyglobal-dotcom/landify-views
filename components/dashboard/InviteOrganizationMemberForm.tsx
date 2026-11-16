'use client';

import { inviteOrganizationMemberAction } from '@/app/actions/organization.actions';
import { NotificationBanner, ToastNotification } from '@/components/ui/NotificationToast';
import { useFormState } from 'react-dom';

const INITIAL = { error: null as string | null, message: null as string | null };

export function InviteOrganizationMemberForm() {
  const [state, formAction] = useFormState(inviteOrganizationMemberAction, INITIAL);

  return (
    <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-slate-900">Mời thành viên vào tổ chức</h2>
      <p className="text-sm text-slate-600">
        Nhập email để gửi lời mời. Nếu email chưa có tài khoản, hệ thống sẽ gửi link đăng ký.
      </p>

      <form action={formAction} className="flex flex-col gap-3 sm:flex-row">
        <input
          type="email"
          name="email"
          required
          placeholder="member@example.com"
          className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
        />
        <button
          type="submit"
          className="rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
        >
          Gửi lời mời
        </button>
      </form>

      <NotificationBanner message={state.error} tone="error" />
      <ToastNotification message={state.message} tone="success" title="Gửi lời mời thành công" />
    </section>
  );
}
