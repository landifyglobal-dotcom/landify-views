'use client';

import { updateNotificationPrefsAction } from '@/app/actions/notification-preferences.actions';
import {
  PREF_CATEGORIES,
  PREF_CHANNELS,
  type NotificationPrefs,
  type NotificationPrefsPatch,
  type PrefCategory,
  type PrefChannel,
} from '@/lib/notification-preferences';
import { cn } from '@/lib/cn';
import { useRef, useState, useTransition } from 'react';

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
      className={cn(
        'relative h-6 w-11 shrink-0 rounded-full transition focus-visible:ring-2 focus-visible:ring-teal-300 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40',
        checked ? 'bg-teal-700' : 'bg-slate-300',
      )}
    >
      <span
        className={cn(
          'absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all',
          checked ? 'left-[22px]' : 'left-0.5',
        )}
      />
    </button>
  );
}

/** Cột kênh: biểu tượng + tên (ẩn tên chữ trên màn hẹp) */
const GRID = 'grid grid-cols-[minmax(0,1fr)_repeat(3,3.25rem)] items-center gap-x-1 sm:grid-cols-[minmax(0,1fr)_repeat(3,5.5rem)]';

/**
 * Cài đặt › Thông báo: chọn kênh nhận (trong ứng dụng / đẩy / email) và loại thông báo.
 * Mỗi công tắc lưu ngay; lỗi thì hoàn lại. Email bảo mật, đổi mật khẩu… luôn được gửi.
 */
export function NotificationPreferences({
  initial,
  email,
  isEmailVerified = true,
  isStaff = false,
}: {
  initial: NotificationPrefs | null;
  email?: string | null;
  isEmailVerified?: boolean;
  isStaff?: boolean;
}) {
  const [prefs, setPrefs] = useState<NotificationPrefs | null>(initial);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();
  // Thao tác liên tiếp: chỉ phản hồi của lần lưu mới nhất được áp dụng
  const seq = useRef(0);

  if (!prefs) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-500 shadow-sm">
        Không tải được tuỳ chọn thông báo. Vui lòng thử lại sau.
      </section>
    );
  }

  const apply = (patch: NotificationPrefsPatch) => {
    const previous = prefs;
    const next = { ...prefs } as NotificationPrefs;
    for (const channel of Object.keys(patch) as PrefChannel[]) {
      next[channel] = { ...next[channel], ...patch[channel] };
    }
    setPrefs(next); // cập nhật ngay, lỗi thì hoàn lại
    setError(null);
    setSaved(false);
    const mine = ++seq.current;
    startTransition(async () => {
      const res = await updateNotificationPrefsAction(patch);
      if (mine !== seq.current) return;
      if (!res.ok) {
        setPrefs(previous);
        setError(res.error);
        return;
      }
      setPrefs(res.prefs);
      setSaved(true);
    });
  };

  const setCell = (channel: PrefChannel, category: PrefCategory, value: boolean) =>
    apply({ [channel]: { [category]: value } });
  const setChannel = (channel: PrefChannel, value: boolean) => apply({ [channel]: { enabled: value } });

  const categories = PREF_CATEGORIES.filter((c) => !c.staffOnly || isStaff);
  const emailNote = !email
    ? 'Tài khoản chưa có email.'
    : !isEmailVerified
      ? 'Email của bạn chưa được xác minh nên có thể không nhận được thư.'
      : null;

  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="p-4 sm:p-5">
        <h2 className="text-base font-semibold text-slate-900">Kênh và loại thông báo</h2>
        <p className="mt-1 text-sm text-slate-500">
          Chọn nhận loại thông báo nào, qua kênh nào. Tắt một kênh sẽ không ảnh hưởng các kênh còn lại.
          {email ? (
            <>
              {' '}
              Email gửi tới <span className="font-medium break-all text-slate-700">{email}</span>.
            </>
          ) : null}
        </p>
        {emailNote ? (
          <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
            {emailNote}
          </p>
        ) : null}
      </div>

      {/* Hàng đầu: tên kênh + công tắc chung của từng kênh */}
      <div className={cn(GRID, 'border-t border-slate-100 bg-slate-50/70 px-4 py-3 sm:px-5')}>
        <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Bật / tắt cả kênh</p>
        {PREF_CHANNELS.map((c) => (
          <div key={c.id} className="flex flex-col items-center gap-1.5 text-center">
            <span className="text-[11px] leading-tight font-semibold text-slate-700">
              <span aria-hidden>{c.icon}</span>
              <span className="mt-0.5 block sm:hidden">{c.short}</span>
              <span className="mt-0.5 block max-sm:hidden">{c.label}</span>
            </span>
            <Toggle
              checked={prefs[c.id].enabled}
              label={`Nhận thông báo qua kênh ${c.label}`}
              onChange={(value) => setChannel(c.id, value)}
            />
          </div>
        ))}
      </div>

      <ul className="divide-y divide-slate-100 border-t border-slate-100">
        {categories.map((cat) => (
          <li key={cat.id} className={cn(GRID, 'px-4 py-3.5 sm:px-5')}>
            <div className="min-w-0 pr-2">
              <p className="text-sm font-medium text-slate-800">{cat.title}</p>
              <p className="text-xs text-slate-500">{cat.hint}</p>
            </div>
            {PREF_CHANNELS.map((c) => (
              <div key={c.id} className="flex justify-center">
                <Toggle
                  checked={prefs[c.id].enabled && prefs[c.id][cat.id]}
                  disabled={!prefs[c.id].enabled}
                  label={`${cat.title} qua ${c.label}`}
                  onChange={(value) => setCell(c.id, cat.id, value)}
                />
              </div>
            ))}
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-3 text-xs text-slate-500 sm:px-5">
        <p className="min-w-0 flex-1">
          Thông báo bảo mật và tài khoản (đổi mật khẩu, chào mừng, đăng nhập…) luôn được gửi.
          {prefs.push.enabled ? ' Thông báo đẩy chỉ hiện trên thiết bị đã bật ở mục phía trên.' : ''}
        </p>
        <p aria-live="polite" className={cn('font-medium', error ? 'text-rose-600' : 'text-teal-700')}>
          {error ?? (pending ? 'Đang lưu…' : saved ? 'Đã lưu' : '')}
        </p>
      </div>
    </section>
  );
}
