import {
  getPlanningUploadLimitAction,
  listPlanningFileUploadsAction,
} from '@/app/actions/admin-planning.actions';
import { AdminCadastralUploadsPanel } from '@/components/admin/AdminCadastralUploadsPanel';

export const dynamic = 'force-dynamic';

const PAGE_SIZE = 20;

export default async function AdminCadastralUploadPage({
  searchParams,
}: {
  searchParams?: { page?: string; upload?: string };
}) {
  const page = Math.max(1, Number(searchParams?.page) || 1);
  const uploadId = Number(searchParams?.upload);
  const openId = Number.isInteger(uploadId) && uploadId > 0 ? uploadId : null;
  const [uploads, limit] = await Promise.all([
    listPlanningFileUploadsAction({ page, pageSize: PAGE_SIZE }),
    getPlanningUploadLimitAction(),
  ]);

  return <AdminCadastralUploadsPanel uploads={uploads} maxBytes={limit.maxBytes} page={page} pageSize={PAGE_SIZE} openId={openId} />;
}
