import { getMyBillingAction } from '@/app/actions/package-billing.actions';
import {
  getMyServicePartnerAction,
  getServiceCategoriesAction,
  getServicePartnerPlansAction,
} from '@/app/actions/service-partners.actions';
import { ServicePartnerPanel } from '@/components/dashboard/ServicePartnerPanel';
import { NotificationBanner } from '@/components/ui/NotificationToast';

export const dynamic = 'force-dynamic';

export default async function ServicePartnerPage() {
  const [mine, categories, plans, billing] = await Promise.all([
    getMyServicePartnerAction(),
    getServiceCategoriesAction(),
    getServicePartnerPlansAction(),
    getMyBillingAction(),
  ]);
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Đối tác dịch vụ</h1>
        <p className="text-sm text-slate-600">
          Đăng ký dịch vụ vận chuyển, sửa chữa, lắp đặt… để được giới thiệu cho người tìm trọ tại các xã / phường bạn hoạt
          động. Sau khi hồ sơ được duyệt, duy trì hiển thị theo gói 1 / 3 / 6 tháng.
        </p>
      </div>
      {mine.error ? (
        <NotificationBanner tone="error" message={mine.error} />
      ) : (
        <ServicePartnerPanel
          partner={mine.partner}
          categories={categories}
          plans={plans}
          balance={billing.data?.wallet?.balance ?? null}
        />
      )}
    </div>
  );
}
