import { getPublicPaymentMethods } from '@/app/actions/admin-payment-methods.actions';
import {
  getMyBillingAction,
  getMyLandTransactionsAction,
  getMyTopupOrdersAction,
  getTopupPackagesAction,
} from '@/app/actions/package-billing.actions';
import { PackageBillingPanel } from '@/components/dashboard/PackageBillingPanel';

type SearchParams = { page?: string };

export default async function DashboardBillingPage({
  searchParams,
}: {
  searchParams?: SearchParams;
}) {
  const page = Math.max(1, Number(searchParams?.page) || 1);
  const [billing, transactions, topupPackages, topupOrders, paymentMethods] = await Promise.all([
    getMyBillingAction(),
    getMyLandTransactionsAction(page),
    getTopupPackagesAction(),
    getMyTopupOrdersAction(),
    getPublicPaymentMethods(),
  ]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-[var(--dash-fg)]">Thanh toán & gói cước</h1>
        <p className="mt-1 text-sm text-[var(--dash-muted)]">
          Nạp LAND theo gói (có khuyến mãi), rồi dùng LAND mua gói dịch vụ: số tin đăng và số ngày sử dụng.
        </p>
      </div>
      <PackageBillingPanel
        billing={billing.data}
        loadError={billing.error}
        transactions={transactions.items}
        pagination={transactions.pagination}
        topupPackages={topupPackages}
        topupOrders={topupOrders}
        paymentMethods={paymentMethods}
      />
    </div>
  );
}
