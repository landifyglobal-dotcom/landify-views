import { getMyProfile } from '@/app/actions/profile.actions';
import { logoutAction } from '@/app/actions/auth.actions';
import { hasMyReportsAction } from '@/app/actions/my-reports.actions';
import { SidebarClient } from '@/components/layout/SidebarClient';
import { isOrganizationLeaderFromProfile } from '@/lib/organization-member-ui';

export async function Sidebar() {
  const profile = await getMyProfile();
  const canManageOrganization = profile?.canManageOrganization === true;
  const isOrganizationAccount =
    String(profile?.accountType || '').toUpperCase() === 'ORGANIZATION' ||
    profile?.isOrganizationAccount === true;
  const organizationMemberships = Array.isArray(profile?.organizationMemberships)
    ? profile.organizationMemberships
    : [];
  const isOrganizationMember =
    !isOrganizationAccount && organizationMemberships.length > 0;
  const isOrganizationLeader = isOrganizationLeaderFromProfile(profile);
  const showReportsNav = profile ? await hasMyReportsAction() : false;

  return (
    <SidebarClient
      canManageOrganization={canManageOrganization}
      isOrganizationAccount={isOrganizationAccount}
      isOrganizationMember={isOrganizationMember}
      isOrganizationLeader={isOrganizationLeader}
      showReportsNav={showReportsNav}
      logoutAction={logoutAction}
    />
  );
}
