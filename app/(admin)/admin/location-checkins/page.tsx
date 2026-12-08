import { getAdminCheckinsAction } from '@/app/actions/location-checkin.actions';
import { AdminLocationCheckinsPanel } from '@/components/admin/AdminLocationCheckinsPanel';

type SearchParams = { tab?: string; listingId?: string; page?: string };

/** tab: pending (FLAGGED chưa xử lý) | all | APPROVED | REJECTED | FLAGGED */
const TABS = new Set(['pending', 'all', 'APPROVED', 'REJECTED', 'FLAGGED']);

export default async function AdminLocationCheckinsPage({ searchParams }: { searchParams?: SearchParams }) {
  const tabRaw = String(searchParams?.tab ?? 'pending');
  const tab = TABS.has(tabRaw) ? tabRaw : 'pending';
  const listingId = /^\d{1,18}$/.test(String(searchParams?.listingId ?? '')) ? String(searchParams?.listingId) : '';
  const page = Math.max(1, Number(searchParams?.page) || 1);

  const data = await getAdminCheckinsAction({
    pendingOnly: tab === 'pending',
    status: tab === 'pending' || tab === 'all' ? undefined : tab,
    listingId: listingId || undefined,
    page,
    limit: 20,
  });

  return <AdminLocationCheckinsPanel data={data} tab={tab} listingId={listingId} />;
}
