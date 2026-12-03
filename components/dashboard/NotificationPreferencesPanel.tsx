'use client';

import {
  updateNotificationSettingsAction,
  type ChannelPrefs,
  type NotificationCategory,
  type NotificationChannel,
  type NotificationSettings,
} from '@/app/actions/notification-preferences.actions';
import { cn } from '@/lib/cn';
import { useState, useTransition } from 'react';

type Category = {
  key: NotificationCategory;
  icon: string;
  title: string;
  hint: string;
  /** Kênh danh mục này thực sự có gửi (kênh khác hiện "—") */
  channels: NotificationChannel[];
  staffOnly?: boolean;
};

const CATEGORIES: Category[] = [
  {
    key: 'listings',
    icon: '🏠',
    title: 'Tin đăng',
    hint: 'Gửi duyệt, được duyệt, bị từ chối, tạm ẩn, gia hạn hoặc bị xoá',
    channels: ['email', 'push'],
  },
  {
    key: 'appointments',
    icon: '📅',
    title: 'Lịch xem phòng',
    hint: 'Yêu cầu mới, xác nhận, từ chối hoặc huỷ lịch',
    channels: ['email', 'push'],
  },
  {
    key: 'reports',
    icon: '🚩',
    title: 'Báo cáo',
    hint: 'Kết quả xử lý báo cáo bạn đã gửi',
    channels: ['email', 'push'],
  },
  {
    key: 'search_alerts',
    icon: '🔎',
    title: 'Tìm trọ',
    hint: 'Có phòng mới phù hợp yêu cầu tìm trọ bạn đã đăng ký trên bản đồ',
    channels: ['email', 'push'],
  },
  {
    key: 'system',
    icon: '📣',
    title: 'Thông báo hệ thống & khuyến mãi',
    hint: 'Tin tức, chương trình khuyến mãi, thông báo chung từ LANDIFY',
    channels: ['push'],
  },
  {
    key: 'moderation',
    icon: '🛡️',
    title: 'Kiểm duyệt',
    hint: 'Tin mới chờ duyệt, báo cáo vi phạm, hồ sơ xác thực mới',
    channels: ['email', 'push'],
    staffOnly: true,
  },
];

const CHANNELS: Array<{ key: NotificationChannel; icon: string; title: string; short: string }> = [
  { key: 'email', icon: '✉️', title: 'Email', short: 'Email' },
  { key: 'push', icon: '📲', title: 'Thông báo đẩy (FCM)', short: 'Đẩy' },
];

function Toggle({
  checked,
  disabled,
  label,
  size = 'md',
  onChange,
}: {
  checked: boolean;
  disabled?: boolean;
  label: string;
  size?: 'sm' | 'md';
  onChange: (next: boolean) => void;
}) {
  const sm = size === 'sm';
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative shrink-0 rounded-full transition focus-visible:ring-2 focus-visible:ring-teal-300 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40',
        sm ? 'h-5 w-9' : 'h-6 w-11',
        checked ? 'bg-teal-700' : 'bg-slate-300',
      )}
    >
      <span
        className={cn(
          'absolute top-0.5 rounded-full bg-white shadow transition-all',
          sm ? 'h-4 w-4' : 'h-5 w-5',
          checked ? (sm ? 'left-[18px]' : 'left-[22px]') : 'left-0.5',
        )}
      />
    </button>
  );
}

