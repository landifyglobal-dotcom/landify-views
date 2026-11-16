'use client';

import { removeOrganizationMemberAction, type OrganizationMember } from '@/app/actions/organization.actions';
import { NotificationBanner, ToastNotification } from '@/components/ui/NotificationToast';
import { useMemo, useState } from 'react';
import { useFormState } from 'react-dom';

const INITIAL = { error: null as string | null, message: null as string | null };

export function OrganizationMemberList({ items }: { items: OrganizationMember[] }) {
  const [state, formAction] = useFormState(removeOrganizationMemberAction, INITIAL);
  const [keyword, setKeyword] = useState('');
  const [memberToRemove, setMemberToRemove] = useState<OrganizationMember | null>(null);

  const filteredItems = useMemo(() => {
    const normalized = keyword.trim().toLowerCase();
    if (!normalized) return items;
    return items.filter((member) => member.email.toLowerCase().includes(normalized));
  }, [items, keyword]);

  return (
    <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-slate-900">Danh sách thành viên tổ chức</h2>
        <span className="text-sm text-slate-500">{filteredItems.length} thành viên</span>
      </div>

      <div>
        <input
          type="text"
          value={keyword}
          onChange={(event) => setKeyword(event.target.value)}
          placeholder="Tìm thành viên theo email..."
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 outline-none ring-teal-600 focus:border-teal-600 focus:ring"
        />
      </div>

      <NotificationBanner message={state.error} tone="error" />
      <ToastNotification message={state.message} tone="success" title="Cập nhật thành viên thành công" />

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead>
            <tr className="text-left text-slate-500">
              <th className="px-2 py-2 font-medium">Họ tên</th>
              <th className="px-2 py-2 font-medium">Email</th>
              <th className="px-2 py-2 font-medium">Role</th>
              <th className="px-2 py-2 font-medium">Ngày tham gia</th>
              <th className="px-2 py-2 font-medium text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredItems.map((member) => (
              <tr key={member.memberAccountId}>
                <td className="px-2 py-2 text-slate-800">{member.fullname || '—'}</td>
                <td className="px-2 py-2 text-slate-700">{member.email}</td>
                <td className="px-2 py-2 text-slate-700">{member.role}</td>
                <td className="px-2 py-2 text-slate-600">
                  {member.joinedAt ? new Date(member.joinedAt).toLocaleDateString('vi-VN') : '—'}
                </td>
                <td className="px-2 py-2 text-right">
                  <button
                    type="button"
                    onClick={() => setMemberToRemove(member)}
                    className="rounded border border-red-200 px-2.5 py-1 text-xs text-red-600 hover:bg-red-50"
                  >
                    Xoá khỏi tổ chức
                  </button>
                </td>
              </tr>
            ))}
            {filteredItems.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-2 py-6 text-center text-slate-500">
                  Không tìm thấy thành viên phù hợp.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      {memberToRemove ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 px-4">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl">
            <h3 className="text-base font-semibold text-slate-900">Xác nhận xoá thành viên</h3>
            <p className="mt-2 text-sm text-slate-600">
              Bạn có chắc muốn xoá <strong>{memberToRemove.email}</strong> khỏi tổ chức?
            </p>
            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setMemberToRemove(null)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
              >
                Huỷ
              </button>
              <form action={formAction}>
                <input type="hidden" name="memberAccountId" value={memberToRemove.memberAccountId} />
                <button
                  type="submit"
                  onClick={() => setMemberToRemove(null)}
                  className="rounded-lg bg-red-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-700"
                >
                  Xác nhận xoá
                </button>
              </form>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
