import { Sidebar } from '@/components/layout/Sidebar';
import { getServerSession } from '@/lib/auth';
import { redirect } from 'next/navigation';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession();
  if (!session) {
    redirect('/login');
  }

  return (
    <div className="flex min-h-screen bg-[var(--dash-bg)] text-[var(--dash-fg)]">
      <Sidebar />
      <main className="min-w-0 flex-1 p-4 pt-16 lg:p-6 lg:pt-6">{children}</main>
      {/* Push khi đang mở trang → toast; đồng bộ FCM token nếu đã cho phép thông báo */}
    </div>
  );
}
