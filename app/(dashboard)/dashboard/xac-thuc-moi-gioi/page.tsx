import Link from 'next/link';
import { getMyBrokerStatusAction } from '@/app/actions/broker-verification.actions';
import { BrokerVerificationPanel } from '@/components/dashboard/BrokerVerificationPanel';
import { LandlordVerificationPanel } from '@/components/dashboard/LandlordVerificationPanel';
import { NotificationBanner } from '@/components/ui/NotificationToast';
import { redirect } from 'next/navigation';
import { lockedVerifyRole } from '@/lib/broker-verification';

export const dynamic = 'force-dynamic';

type Tab = 'chu-nha' | 'moi-gioi';

/**
 * Xác thực vai trò người đăng (trang quản lý riêng):
 * người đăng mặc định là Khách lẻ (miễn phí 1 tin) — muốn là Chủ nhà hoặc Môi giới thì nộp hồ sơ ở đây, admin duyệt.
 */
export default async function RoleVerificationPage({ searchParams }: { searchParams?: { 'vai-tro'?: string } }) {
  const { status, error } = await getMyBrokerStatusAction();
  // Tab mặc định: môi giới nếu đang là / đang xin môi giới, còn lại là chủ nhà
  // Nhận cả link cũ ?vai-tro=chu-tro (trước khi thống nhất tên gọi "Chủ nhà")
  const rawRequested = searchParams?.['vai-tro'];
  const requested = rawRequested === 'chu-tro' ? 'chu-nha' : rawRequested;
  // Đã xác thực xong (chỉ 1 vai trò: Chủ nhà HOẶC Môi giới) → "Vai trò" được quản lý trong Cài đặt
  if (status && lockedVerifyRole(status)) redirect('/dashboard/settings?tab=vai-tro');
  const tab: Tab =
    requested === 'moi-gioi' || requested === 'chu-nha'
      ? requested
      : status?.hasPending && status.pendingTargetRole !== 'chu_nha'
        ? 'moi-gioi'
        : 'chu-nha';

  const tabs: Array<{ key: Tab; label: string; hint: string }> = [
    { key: 'chu-nha', label: 'Chủ nhà', hint: 'CCCD + giấy tờ đất / giấy chứng nhận kinh doanh' },
    { key: 'moi-gioi', label: 'Môi giới', hint: 'CCCD, chứng chỉ hành nghề (nâng cao)' },
  ];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Xác thực Chủ nhà / Môi giới</h1>
        <p className="text-sm text-slate-600">
          Mặc định bạn đăng tin với vai trò <b>Khách lẻ</b> (miễn phí 1 tin). Muốn đăng với vai trò Chủ nhà hoặc Môi giới,
          hãy nộp hồ sơ xác thực — quản trị viên duyệt rồi tài khoản được chuyển vai trò. Mỗi tài khoản chỉ được xác thực{' '}
          <b>một vai trò</b>: Chủ nhà <b>hoặc</b> Môi giới.
        </p>
      </div>

      <nav className="grid gap-2 sm:grid-cols-2" aria-label="Chọn vai trò xác thực">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={`/dashboard/xac-thuc-moi-gioi?vai-tro=${t.key}`}
            aria-current={tab === t.key ? 'page' : undefined}
            className={`rounded-xl border px-4 py-3 transition ${
              tab === t.key
                ? 'border-teal-600 bg-teal-50 ring-1 ring-teal-600/20'
                : 'border-slate-200 bg-white hover:border-slate-300'
            }`}
          >
            <span className={`block text-sm font-bold ${tab === t.key ? 'text-teal-800' : 'text-slate-800'}`}>
              Xác thực {t.label}
            </span>
            <span className="block text-xs text-slate-500">{t.hint}</span>
          </Link>
        ))}
      </nav>

      {!status ? (
        <NotificationBanner tone="error" message={error} />
      ) : tab === 'chu-nha' ? (
        <LandlordVerificationPanel status={status} />
      ) : (
        <BrokerVerificationPanel status={status} />
      )}
    </div>
  );
}
