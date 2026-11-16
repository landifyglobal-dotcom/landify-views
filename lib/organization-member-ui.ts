import type { MyProfile } from '@/app/actions/profile.actions';

export const ORGANIZATION_LEADER_MEMBER_ROLES = new Set([
  'LEADER',
  'TEAM_LEAD',
  'ORG_LEADER',
  'OWNER',
  'ADMIN',
  'MANAGER',
]);

export function isOrganizationLeaderFromProfile(profile: MyProfile | null | undefined): boolean {
  if (!profile) return false;
  if (profile.canManageOrganization === true) return true;
  const rows = profile.organizationMemberships;
  if (!Array.isArray(rows) || rows.length === 0) return false;
  return rows.some((m) =>
    ORGANIZATION_LEADER_MEMBER_ROLES.has(String(m.memberRole || '').trim().toUpperCase()),
  );
}

/** Cá nhân đang thuộc tổ chức và không phải trưởng nhóm (theo memberRole / canManageOrganization). */
export function isOrganizationMemberOnlyFromProfile(profile: MyProfile | null | undefined): boolean {
  if (!profile) return false;
  const isOrgAccount =
    String(profile.accountType || '').toUpperCase() === 'ORGANIZATION' ||
    profile.isOrganizationAccount === true;
  if (isOrgAccount) return false;
  const hasMembership =
    Array.isArray(profile.organizationMemberships) && profile.organizationMemberships.length > 0;
  return hasMembership && !isOrganizationLeaderFromProfile(profile);
}

/** Tài khoản tổ chức (chủ nhóm) — không có trong `GET organization/members`, cần ghép vào picker lọc upload. */
export type OrganizationOwnerPickerRow = {
  accountId: number;
  fullname: string;
  email: string;
};

export function resolveOrganizationOwnerForMemberPicker(
  profile: MyProfile | null | undefined,
): OrganizationOwnerPickerRow | null {
  if (!profile) return null;
  const isOrgAccount =
    profile.isOrganizationAccount === true ||
    String(profile.accountType || '').toUpperCase() === 'ORGANIZATION';
  if (isOrgAccount) {
    return {
      accountId: profile.id,
      fullname: (profile.fullname || 'Tổ chức').trim() || 'Tổ chức',
      email: (profile.email || '').trim(),
    };
  }
  const orgId =
    profile.quotaSourceOrganizationId ?? profile.organizationUsage?.organizationAccountId ?? null;
  if (orgId == null || !Number.isFinite(Number(orgId))) return null;
  const usage = profile.organizationUsage;
  return {
    accountId: Number(orgId),
    fullname: (usage?.organizationName || 'Trưởng nhóm / tổ chức').trim() || 'Trưởng nhóm / tổ chức',
    email: (usage?.organizationEmail || '').trim(),
  };
}
