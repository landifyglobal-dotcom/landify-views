import { UserListingDetailPanel } from '@/components/dashboard/listings/UserListingDetailPanel';
import { getMyUserListing } from '@/app/actions/user-listings.actions';
import { notFound, redirect } from 'next/navigation';
import { getMyProfile } from '@/app/actions/profile.actions';

export default async function UserListingDetailPage({ params }: { params: { id: string } }) {
  const profile = await getMyProfile();
  if (!profile) redirect('/login');

  const listing = await getMyUserListing(params.id);
  if (!listing) notFound();

  return <UserListingDetailPanel listing={listing} />;
}
