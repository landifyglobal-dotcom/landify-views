import {
  getOrganizationMembers,
  getPendingOrganizationInvitations,
} from '@/app/actions/organization.actions';
import { getMyProfile } from '@/app/actions/profile.actions';
import { InviteOrganizationMemberForm } from '@/components/dashboard/InviteOrganizationMemberForm';
import { OrganizationMemberList } from '@/components/dashboard/OrganizationMemberList';
import { PendingInvitationList } from '@/components/dashboard/PendingInvitationList';
import Link from 'next/link';
import { redirect } from 'next/navigation';

type SearchParams = {
  page?: string;
  pendingPage?: string;
  limit?: string;
};

export default async function OrganizationManagementPage({
  searchParams,
}: {
  searchParams?: SearchParams;
}) {
  const profile = await getMyProfile();
  if (!profile) {
    redirect('/login');
  }

  const isOrganization = String(profile.accountType || '').toUpperCase() === 'ORGANIZATION';
  const canManageOrganization =
    profile.canManageOrganization === true || profile.isOrganizationAccount === true || isOrganization;

  if (!canManageOrganization) {
    return (
      <section className="space-y-4">
        <h1 className="text-xl font-semibold text-slate-900">Quản lý tổ chức</h1>
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-5">
          <p className="text-sm text-amber-800">
            Tính năng này chỉ dành cho tài khoản <strong>Tổ chức</strong>. Vui lòng nâng cấp tài khoản để sử dụng.
          </p>
          <Link
            href="/dashboard/account-upgrade"
            className="mt-3 inline-block rounded-lg bg-amber-500 px-3 py-2 text-sm font-medium text-white hover:bg-amber-600"
          >
            Đi đến trang nâng cấp tài khoản
          </Link>
        </div>
      </section>
    );
  }

  const page = Math.max(1, Number(searchParams?.page || 1));
  const pendingPage = Math.max(1, Number(searchParams?.pendingPage || 1));
  const limit = Math.min(50, Math.max(5, Number(searchParams?.limit || 10)));

  const [membersResult, invitationsResult] = await Promise.all([
    getOrganizationMembers({ page, limit }),
    getPendingOrganizationInvitations({ page: pendingPage, limit }),
  ]);

  const memberPagination = membersResult?.pagination;
  const invitationPagination = invitationsResult?.pagination;
  const pendingItems = invitationsResult?.items || [];
  const hasPendingInvitations = pendingItems.length > 0;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-[var(--dash-fg)]">Quản lý tổ chức</h1>
        <p className="mt-1 text-sm text-[var(--dash-muted)]">
          Quản lý thành viên tổ chức và danh sách lời mời đang chờ phê duyệt.
        </p>
      </div>

      <InviteOrganizationMemberForm />
      <OrganizationMemberList items={membersResult?.items || []} />
      {memberPagination ? (
        <div className="flex items-center justify-end gap-2 text-sm">
          <Link
            href={`/dashboard/organization-management?page=${Math.max(1, memberPagination.page - 1)}&pendingPage=${pendingPage}&limit=${limit}`}
            className="rounded border border-slate-300 px-3 py-1.5 text-slate-700 hover:bg-slate-50"
          >
            Trang trước
          </Link>
          <span className="text-slate-600">
            {memberPagination.page}/{Math.max(1, memberPagination.totalPages)}
          </span>
          <Link
            href={`/dashboard/organization-management?page=${Math.min(memberPagination.totalPages || 1, memberPagination.page + 1)}&pendingPage=${pendingPage}&limit=${limit}`}
            className="rounded border border-slate-300 px-3 py-1.5 text-slate-700 hover:bg-slate-50"
          >
            Trang sau
          </Link>
        </div>
      ) : null}

      {hasPendingInvitations ? <PendingInvitationList items={pendingItems} /> : null}
      {hasPendingInvitations && invitationPagination ? (
        <div className="flex items-center justify-end gap-2 text-sm">
          <Link
            href={`/dashboard/organization-management?page=${page}&pendingPage=${Math.max(1, invitationPagination.page - 1)}&limit=${limit}`}
            className="rounded border border-slate-300 px-3 py-1.5 text-slate-700 hover:bg-slate-50"
          >
            Trang trước
          </Link>
          <span className="text-slate-600">
            {invitationPagination.page}/{Math.max(1, invitationPagination.totalPages)}
          </span>
          <Link
            href={`/dashboard/organization-management?page=${page}&pendingPage=${Math.min(invitationPagination.totalPages || 1, invitationPagination.page + 1)}&limit=${limit}`}
            className="rounded border border-slate-300 px-3 py-1.5 text-slate-700 hover:bg-slate-50"
          >
            Trang sau
          </Link>
        </div>
      ) : null}
    </div>
  );
}
