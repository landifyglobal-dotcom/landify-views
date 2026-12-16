'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import {
  getMyNotificationsAction,
  markAllMyNotificationsReadAction,
  markMyNotificationReadAction,
  type AppNotification,
} from '@/app/actions/notifications.actions';
import {
  formatWhen,
  NotificationIcon,
} from '@/components/notifications/NotificationsListPanel';
import {
  NOTIFICATIONS_CHANGED_EVENT,
  UnreadBadge,
  useUnreadNotificationCount,
} from '@/components/notifications/unread-count';
import { sanitizeNextPath } from '@/lib/post-listing';

type MapNotificationsProps = {
  isAdmin: boolean;
  /** rail: icon trên thanh menu máy tính · drawer: hàng trong ngăn kéo điện thoại */
  variant: 'rail' | 'drawer';
};

const PAGE_SIZE = 10;
const LOAD_ERROR = 'Không tải được thông báo.';

function notifyChanged() {
  window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED_EVENT));
}

/** Đường dẫn nội bộ của thông báo (bỏ phần domain nếu có). */
function notificationHref(item: AppNotification) {
  const raw = item.data?.deeplink;
  if (typeof raw !== 'string') return null;
  return sanitizeNextPath(raw.replace(/^https?:\/\/[^/]+/, ''));
}

function BellIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden>
      <path
        d="M6 9a6 6 0 1 1 12 0c0 6.5 2.5 7.5 2.5 7.5h-17S6 15.5 6 9Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path d="M10 19.5a2.2 2.2 0 0 0 4 0" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

