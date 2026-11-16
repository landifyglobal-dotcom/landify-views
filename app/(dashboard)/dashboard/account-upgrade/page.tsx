import { getAccountTypeSwitchFees, getMyProfile } from '@/app/actions/profile.actions';
import { getLandWallet } from '@/app/actions/land.actions';
import { AccountUpgradeForm } from '@/components/dashboard/AccountUpgradeForm';
import { isOrganizationLeaderFromProfile } from '@/lib/organization-member-ui';
import { redirect } from 'next/navigation';

export default async function AccountUpgradePage() {
  const [profile, switchFees, wallet] = await Promise.all([
    getMyProfile(),
    getAccountTypeSwitchFees(),
    getLandWallet(),
  ]);

  if (!profile) {
    redirect('/login');
  }

  const isOrganizationAccount =
    String(profile.accountType || '').toUpperCase() === 'ORGANIZATION' ||
    profile.isOrganizationAccount === true;
  const isOrganizationLeader = isOrganizationLeaderFromProfile(profile);
  const canAccessAccountUpgrade = !isOrganizationAccount || isOrganizationLeader;
  if (!canAccessAccountUpgrade) {
    redirect('/dashboard');
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold text-slate-900">Quản lý nâng cấp tài khoản</h1>
      <p className="text-sm text-slate-600">
        Đăng ký chuyển đổi giữa tài khoản cá nhân và tổ chức ngay trong khu quản lý customer.
      </p>

      <AccountUpgradeForm
        currentAccountType={profile.accountType}
        switchFees={switchFees}
        currentLandBalance={wallet?.landBalance ?? 0}
      />
    </div>
  );
}
