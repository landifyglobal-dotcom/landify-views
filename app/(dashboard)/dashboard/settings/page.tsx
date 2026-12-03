import { getMyProfile } from '@/app/actions/profile.actions';
import { getMyPersonalProfileAction } from '@/app/actions/personal-profile.actions';
import { getPublicListingsByUser } from '@/app/actions/user-listings.actions';
import { toProfileListingCards } from '@/lib/profile-listings';
import { PersonalProfileEditor } from '@/components/dashboard/PersonalProfileEditor';
import { PersonalProfileLocked } from '@/components/dashboard/PersonalProfileLocked';
import { NotificationBanner } from '@/components/ui/NotificationToast';
import { getMyApiKeys } from '@/app/actions/api-keys.actions';
import { ChangePasswordForm, ProfileForm, SetInitialPasswordForm } from '@/components/auth';
import { ApiKeyManager } from '@/components/dashboard/ApiKeyManager';
import { FEATURE_API_KEYS } from '@/lib/features';
import { AppearanceSettingsPanel } from '@/components/dashboard/AppearanceSettingsPanel';
import { NotificationPreferencesPanel } from '@/components/dashboard/NotificationPreferencesPanel';
import { PushNotificationSettings } from '@/components/notifications/PushNotificationSettings';
import { getNotificationSettingsAction } from '@/app/actions/notification-preferences.actions';
import Link from 'next/link';
import { getMyBrokerStatusAction } from '@/app/actions/broker-verification.actions';
import { RoleInfoContent } from '@/components/dashboard/RoleInfoContent';
import { BrokerVerificationPanel } from '@/components/dashboard/BrokerVerificationPanel';
import { redirect } from 'next/navigation';

type SearchParams = {
  tab?: string;
};

