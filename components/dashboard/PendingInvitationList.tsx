'use client';

import {
  cancelOrganizationInvitationAction,
  resendOrganizationInvitationAction,
  type OrganizationInvitation,
} from '@/app/actions/organization.actions';
import { NotificationBanner, ToastNotification } from '@/components/ui/NotificationToast';
import { useMemo, useState } from 'react';
import { useFormState } from 'react-dom';

const INITIAL = { error: null as string | null, message: null as string | null };

export function PendingInvitationList({ items }: { items: OrganizationInvitation[] }) {
  const [keyword, setKeyword] = useState('');
  const [resendState, resendAction] = useFormState(resendOrganizationInvitationAction, INITIAL);
  const [cancelState, cancelAction] = useFormState(cancelOrganizationInvitationAction, INITIAL);

  const filteredItems = useMemo(() => {
    const normalized = keyword.trim().toLowerCase();
    if (!normalized) return items;
    return items.filter((invitation) => invitation.invitedEmail.toLowerCase().includes(normalized));
  }, [items, keyword]);

  return (
    <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-slate-900">Lời mời đang chờ (PENDING)</h2>
        <span className="text-sm text-slate-500">{filteredItems.length} lời mời</span>
      </div>

      <input
        type="text"
        value={keyword}
        onChange={(event) => setKeyword(event.target.value)}
        placeholder="Tìm lời mời theo email..."
        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 outline-none ring-teal-600 focus:border-teal-600 focus:ring"
      />

      <NotificationBanner message={resendState.error || cancelState.error} tone="error" />
      <ToastNotification
        message={resendState.message || cancelState.message}
        tone="success"
        title="Đã cập nhật lời mời"
      />

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead>
            <tr className="text-left text-slate-500">
              <th className="px-2 py-2 font-medium">Email được mời</th>
              <th className="px-2 py-2 font-medium">Ngày tạo</th>
              <th className="px-2 py-2 font-medium">Hết hạn</th>
              <th className="px-2 py-2 font-medium text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredItems.map((invitation) => (
              <tr key={invitation.invitationId}>
                <td className="px-2 py-2 text-slate-800">{invitation.invitedEmail}</td>
                <td className="px-2 py-2 text-slate-600">
                  {new Date(invitation.createdAt).toLocaleString('vi-VN')}
                </td>
                <td className="px-2 py-2 text-slate-600">
                  {new Date(invitation.expiresAt).toLocaleString('vi-VN')}
                </td>
                <td className="px-2 py-2">
                  <div className="flex items-center justify-end gap-2">
                    <form action={resendAction}>
                      <input type="hidden" name="invitationId" value={invitation.invitationId} />
                      <button
                        type="submit"
                        className="rounded border border-teal-200 px-2.5 py-1 text-xs text-teal-700 hover:bg-teal-50"
                      >
                        Mời lại
                      </button>
                    </form>
                    <form action={cancelAction}>
                      <input type="hidden" name="invitationId" value={invitation.invitationId} />
                      <button
                        type="submit"
                        className="rounded border border-red-200 px-2.5 py-1 text-xs text-red-600 hover:bg-red-50"
                      >
                        Huỷ lời mời
                      </button>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
            {filteredItems.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-2 py-6 text-center text-slate-500">
                  Không tìm thấy lời mời phù hợp.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </section>
  );
}
