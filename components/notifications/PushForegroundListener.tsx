'use client';

import {
  currentPushPermission,
  listenForegroundMessages,
  PUSH_ENABLED_EVENT,
  showSystemNotification,
  syncPushToken,
} from '@/lib/firebase-messaging';
import { NOTIFICATIONS_CHANGED_EVENT } from '@/components/notifications/unread-count';
import { armNotificationSound, isNotificationSoundEnabled, playNotificationSound } from '@/lib/notification-sound';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

type Incoming = { key: number; title: string; body: string; link: string | null };

/** Chỉ mở link cùng site (deeplink tuyệt đối cùng origin hoặc đường dẫn /…) */
function safeLink(raw: unknown): string | null {
  const s = typeof raw === 'string' ? raw.trim() : '';
  if (!s) return null;
  try {
    const u = new URL(s, window.location.origin);
    return u.origin === window.location.origin ? `${u.pathname}${u.search}${u.hash}` : null;
  } catch {
    return null;
  }
}

/**
 * Gắn ở root layout (MỌI trang): khi có 1 tab đang hiển thị, Firebase không hiện thông báo hệ điều hành mà
 * chuyển tin vào tab đang mở → trang nào cũng phải nghe, nếu không tin bị "nuốt".
 * - Push đến khi đang mở trang (foreground) → hiện toast có link "Xem chi tiết" + thông báo của hệ điều hành
 *   (cửa sổ trình duyệt có thể đang nằm sau ứng dụng khác, người dùng không thấy toast).
 * - Vào khu vực tài khoản (/dashboard, /admin) + đã cho phép thông báo → đồng bộ lại FCM token.
 */
export function PushForegroundListener() {
  const [items, setItems] = useState<Incoming[]>([]);
  /** Tăng khi người dùng vừa bấm "Bật thông báo" → gắn bộ nghe */
  const [enabledTick, setEnabledTick] = useState(0);
  const pathname = usePathname() || '';
  const inAccountArea = pathname.startsWith('/dashboard') || pathname.startsWith('/admin');

  useEffect(() => {
    const onEnabled = () => setEnabledTick((n) => n + 1);
    window.addEventListener(PUSH_ENABLED_EVENT, onEnabled);
    return () => window.removeEventListener(PUSH_ENABLED_EVENT, onEnabled);
  }, []);

  // Token có thể bị FCM đổi, hoặc trình duyệt vừa đăng nhập tài khoản khác → lưu lại mỗi lần vào khu vực tài khoản
  useEffect(() => {
    if (!inAccountArea || currentPushPermission() !== 'granted') return;
    void syncPushToken();
  }, [inAccountArea]);

  useEffect(() => {
    if (currentPushPermission() !== 'granted') return;
    // Trình duyệt chỉ cho phát âm thanh sau lần tương tác đầu với trang
    armNotificationSound();
    let unsubscribe: (() => void) | null = null;
    let alive = true;

    void listenForegroundMessages((payload) => {
      const item: Incoming = {
        key: Date.now() + Math.random(),
        title: payload.notification?.title || payload.data?.title || 'Thông báo mới',
        body: payload.notification?.body || payload.data?.body || '',
        link: safeLink(payload.data?.deeplink),
      };
      setItems((prev) => [...prev.slice(-2), item]);
      // "⚡ Gửi ngay" (data.priority = high) → âm thanh khác, dễ nhận ra
      void playNotificationSound(payload.data?.priority === 'high' ? 'urgent' : 'default').then((played) =>
        showSystemNotification({
          title: item.title,
          body: item.body,
          deeplink: item.link ?? undefined,
          tag: payload.messageId,
          silent: played || !isNotificationSoundEnabled(),
        }),
      );
      window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED_EVENT));
      window.setTimeout(() => setItems((prev) => prev.filter((x) => x.key !== item.key)), 8000);
    }).then((off) => {
      if (alive) unsubscribe = off;
      else off();
    });

    return () => {
      alive = false;
      unsubscribe?.();
    };
  }, [enabledTick]);

  if (items.length === 0) return null;
  return (
    <div className="pointer-events-none fixed right-4 top-4 z-[2000] flex w-[min(92vw,380px)] flex-col gap-2">
      {items.map((n) => (
        <div
          key={n.key}
          role="status"
          aria-live="polite"
          className="pointer-events-auto flex items-start gap-3 rounded-2xl border border-slate-700 bg-slate-900/95 px-4 py-3 text-white shadow-xl backdrop-blur"
        >
          <span className="mt-0.5 text-lg leading-none text-teal-400">🔔</span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">{n.title}</p>
            {n.body ? <p className="mt-0.5 line-clamp-3 text-xs text-slate-300">{n.body}</p> : null}
            {n.link ? (
              <a href={n.link} className="mt-1 inline-block text-xs font-semibold text-teal-300 hover:underline">
                Xem chi tiết →
              </a>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => setItems((prev) => prev.filter((x) => x.key !== n.key))}
            aria-label="Đóng thông báo"
            className="rounded p-1 text-slate-400 hover:bg-white/5 hover:text-white"
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}
