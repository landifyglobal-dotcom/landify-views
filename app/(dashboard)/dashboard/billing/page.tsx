import {
  getActiveServicePackagesForBilling,
  getActiveTopupPacketsForBilling,
  getLandTransactions,
  getLandWallet,
  getMyTopupPayments,
} from '@/app/actions/land.actions';
import { getMyProfile } from '@/app/actions/profile.actions';
import { BillingPanel } from '@/components/dashboard/BillingPanel';
import { isOrganizationLeaderFromProfile } from '@/lib/organization-member-ui';
import Link from 'next/link';
import { redirect } from 'next/navigation';

type SearchParams = {
  page?: string;
  limit?: string;
};

export default async function DashboardBillingPage({
  searchParams,
}: {
  searchParams?: SearchParams;
}) {
  const page = Math.max(1, Number(searchParams?.page || 1));
  const limit = Math.min(50, Math.max(5, Number(searchParams?.limit || 10)));

  const profile = await getMyProfile();
  const isOrganizationAccount =
    String(profile?.accountType || '').toUpperCase() === 'ORGANIZATION' ||
    profile?.isOrganizationAccount === true;
  const isOrganizationLeader = isOrganizationLeaderFromProfile(profile);
  const canAccessBilling = !isOrganizationAccount || isOrganizationLeader;
  if (!canAccessBilling) {
    redirect('/dashboard');
  }
  const accountType =
    profile?.accountType === 'ORGANIZATION' ? 'ORGANIZATION' : 'INDIVIDUAL';

  const [wallet, topupPackets, servicePackages, topupResult, landTxResult] = await Promise.all([
    getLandWallet(),
    getActiveTopupPacketsForBilling(),
    getActiveServicePackagesForBilling(accountType),
    getMyTopupPayments({ page, limit }),
    getLandTransactions({ page: 1, limit: 30 }),
  ]);

  const pagination = topupResult?.pagination;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-[var(--dash-fg)]">Billing LAND</h1>
        <p className="mt-1 text-sm text-[var(--dash-muted)]">
          Nạp LAND (chuyển khoản) và mua gói dịch vụ (trừ LAND) là hai luồng riêng. Theo dõi số dư và lịch sử nạp bên dưới.
        </p>
      </div>

      <BillingPanel
        wallet={wallet}
        topupPackets={topupPackets}
        servicePackages={servicePackages}
        topupPayments={topupResult?.items || []}
        landTransactions={landTxResult?.items || []}
        accountType={accountType}
        historyPagination={
          pagination ? (
            <div className="flex flex-wrap items-center justify-end gap-2 text-sm">
              <Link
                href={`/dashboard/billing?page=${Math.max(1, pagination.page - 1)}&limit=${limit}`}
                className="rounded border border-slate-300 bg-white px-3 py-1.5 text-slate-700 hover:bg-slate-50"
              >
                Trang trước
              </Link>
              <span className="text-[var(--dash-muted)]">
                {pagination.page}/{Math.max(1, pagination.totalPages)}
              </span>
              <Link
                href={`/dashboard/billing?page=${Math.min(pagination.totalPages || 1, pagination.page + 1)}&limit=${limit}`}
                className="rounded border border-slate-300 bg-white px-3 py-1.5 text-slate-700 hover:bg-slate-50"
              >
                Trang sau
              </Link>
            </div>
          ) : null
        }
      />
    </div>
  );
}
