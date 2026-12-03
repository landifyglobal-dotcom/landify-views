import {
  getAdminAccountBillingAction,
  getAdminLandWalletsAction,
} from '@/app/actions/admin-billing.actions';
import { getAdminSystemSettings } from '@/app/actions/admin-system-settings.actions';
import { AdminLandWalletsPanel } from '@/components/admin/AdminLandWalletsPanel';

type SearchParams = { q?: string; page?: string; id?: string };

export default async function AdminLandWalletsPage({
  searchParams,
}: {
  searchParams?: SearchParams;
}) {
  const search = String(searchParams?.q ?? '').trim();
  const page = Math.max(1, Number(searchParams?.page) || 1);
  const selectedId = Number(searchParams?.id);
  const hasSelection = Number.isInteger(selectedId) && selectedId > 0;

  const [list, detail, settings] = await Promise.all([
    getAdminLandWalletsAction({ search, page }),
    hasSelection ? getAdminAccountBillingAction(selectedId) : Promise.resolve(null),
    getAdminSystemSettings(),
  ]);

  return (
    <AdminLandWalletsPanel
      rows={list.items}
      pagination={list.pagination}
      search={search}
      selectedId={hasSelection ? selectedId : null}
      detail={detail?.data ?? null}
      detailError={detail?.error ?? null}
      forbidden={list.forbidden}
      loadError={list.error}
      landVndRate={Number(settings.land_vnd_rate) > 0 ? Number(settings.land_vnd_rate) : 1000}
    />
  );
}
