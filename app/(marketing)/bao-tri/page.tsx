import Link from 'next/link';
import { AppLogo } from '@/components/layout/AppLogo';

export default function MaintenancePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-16 text-center">
      <AppLogo variant="full" size="md" />
      <h1 className="mt-8 font-display text-3xl font-bold text-slate-900">
        Hệ thống đang bảo trì
      </h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-600">
        LANDIFI tạm dừng truy cập công khai để nâng cấp dịch vụ. Vui lòng quay lại
        sau ít phút. Xin cảm ơn sự thông cảm của bạn.
      </p>
      <Link
        href="/"
        className="mt-8 rounded-lg bg-[#0F766E] px-5 py-2.5 text-sm font-semibold text-white hover:brightness-105"
      >
        Thử lại trang chủ
      </Link>
    </main>
  );
}