/** Chuông thông báo trên menu bản đồ — chỉ dùng khi đã đăng nhập. */
export function MapNotifications({ isAdmin, variant }: MapNotificationsProps) {
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useUnreadNotificationCount();
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const isRail = variant === 'rail';
  const allHref = isAdmin ? '/admin/notifications' : '/dashboard/notifications';
  const badge = unread > 99 ? '99+' : String(unread);

  const loadList = async () => {
    setError(null);
    try {
      const page = await getMyNotificationsAction({ page: 1, limit: PAGE_SIZE });
      if (page.error) {
        setError(page.error);
        return;
      }
      setItems(page.items);
    } catch {
      setError(LOAD_ERROR);
    }
  };

  const toggle = () => {
    if (!open) {
      void loadList();
      notifyChanged();
    }
    setOpen(!open);
  };

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      // chỉ đóng panel, không đóng luôn ngăn kéo menu trên điện thoại
      event.stopPropagation();
      setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const markRead = async (item: AppNotification) => {
    if (item.isRead) return;
    setItems((prev) => prev?.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)) ?? prev);
    setUnread((n) => Math.max(0, n - 1));
    try {
      // revalidate: false — không tải lại dữ liệu bản đồ
      const result = await markMyNotificationReadAction(item.id, { revalidate: false });
      if (result.error) {
        setError(result.error);
        void loadList();
      }
      notifyChanged();
    } catch {
      setError('Không đánh dấu được đã đọc.');
    }
  };

  const markAllRead = async () => {
    try {
      const result = await markAllMyNotificationsReadAction({ revalidate: false });
      if (result.error) {
        setError(result.error);
        return;
      }
      setItems((prev) => prev?.map((n) => ({ ...n, isRead: true })) ?? prev);
      setUnread(0);
      notifyChanged();
    } catch {
      setError('Không đánh dấu được đã đọc.');
    }
  };

  const renderItem = (item: AppNotification) => {
    const href = notificationHref(item);
    const className = `flex w-full gap-2.5 rounded-xl p-2 text-left transition hover:bg-slate-50 ${
      item.isRead ? '' : 'bg-teal-50/60'
    }`;
    const content = (
      <>
        <NotificationIcon type={item.type} />
        <span className="min-w-0 flex-1">
          <span
            className={`line-clamp-2 text-[13px] leading-snug text-slate-900 ${
              item.isRead ? 'font-medium' : 'font-bold'
            }`}
          >
            {item.title}
          </span>
          {item.body ? (
            <span className="mt-0.5 line-clamp-2 text-xs text-slate-600">{item.body}</span>
          ) : null}
          <span className="mt-0.5 block text-[11px] text-slate-400">{formatWhen(item.createdAt)}</span>
        </span>
        {!item.isRead ? (
          <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-teal-500" aria-label="Chưa đọc" />
        ) : null}
      </>
    );

    return (
      <li key={item.id}>
        {href ? (
          <Link
            href={href}
            onClick={() => {
              setOpen(false);
              void markRead(item);
            }}
            className={className}
          >
            {content}
          </Link>
        ) : (
          <button type="button" onClick={() => void markRead(item)} className={className}>
            {content}
          </button>
        )}
      </li>
    );
  };

  return (
    <div ref={rootRef} className={isRail ? 'relative mb-2 shrink-0' : 'relative w-full'}>
      <button
        type="button"
        onClick={toggle}
        className={
          isRail
            ? `relative inline-flex h-10 w-10 items-center justify-center rounded-xl ${
                open ? 'bg-[#CCFBF1] text-[#115E59]' : 'text-slate-500 hover:bg-slate-100'
              }`
            : 'flex w-full items-center gap-3 rounded-2xl border border-slate-200 px-3 py-2.5 text-left'
        }
        title={isRail ? 'Thông báo' : undefined}
        aria-label={unread > 0 ? `Thông báo: ${unread} chưa đọc` : 'Thông báo'}
        aria-expanded={open}
      >
        {isRail ? (
          <>
            <BellIcon />
            <UnreadBadge count={unread} className="-top-0.5 -right-0.5" />
          </>
        ) : (
          <>
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
              <BellIcon />
            </span>
            <span className="min-w-0 flex-1 text-[15px] font-bold text-slate-900">Thông báo</span>
            {unread > 0 ? (
              <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-rose-600 px-1.5 text-[11px] font-bold text-white">
                {badge}
              </span>
            ) : null}
          </>
        )}
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Danh sách thông báo"
          className={`absolute z-50 flex flex-col rounded-2xl border border-slate-200 bg-white text-left shadow-[0_12px_32px_rgba(15,23,42,0.22)] ${
            isRail
              ? 'bottom-0 left-full ml-3 max-h-[min(30rem,70vh)] w-80'
              : 'right-0 bottom-full left-0 mb-2 max-h-[min(22rem,50vh)]'
          }`}
        >
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-100 px-3 py-2.5">
            <p className="text-sm font-bold text-slate-900">Thông báo</p>
            <div className="flex items-center gap-2">
              {unread > 0 ? (
                <button
                  type="button"
                  onClick={() => void markAllRead()}
                  className="text-xs font-semibold text-[#0F766E] hover:underline"
                >
                  Đọc tất cả
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                title="Đóng"
                aria-label="Đóng thông báo"
              >
                <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                  <path d="M5 5l10 10M15 5 5 15" strokeLinecap="round" />
                </svg>
              </button>
            </div>
          </div>

          {error ? (
            <p className="mx-2 mt-2 shrink-0 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>
          ) : null}

          <div className="min-h-0 flex-1 overflow-y-auto p-1.5">
            {items === null ? (
              error ? null : <p className="px-3 py-6 text-center text-xs text-slate-500">Đang tải…</p>
            ) : items.length === 0 ? (
              <p className="px-3 py-6 text-center text-xs text-slate-500">Chưa có thông báo</p>
            ) : (
              <ul className="space-y-1">{items.map(renderItem)}</ul>
            )}
          </div>

          <Link
            href={allHref}
            className="block shrink-0 border-t border-slate-100 px-3 py-2.5 text-center text-xs font-semibold text-[#0F766E] hover:bg-slate-50"
          >
            Xem tất cả thông báo
          </Link>
        </div>
      ) : null}
    </div>
  );
}