/** Tài khoản quản trị: luôn nhận đầy đủ — chỉ thông tin, không có công tắc */
function StaffNotificationNotice({ email }: { email?: string | null }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-base font-semibold text-slate-900">Nhận thông báo</h2>
      <p className="mt-1 text-sm text-slate-600">
        Tài khoản quản trị (ADMIN / MANAGER) <b>luôn nhận đầy đủ mọi thông báo</b> qua cả hai kênh — để không bỏ lỡ tin
        chờ duyệt, báo cáo vi phạm, hồ sơ xác thực và thông báo hệ thống.
      </p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {CHANNELS.map((ch) => (
          <div
            key={ch.key}
            className="flex items-start gap-2 rounded-xl border border-teal-200 bg-teal-50/50 px-3 py-2.5 text-sm"
          >
            <span aria-hidden>{ch.icon}</span>
            <div className="min-w-0">
              <p className="font-semibold text-slate-900">
                {ch.title} <span className="ml-1 text-xs font-semibold text-teal-700">● Luôn bật</span>
              </p>
              <p className="text-xs text-slate-500">
                {ch.key === 'email' ? (
                  email ? (
                    <>
                      Gửi tới <span className="font-medium break-all text-slate-700">{email}</span>
                    </>
                  ) : (
                    'Tài khoản chưa có email — thêm email trong Hồ sơ để nhận.'
                  )
                ) : (
                  'Tới các trình duyệt / thiết bị đã bật thông báo ở khung phía trên.'
                )}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/**
 * Cài đặt › Thông báo: chọn kênh nhận (Email, Thông báo đẩy FCM) và danh mục muốn nhận trên từng kênh.
 * Lưu ngay khi bật / tắt (cập nhật lạc quan, lỗi thì hoàn lại).
 */
export function NotificationPreferencesPanel({
  initial,
  email,
  isEmailVerified = true,
  isStaff = false,
}: {
  initial: NotificationSettings | null;
  email?: string | null;
  isEmailVerified?: boolean;
  isStaff?: boolean;
}) {
  const [settings, setSettings] = useState<NotificationSettings | null>(initial);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  if (!settings) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-500 shadow-sm">
        Không tải được tuỳ chọn thông báo. Vui lòng thử lại sau.
      </section>
    );
  }

  const update = (channel: NotificationChannel, patch: Partial<ChannelPrefs>) => {
    const previous = settings;
    setSettings({ ...settings, [channel]: { ...settings[channel], ...patch } });
    setError(null);
    setSaved(false);
    startTransition(async () => {
      const res = await updateNotificationSettingsAction({ [channel]: patch });
      if (!res.ok) {
        setSettings(previous);
        setError(res.error);
        return;
      }
      setSettings(res.settings);
      setSaved(true);
    });
  };

  // ADMIN / MANAGER: mặc định nhận đầy đủ email + FCM, không hiện tuỳ chọn
  if (settings.locked) return <StaffNotificationNotice email={email} />;

  const categories = CATEGORIES.filter((c) => !c.staffOnly || isStaff);

  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2 px-5 pt-5">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900">Tuỳ chọn nhận thông báo</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Chọn kênh nhận và loại thông báo bạn muốn nhận trên từng kênh.
          </p>
        </div>
        <p aria-live="polite" className={cn('text-xs font-medium', error ? 'text-rose-600' : 'text-teal-700')}>
          {error ?? (pending ? 'Đang lưu…' : saved ? '✓ Đã lưu' : '')}
        </p>
      </div>

      {/* Kênh nhận */}
      <div className="grid gap-3 p-5 sm:grid-cols-2">
        {CHANNELS.map((ch) => {
          const on = settings[ch.key].enabled;
          return (
            <div
              key={ch.key}
              className={cn(
                'flex items-start justify-between gap-3 rounded-xl border p-4 transition',
                on ? 'border-teal-200 bg-teal-50/50' : 'border-slate-200 bg-slate-50',
              )}
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900">
                  <span aria-hidden className="mr-1.5">
                    {ch.icon}
                  </span>
                  {ch.title}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {ch.key === 'email' ? (
                    email ? (
                      <>
                        Gửi tới <span className="font-medium break-all text-slate-700">{email}</span>
                      </>
                    ) : (
                      'Tài khoản chưa có email — thêm email trong Hồ sơ để nhận.'
                    )
                  ) : (
                    'Tới các trình duyệt / thiết bị đã bật thông báo ở khung phía trên.'
                  )}
                </p>
                {ch.key === 'email' && email && !isEmailVerified ? (
                  <p className="mt-1.5 text-xs font-medium text-amber-700">
                    Email chưa được xác minh nên có thể không nhận được thư.
                  </p>
                ) : null}
              </div>
              <Toggle
                checked={on}
                label={`Nhận thông báo qua ${ch.title}`}
                onChange={(enabled) => update(ch.key, { enabled })}
              />
            </div>
          );
        })}
      </div>

      {/* Danh mục × kênh */}
      <div className="border-t border-slate-100">
        <div className="grid grid-cols-[minmax(0,1fr)_64px_64px] items-center gap-2 bg-slate-50 px-5 py-2 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
          <span>Danh mục thông báo</span>
          {CHANNELS.map((ch) => (
            <span key={ch.key} className="text-center">
              {ch.short}
            </span>
          ))}
        </div>
        <ul className="divide-y divide-slate-100">
          {categories.map((c) => (
            <li key={c.key} className="grid grid-cols-[minmax(0,1fr)_64px_64px] items-center gap-2 px-5 py-3">
              <div className="flex min-w-0 items-start gap-2.5">
                <span aria-hidden className="mt-0.5 text-base leading-none">
                  {c.icon}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-800">{c.title}</p>
                  <p className="text-xs text-slate-500">{c.hint}</p>
                </div>
              </div>
              {CHANNELS.map((ch) => {
                const prefs = settings[ch.key];
                if (!c.channels.includes(ch.key)) {
                  return (
                    <span
                      key={ch.key}
                      className="text-center text-sm text-slate-300"
                      title={`${c.title} không gửi qua ${ch.title}`}
                    >
                      —
                    </span>
                  );
                }
                return (
                  <span key={ch.key} className="flex justify-center">
                    <Toggle
                      size="sm"
                      checked={prefs.enabled && prefs[c.key]}
                      disabled={!prefs.enabled}
                      label={`${c.title} qua ${ch.title}`}
                      onChange={(value) => update(ch.key, { [c.key]: value })}
                    />
                  </span>
                );
              })}
            </li>
          ))}
        </ul>
      </div>

      <div className="space-y-1 border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
        <p>
          <b className="font-semibold text-slate-600">Luôn gửi:</b> thông báo bảo mật tài khoản (đổi mật khẩu, xác
          minh), kết quả xét duyệt xác thực môi giới / đối tác dịch vụ và thông báo hệ thống quan trọng (⚡ Gửi ngay).
        </p>
        <p>Thông báo trong ứng dụng (biểu tượng chuông) luôn hiển thị, không phụ thuộc các tuỳ chọn trên.</p>
      </div>
    </section>
  );
}
