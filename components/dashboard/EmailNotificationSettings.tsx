'use client';

import { useState, useTransition } from 'react';
import {
  updateEmailNotificationPrefsAction,
  type EmailNotificationPrefs,
} from '@/app/actions/notification-preferences.actions';

type CategoryKey = Exclude<keyof EmailNotificationPrefs, 'enabled'>;

const CATEGORIES: Array<{ key: CategoryKey; title: string; hint: string; staffOnly?: boolean }> = [
  { key: 'listings', title: 'Tin đăng', hint: 'Tin được duyệt, bị từ chối, tạm ẩn hoặc bị xoá' },
  { key: 'appointments', title: 'Lịch xem phòng', hint: 'Yêu cầu mới, xác nhận, từ chối hoặc huỷ lịch' },
  { key: 'reports', title: 'Báo cáo', hint: 'Kết quả xử lý báo cáo bạn đã gửi' },
  { key: 'moderation', title: 'Kiểm duyệt', hint: 'Có tin mới chờ duyệt hoặc báo cáo vi phạm mới', staffOnly: true },
];

function Toggle({
  checked,
  disabled,
  label,
  onChange,
}: {
  checked: boolean;
  disabled?: boolean;
  label: string;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition focus-visible:ring-2 focus-visible:ring-teal-300 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 ${
        checked ? 'bg-teal-700' : 'bg-slate-300'
      }`}
    >
      <span
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
          checked ? 'left-[22px]' : 'left-0.5'
        }`}
      />
    </button>
  );
}

/** Tuỳ chọn nhận thông báo qua email — lưu ngay khi bật / tắt. */
export function EmailNotificationSettings({
  initial,
  email,
  isEmailVerified = true,
  isStaff = false,
}: {
  initial: EmailNotificationPrefs | null;
  email?: string | null;
  isEmailVerified?: boolean;
  isStaff?: boolean;
}) {
  const [prefs, setPrefs] = useState<EmailNotificationPrefs | null>(initial);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  if (!prefs) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-500 shadow-sm">
        Không tải được tuỳ chọn thông báo. Vui lòng thử lại sau.
      </section>
    );
  }

  const update = (patch: Partial<EmailNotificationPrefs>) => {
    const previous = prefs;
    setPrefs({ ...prefs, ...patch }); // cập nhật ngay, lỗi thì hoàn lại
    setError(null);
    setSaved(false);
    startTransition(async () => {
      const res = await updateEmailNotificationPrefsAction(patch);
      if (!res.ok) {
        setPrefs(previous);
        setError(res.error);
        return;
      }
      setPrefs(res.prefs);
      setSaved(true);
    });
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-start justify-between gap-4 p-5">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900">Nhận thông báo qua email</h2>
          <p className="mt-1 text-sm text-slate-500">
            {email ? (
              <>
                Gửi tới <span className="font-medium break-all text-slate-700">{email}</span>
              </>
            ) : (
              'Tài khoản chưa có email.'
            )}
          </p>
        </div>
        <Toggle checked={prefs.enabled} label="Nhận thông báo qua email" onChange={(enabled) => update({ enabled })} />
      </div>

      {email && !isEmailVerified ? (
        <p className="mx-5 mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Email của bạn chưa được xác minh nên có thể không nhận được thư.
        </p>
      ) : null}

      <ul className={`divide-y divide-slate-100 border-t border-slate-100 ${prefs.enabled ? '' : 'opacity-50'}`}>
        {CATEGORIES.filter((c) => !c.staffOnly || isStaff).map((c) => (
          <li key={c.key} className="flex items-center justify-between gap-4 px-5 py-3.5">
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-800">{c.title}</p>
              <p className="text-xs text-slate-500">{c.hint}</p>
            </div>
            <Toggle
              checked={prefs.enabled && prefs[c.key]}
              disabled={!prefs.enabled}
              label={`Email về ${c.title}`}
              onChange={(value) => update({ [c.key]: value })}
            />
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
        <p>Email bảo mật (đổi mật khẩu, xác minh tài khoản) luôn được gửi. Thông báo trong ứng dụng không bị ảnh hưởng.</p>
        <p aria-live="polite" className={error ? 'font-medium text-rose-600' : 'font-medium text-teal-700'}>
          {error ?? (pending ? 'Đang lưu…' : saved ? 'Đã lưu' : '')}
        </p>
      </div>
    </section>
  );
}
