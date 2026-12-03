import { MaintenanceGate } from '@/components/layout/MaintenanceGate';
import { FloatingSupportButtons } from '@/components/listings/FloatingSupportButtons';
import { getAccessToken } from '@/lib/cookies';

export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const isLoggedIn = Boolean(getAccessToken());
  return (
    <div className="min-h-screen">
      <MaintenanceGate>
        {children}
        {/* Đăng ký tìm trọ + Zalo hỗ trợ: mọi trang phía khách, tự ẩn ở /maps (xem FloatingSupportButtons) */}
        <FloatingSupportButtons isLoggedIn={isLoggedIn} />
      </MaintenanceGate>
    </div>
  );
}
