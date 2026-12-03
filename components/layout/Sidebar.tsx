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
  // Vai trò đã xác thực (chỉ 1: Chủ nhà HOẶC Môi giới) → mục menu mở modal "Thông tin vai trò" thay vì trang xác thực
  const posterRole = String(profile?.posterRole || '').toLowerCase();
  const verifiedRoleLabel =
    posterRole === 'chu_nha'
      ? 'Chủ nhà'
      : posterRole === 'moi_gioi' && (profile?.brokerLevel ?? 0) >= 1
        ? profile?.brokerLevelLabel || 'Môi giới'
        : null;

  return (
    <SidebarClient
      canManageOrganization={canManageOrganization}
      isOrganizationAccount={isOrganizationAccount}
      isOrganizationMember={isOrganizationMember}
      isOrganizationLeader={isOrganizationLeader}
      showReportsNav={showReportsNav}
      verifiedRoleLabel={verifiedRoleLabel}
      logoutAction={logoutAction}
    />
  );
}
