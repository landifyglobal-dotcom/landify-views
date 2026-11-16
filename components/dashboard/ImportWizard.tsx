'use client';

import type { ActiveSubscription } from '@/app/actions/land.actions';
import { useImportWizardState } from '@/components/dashboard/import-wizard/state';
import { ImportWizardView } from '@/components/dashboard/import-wizard/view';
import type { OrganizationOwnerPickerRow } from '@/lib/organization-member-ui';

export function ImportWizard({
  accountType,
  activeSubscription,
  currentUser,
  enableOrgMemberUploadFilter,
  organizationOwnerForPicker,
}: {
  accountType: 'INDIVIDUAL' | 'ORGANIZATION';
  activeSubscription: ActiveSubscription | null;
  currentUser: {
    email: string;
    fullname: string;
  };
  /** Trưởng nhóm / tài khoản tổ chức: lọc theo thành viên + tải danh sách thành viên. */
  enableOrgMemberUploadFilter: boolean;
  /** Chủ tổ chức (tài khoản ORG hoặc org đang gắn quota) — bổ sung vào danh sách vì API members không trả. */
  organizationOwnerForPicker: OrganizationOwnerPickerRow | null;
}) {
  const state = useImportWizardState(
    activeSubscription,
    currentUser,
    accountType,
    enableOrgMemberUploadFilter,
    organizationOwnerForPicker,
  );
  return <ImportWizardView state={state} />;
}