export default async function SettingsPage({ searchParams }: { searchParams?: SearchParams }) {
  const profile = await getMyProfile();

  if (!profile) {
    redirect('/login');
  }

  // Vai trò đã xác thực (chỉ 1: Chủ nhà HOẶC Môi giới) → quản lý ở tab "Vai trò" của Cài đặt
  const posterRole = String(profile.posterRole || '').toLowerCase();
  const hasVerifiedRole = posterRole === 'chu_nha' || (posterRole === 'moi_gioi' && (profile.brokerLevel ?? 0) >= 1);

  const tab =
    searchParams?.tab === 'vai-tro' && hasVerifiedRole
      ? 'vai-tro'
      : searchParams?.tab === 'appearance'
      ? 'appearance'
      : searchParams?.tab === 'api-keys' && FEATURE_API_KEYS
        ? 'api-keys'
        : searchParams?.tab === 'password'
          ? 'password'
          : searchParams?.tab === 'notifications'
            ? 'notifications'
            : searchParams?.tab === 'public-profile'
              ? 'public-profile'
              : 'profile';
  const apiKeysData = tab === 'api-keys' ? await getMyApiKeys() : null;
  const notificationSettings = tab === 'notifications' ? await getNotificationSettingsAction() : null;
  const roleStatus = tab === 'vai-tro' ? await getMyBrokerStatusAction() : null;
  // Hồ sơ cá nhân chỉ dành cho môi giới đã xác thực — chưa đủ điều kiện thì không tải tin cho bản xem trước
  const canUsePersonalProfile = profile.posterRole === 'moi_gioi' && (profile.brokerLevel ?? 0) >= 1;
  const [personalProfile, previewListings] =
    tab === 'public-profile'
      ? await Promise.all([
          getMyPersonalProfileAction(),
          canUsePersonalProfile ? getPublicListingsByUser(profile.id, { limit: 24 }) : Promise.resolve(null),
        ])
      : [null, null];

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold text-[var(--dash-fg)]">Cài đặt</h1>

      <nav className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-2 shadow-sm">
        <Link
          href="/dashboard/settings?tab=profile"
          className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
            tab === 'profile'
              ? 'bg-teal-700 text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          Thông tin
        </Link>
        <Link
          href="/dashboard/settings?tab=public-profile"
          className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
            tab === 'public-profile'
              ? 'bg-teal-700 text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          Hồ sơ cá nhân
        </Link>
        <Link
          href="/dashboard/settings?tab=appearance"
          className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
            tab === 'appearance'
              ? 'bg-teal-700 text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          Giao diện
        </Link>
        <Link
          href="/dashboard/settings?tab=notifications"
          className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
            tab === 'notifications'
              ? 'bg-teal-700 text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          Thông báo
        </Link>
        {FEATURE_API_KEYS ? (
          <Link
            href="/dashboard/settings?tab=api-keys"
            className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
              tab === 'api-keys'
                ? 'bg-teal-700 text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            API Keys
          </Link>
        ) : null}
        {hasVerifiedRole ? (
          <Link
            href="/dashboard/settings?tab=vai-tro"
            className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
              tab === 'vai-tro' ? 'bg-teal-700 text-white' : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            Vai trò
          </Link>
        ) : null}
        <Link
          href="/dashboard/settings?tab=password"
          className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
            tab === 'password'
              ? 'bg-teal-700 text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          Mật khẩu
        </Link>
      </nav>

      {tab === 'vai-tro' ? (
        roleStatus?.status ? (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,28rem)_minmax(0,1fr)] lg:items-start">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-sm">
              <h2 className="mb-3 text-base font-semibold">Vai trò</h2>
              <RoleInfoContent status={roleStatus.status} />
            </section>
            {/* Môi giới cấp 1: nâng cấp Môi giới chuyên nghiệp ngay tại đây (cùng vai trò) */}
            {posterRole === 'moi_gioi' && roleStatus.status.brokerLevel < 2 ? (
              <BrokerVerificationPanel status={roleStatus.status} />
            ) : null}
          </div>
        ) : (
          <NotificationBanner tone="error" message={roleStatus?.error || 'Không tải được thông tin vai trò.'} />
        )
      ) : tab === 'appearance' ? (
        <AppearanceSettingsPanel />
      ) : tab === 'public-profile' ? (
        personalProfile?.data && !personalProfile.data.eligible ? (
          <PersonalProfileLocked posterRole={profile.posterRole ?? null} />
        ) : personalProfile?.data ? (
          <PersonalProfileEditor
            initial={personalProfile.data}
            account={{
              fullname: profile.fullname,
              avatarUrl: profile.avatarUrl ?? null,
              phone: profile.phone ?? null,
              email: profile.email,
              bio: profile.bio ?? null,
              brokerLevel: profile.brokerLevel ?? 0,
              brokerLevelLabel: profile.brokerLevelLabel ?? null,
              posterRole: profile.posterRole ?? null,
            }}
            preview={{
              accountId: profile.id,
              memberSince: profile.createdAt ?? null,
              listings: toProfileListingCards(previewListings?.items ?? []),
              listingTotal: previewListings?.total ?? 0,
            }}
            address={{
              provinceId: profile.provinceId ?? '',
              wardId: profile.wardId ?? '',
              addressDetail: profile.addressDetail ?? '',
            }}
          />
        ) : (
          <NotificationBanner tone="error" message={personalProfile?.error || 'Không tải được hồ sơ cá nhân.'} />
        )
      ) : tab === 'notifications' ? (
        <div className="space-y-4">
          <PushNotificationSettings />
          <NotificationPreferencesPanel
            initial={notificationSettings}
            email={profile.email}
            isEmailVerified={profile.isEmailVerified}
            isStaff={['ADMIN', 'MANAGER'].includes(String(profile.role || '').toUpperCase())}
          />
        </div>
      ) : tab === 'api-keys' ? (
        <ApiKeyManager data={apiKeysData} />
      ) : tab === 'password' ? (
        profile.hasPassword ? <ChangePasswordForm /> : <SetInitialPasswordForm />
      ) : (
        <ProfileForm
          email={profile.email}
          fullname={profile.fullname}
          phone={profile.phone ?? ''}
          avatarUrl={profile.avatarUrl ?? null}
          publicCode={profile.publicCode ?? null}
          idNumberMasked={profile.idNumberMasked ?? null}
          gender={profile.gender ?? null}
        />
      )}
    </div>
  );
}
