import { AdminSidebar } from '@/components/layout/AdminSidebar';
import { getServerSession } from '@/lib/auth';
import { redirect } from 'next/navigation';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession();
  if (!session) {
    redirect('/login');
  }

  return (
    <div className="flex min-h-screen bg-slate-100">
      <AdminSidebar />
      <main className="flex-1 p-4 pt-16 md:p-6 md:pt-6">{children}</main>
      {/* Push khi đang mở trang → toast; đồng bộ FCM token nếu đã cho phép thông báo */}
    </div>
  );
}
