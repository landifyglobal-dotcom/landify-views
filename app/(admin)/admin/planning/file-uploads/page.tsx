import { AdminPlanningMapFilesPanel } from '@/components/admin/planning-files/AdminPlanningMapFilesPanel';

export const metadata = { title: 'Quản lý file uploads | Quản trị' };
export const dynamic = 'force-dynamic';

export default function AdminPlanningFileUploadsPage() {
  return <AdminPlanningMapFilesPanel />;
}
