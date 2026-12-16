'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { getMyUnreadNotificationCountAction } from '@/app/actions/notifications.actions';
import { cn } from '@/lib/cn';

/** Phát khi có thông báo mới hoặc vừa đánh dấu đã đọc → mọi chỗ hiện số cập nhật ngay */
export const NOTIFICATIONS_CHANGED_EVENT = 'landify:notifications-changed';

const REFRESH_MS = 60_000;

/** Số thông báo chưa đọc của người đang đăng nhập. */
export function useUnreadNotificationCount(enabled = true) {
  const pathname = usePathname();
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const load = () => {
      if (document.hidden) return;
      getMyUnreadNotificationCountAction()
        .then((count) => {
          if (alive) setUnread(count);
        })
        .catch(() => undefined); // giữ số cũ khi API lỗi
    };
    load();
    const timer = window.setInterval(load, REFRESH_MS);
    window.addEventListener(NOTIFICATIONS_CHANGED_EVENT, load);
    document.addEventListener('visibilitychange', load);
    return () => {
      alive = false;
      window.clearInterval(timer);
      window.removeEventListener(NOTIFICATIONS_CHANGED_EVENT, load);
      document.removeEventListener('visibilitychange', load);
    };
  }, [enabled, pathname]);

  return [unread, setUnread] as const;
}

/** Số đỏ ở góc trên bên phải icon — phần tử cha cần `relative`. */
export function UnreadBadge({ count, className }: { count: number; className?: string }) {
  if (count <= 0) return null;
  return (
    <span
      className={cn(
        'absolute -top-1.5 -right-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] leading-none font-bold text-white tabular-nums',
        className,
      )}
      aria-hidden
    >
      {count > 99 ? '99+' : count}
    </span>
  );
}
