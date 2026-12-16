import { getMyProfile } from '@/app/actions/profile.actions';
import { getMyApiKeys } from '@/app/actions/api-keys.actions';
import { ChangePasswordForm, ProfileForm, SetInitialPasswordForm } from '@/components/auth';
import { ApiKeyManager } from '@/components/dashboard/ApiKeyManager';
import { AppearanceSettingsPanel } from '@/components/dashboard/AppearanceSettingsPanel';
import { NotificationPreferences } from '@/components/dashboard/NotificationPreferences';
import { PushNotificationSettings } from '@/components/notifications/PushNotificationSettings';
import { getNotificationPrefsAction } from '@/app/actions/notification-preferences.actions';
import Link from 'next/link';
import { redirect } from 'next/navigation';

type SearchParams = {
  tab?: string;
};

export default async function SettingsPage({ searchParams }: { searchParams?: SearchParams }) {
  const profile = await getMyProfile();

  if (!profile) {
    redirect('/login');
  }

  const tab =
    searchParams?.tab === 'appearance'
      ? 'appearance'
      : searchParams?.tab === 'api-keys'
        ? 'api-keys'
        : searchParams?.tab === 'password'
          ? 'password'
          : searchParams?.tab === 'notifications'
            ? 'notifications'
        : 'profile';
  const apiKeysData = tab === 'api-keys' ? await getMyApiKeys() : null;
  const notificationPrefs = tab === 'notifications' ? await getNotificationPrefsAction() : null;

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

      {tab === 'appearance' ? (
        <AppearanceSettingsPanel />
      ) : tab === 'notifications' ? (
        <div className="space-y-4">
          <PushNotificationSettings minimal />
          <NotificationPreferences
            initial={notificationPrefs}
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
        />
      )}
    </div>
  );
}
