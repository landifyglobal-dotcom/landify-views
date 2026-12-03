import { getPublicPaymentMethods } from '@/app/actions/admin-payment-methods.actions';
import { getMyTopupOrderAction } from '@/app/actions/package-billing.actions';
import { TopupOrderDetail } from '@/components/dashboard/TopupOrderDetail';
import { NotificationBanner } from '@/components/ui/NotificationToast';
import Link from 'next/link';

export default async function TopupOrderPage({ params }: { params: { code: string } }) {
  const [{ order, balance, error }, methods] = await Promise.all([
    getMyTopupOrderAction(params.code),
    getPublicPaymentMethods(),
  ]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--dash-fg)]">Đơn nạp LAND</h1>
          <p className="mt-1 text-sm text-[var(--dash-muted)]">
            Chuyển khoản theo thông tin bên dưới — hệ thống tự xác nhận qua SePay.
          </p>
        </div>
        <Link href="/dashboard/billing" className="text-sm font-semibold text-teal-700 hover:underline">
          ← Thanh toán & gói cước
        </Link>
      </div>
      {order ? (
        <TopupOrderDetail initialOrder={order} initialBalance={balance} methods={methods} />
      ) : (
        <NotificationBanner tone="error" message={error || 'Không tìm thấy đơn nạp.'} />
      )}
    </div>
  );
}
