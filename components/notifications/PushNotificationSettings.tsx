'use client';

import {
  currentPushPermission,
  enablePushNotifications,
  getPushSupport,
  type PushPermission,
  type PushSupport,
} from '@/lib/firebase-messaging';
import { ToastNotification } from '@/components/ui/NotificationToast';
import { PushTestButton } from '@/components/notifications/PushTestButton';
import { NotificationSoundSetting } from '@/components/notifications/NotificationSoundSetting';
import { useEffect, useState } from 'react';

/**
 * Cài đặt › Thông báo: bật thông báo đẩy trên trình duyệt (Firebase Cloud Messaging).
 * Xin quyền chỉ khi người dùng bấm nút — tránh bị trình duyệt chặn hộp xin quyền tự động.
 */
export function PushNotificationSettings() {
  const [support, setSupport] = useState<PushSupport | null>(null);
  const [permission, setPermission] = useState<PushPermission>('default');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ tone: 'success' | 'error'; text: string; key: number } | null>(null);

  useEffect(() => {
    setPermission(currentPushPermission());
    void getPushSupport().then(setSupport);
  }, []);

  const enable = async () => {
    setBusy(true);
    const r = await enablePushNotifications();
    setBusy(false);
    setPermission(currentPushPermission());
    setToast(
      r.ok
        ? { tone: 'success', text: 'Đã bật thông báo trên trình duyệt này.', key: Date.now() }
        : { tone: 'error', text: r.error, key: Date.now() },
    );
  };

  const enabled = permission === 'granted';
  const blocked = permission === 'denied';
  const unsupported = support && !support.ok;

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <ToastNotification
        message={toast?.text}
        tone={toast?.tone ?? 'success'}
        title="Thông báo trên trình duyệt"
        showKey={toast?.key}
      />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900">Thông báo trên trình duyệt</h2>
          <p className="mt-0.5 text-sm text-slate-600">
            Nhận thông báo tức thì (tin được duyệt, hết hạn, xác thực môi giới, nạp LAND…) kể cả khi không mở trang.
          </p>
          <p className="mt-2 text-xs">
            {unsupported ? (
              <span className="text-slate-500">
                {support.reason === 'not-configured'
                  ? 'Hệ thống chưa cấu hình thông báo đẩy — vui lòng thử lại sau.'
                  : support.reason === 'insecure'
                    ? 'Chỉ hoạt động trên kết nối an toàn (HTTPS).'
                    : 'Trình duyệt này không hỗ trợ thông báo đẩy.'}
              </span>
            ) : enabled ? (
              <span className="font-semibold text-emerald-700">● Đang bật trên trình duyệt này</span>
            ) : blocked ? (
              <span className="font-semibold text-rose-700">
                ● Đã bị chặn — bấm biểu tượng ổ khoá cạnh thanh địa chỉ → Thông báo → Cho phép, rồi tải lại trang.
              </span>
            ) : (
              <span className="text-slate-500">● Chưa bật</span>
            )}
          </p>
        </div>
        {!unsupported && !blocked ? (
          <button
            type="button"
            onClick={() => void enable()}
            disabled={busy || support === null}
            className="h-9 shrink-0 rounded-lg bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
          >
            {busy ? 'Đang bật…' : enabled ? 'Làm mới kết nối' : 'Bật thông báo'}
          </button>
        ) : null}
      </div>
      <NotificationSoundSetting />
      {enabled && !unsupported ? <PushTestButton /> : null}
    </section>
  );
}
