'use client';

import {
  currentPushPermission,
  enablePushNotifications,
  getPushSupport,
  showSystemNotification,
  type PushPermission,
  type PushSupport,
} from '@/lib/firebase-messaging';
import { NotificationSoundSetting } from '@/components/notifications/NotificationSoundSetting';
import { ToastNotification } from '@/components/ui/NotificationToast';
import { useEffect, useState } from 'react';

/**
 * Cài đặt › Thông báo: bật thông báo đẩy trên trình duyệt (Firebase Cloud Messaging).
 * Xin quyền chỉ khi người dùng bấm nút — tránh bị trình duyệt chặn hộp xin quyền tự động.
 * `minimal` (phía người dùng): ẩn mô tả và các nút "Hiện thử" / "Làm mới kết nối"; chỉ giữ
 * nút "Bật thông báo" khi chưa được cấp quyền.
 */
export function PushNotificationSettings({ minimal = false }: { minimal?: boolean }) {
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

  /** Hiện thử ngay trên máy (không qua máy chủ) → biết hệ điều hành có đang chặn hay không */
  const preview = async () => {
    const shown = await showSystemNotification({
      title: 'Thông báo thử',
      body: 'Máy của bạn hiển thị được thông báo.',
      deeplink: window.location.pathname,
    });
    setToast(
      shown
        ? {
            tone: 'success',
            text: 'Đã yêu cầu hiện thông báo. Không thấy gì? Hãy bật thông báo cho trình duyệt trong cài đặt của máy.',
            key: Date.now(),
          }
        : { tone: 'error', text: 'Trình duyệt không hiện được thông báo.', key: Date.now() },
    );
  };

  const enabled = permission === 'granted';
  const blocked = permission === 'denied';
  const unsupported = support && !support.ok;

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <ToastNotification
        key={toast?.key}
        message={toast?.text}
        tone={toast?.tone ?? 'success'}
        title="Thông báo trên trình duyệt"
      />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900">Thông báo trên trình duyệt</h2>
          {minimal ? null : (
            <p className="mt-0.5 text-sm text-slate-600">
              Nhận thông báo tức thì (tin được duyệt, hết hạn, lịch hẹn…) kể cả khi không mở trang.
            </p>
          )}
          <p className={minimal ? 'mt-1 text-xs' : 'mt-2 text-xs'}>
            {unsupported ? (
              <span className="text-slate-500">
                {support.reason === 'not-configured'
                  ? 'Hệ thống chưa cấu hình thông báo đẩy — vui lòng thử lại sau.'
                  : support.reason === 'insecure'
                    ? 'Chỉ hoạt động trên HTTPS hoặc localhost.'
                    : 'Trình duyệt này không hỗ trợ thông báo đẩy.'}
              </span>
            ) : enabled ? (
              <span className="font-semibold text-emerald-700">● Đã cho phép trên trình duyệt này</span>
            ) : blocked ? (
              <span className="font-semibold text-rose-700">
                ● Đã bị chặn — bấm biểu tượng cạnh thanh địa chỉ → Thông báo → Cho phép, rồi tải lại trang.
              </span>
            ) : (
              <span className="text-slate-500">● Chưa bật</span>
            )}
          </p>
        </div>
        {!unsupported && !blocked && !(minimal && enabled) ? (
          <div className="flex shrink-0 flex-wrap gap-2">
            {enabled && !minimal ? (
              <button
                type="button"
                onClick={() => void preview()}
                className="h-9 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Hiện thử
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => void enable()}
              disabled={busy || support === null}
              className="h-9 rounded-lg bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              {busy ? 'Đang bật…' : enabled ? 'Làm mới kết nối' : 'Bật thông báo'}
            </button>
          </div>
        ) : null}
      </div>
      <NotificationSoundSetting />
    </section>
  );
}
