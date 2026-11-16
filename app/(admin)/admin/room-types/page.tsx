import { AdminRoomTypesPanel } from '@/components/admin/AdminRoomTypesPanel';
import { getAdminRoomTypesAction } from '@/app/actions/admin-room-types.actions';

export default async function AdminRoomTypesPage() {
  const roomTypes = await getAdminRoomTypesAction();
  return <AdminRoomTypesPanel roomTypes={roomTypes} />;
}
