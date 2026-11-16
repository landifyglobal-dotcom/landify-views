import { getAppointmentsAction } from '@/app/actions/listing-appointments.actions';
import { AppointmentsPanel } from '@/components/dashboard/AppointmentsPanel';

type SearchParams = {
  tab?: string;
  page?: string;
};

export default async function DashboardAppointmentsPage({
  searchParams,
}: {
  searchParams?: SearchParams;
}) {
  const tab = searchParams?.tab === 'mine' ? 'mine' : 'received';
  const page = Math.max(1, Number(searchParams?.page) || 1);
  const data = await getAppointmentsAction(tab, page);

  return (
    <AppointmentsPanel
      tab={tab}
      items={data.items}
      total={data.total}
      page={data.page}
      totalPages={data.totalPages}
      error={data.error}
    />
  );
}
