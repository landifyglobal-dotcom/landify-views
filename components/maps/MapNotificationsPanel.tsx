'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { AppNotification } from '@/app/actions/notifications.actions';
import {
  getMapNotificationsAction,
  markAllMapNotificationsReadAction,
  markMapNotificationReadAction,
} from '@/app/actions/map-account-modal.actions';
import { notificationTypeMeta } from '@/components/notifications/NotificationsListPanel';

type Filter = 'all' | 'unread';

/** "5 phút trước", "Hôm qua", "12/03" — gọn cho danh sách hẹp. */
function relativeTime(iso: string, now: number) {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return '';
  const diff = Math.max(0, now - t);
  const min = Math.floor(diff / 60_000);
  if (min < 1) return 'Vừa xong';
  if (min < 60) return `${min} phút`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} giờ`;
  const d = Math.floor(h / 24);
  if (d === 1) return 'Hôm qua';
  if (d < 7) return `${d} ngày`;
  return new Date(t).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
}

function deeplinkOf(item: AppNotification) {
  const raw = item.data && typeof item.data.deeplink === 'string' ? item.data.deeplink : '';
  return raw ? raw.replace(/^https?:\/\/[^/]+/, '') || null : null;
}

/* ------------------------------------------------------------- bell */

function BellIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 1.5h-15L6 16.5Z" />
      <path d="M10 20.5a2 2 0 0 0 4 0" />
    </svg>
  );
}

/** Nút chuông trên rail trái (máy tính) — đặt cùng cụm với nút tài khoản. */
export function MapNotificationRailButton({
  unread,
  active,
  onClick,
}: {
  unread: number;
  active: boolean;
  onClick: () => void;
}) {
  const label = unread > 0 ? `Thông báo (${unread} chưa đọc)` : 'Thông báo';
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative inline-flex h-10 w-10 items-center justify-center rounded-xl transition ${
        active ? 'bg-amber-50 text-amber-600 ring-1 ring-amber-200' : 'text-slate-500 hover:bg-slate-100'
      }`}
      title={label}
      aria-label={label}
      aria-pressed={active}
    >
      <BellIcon />
      {unread > 0 ? (
        <span className="absolute -top-0.5 -right-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white ring-2 ring-white">
          {unread > 99 ? '99+' : unread}
        </span>
      ) : null}
    </button>
  );
}

/* ------------------------------------------------------------- panel */

function NotificationRow({
  item,
  now,
  onOpen,
}: {
  item: AppNotification;
  now: number;
  onOpen: (item: AppNotification) => void;
}) {
  const meta = notificationTypeMeta(item.type);
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(item)}
        className={`group relative flex w-full gap-2.5 px-3 py-2.5 text-left transition hover:bg-slate-50 ${
          item.isRead ? '' : 'bg-[#F0FDFA]/60'
        }`}
      >
        <span
          className={`mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${meta.tone}`}
          title={meta.label}
        >
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" aria-hidden>
            <path d={meta.iconPath} stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <span
              className={`min-w-0 flex-1 truncate text-[13px] ${
                item.isRead ? 'font-medium text-slate-600' : 'font-bold text-slate-900'
              }`}
            >
              {item.title}
            </span>
            <span className="shrink-0 text-[10.5px] tabular-nums text-slate-400">{relativeTime(item.createdAt, now)}</span>
          </span>
          {item.body ? (
            <span className="mt-0.5 line-clamp-2 block text-[12px] leading-snug text-slate-500">{item.body}</span>
          ) : null}
          <span className="mt-1 inline-block rounded px-1.5 py-px text-[9.5px] font-semibold text-slate-400 ring-1 ring-slate-200">
            {meta.label}
          </span>
        </span>
        {!item.isRead ? (
          <span className="absolute top-3.5 right-2 h-2 w-2 rounded-full bg-[#0F766E]" aria-label="Chưa đọc" />
        ) : null}
      </button>
    </li>
  );
}

/**
 * Panel "Thông báo" trong bảng bên của bản đồ — cùng vị trí với panel Tài khoản.
 * Đánh dấu đã đọc không làm dựng lại trang (action riêng, không revalidatePath).
 */
export function MapNotificationsPanel({
  isLoggedIn,
  onClose,
  onUnreadChange,
  onOpenAccount,
}: {
  isLoggedIn: boolean;
  onClose: () => void;
  /** Đồng bộ số chưa đọc lên chuông / thẻ tài khoản */
  onUnreadChange: (unread: number) => void;
  onOpenAccount?: () => void;
}) {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>('all');
  const [items, setItems] = useState<AppNotification[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const reqRef = useRef(0);
  // Giữ callback mới nhất trong ref → `load` không đổi theo mỗi lần cha render (tránh tải lặp)
  const onUnreadChangeRef = useRef(onUnreadChange);
  useEffect(() => {
    onUnreadChangeRef.current = onUnreadChange;
  }, [onUnreadChange]);

  const syncUnread = useCallback((n: number) => {
    setUnread(n);
    onUnreadChangeRef.current(n);
  }, []);

  const load = useCallback(
    async (nextPage: number, append: boolean) => {
      const req = ++reqRef.current;
      if (append) setLoadingMore(true);
      else setLoading(true);
      try {
        const res = await getMapNotificationsAction({ page: nextPage, unreadOnly: filter === 'unread' });
        if (req !== reqRef.current) return;
        setItems((prev) => (append ? [...prev, ...res.items.filter((i) => !prev.some((p) => p.id === i.id))] : res.items));
        setPage(res.page);
        setTotalPages(res.totalPages);
        setError(res.error ?? null);
        setNow(Date.now());
        syncUnread(res.unread);
      } catch {
        if (req === reqRef.current) setError('Không tải được thông báo.');
      } finally {
        if (req === reqRef.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [filter, syncUnread],
  );

  useEffect(() => {
    if (!isLoggedIn) {
      setLoading(false);
      return;
    }
    void load(1, false);
  }, [isLoggedIn, load]);

  const open = (item: AppNotification) => {
    if (!item.isRead) {
      setItems((prev) =>
        filter === 'unread'
          ? prev.filter((p) => p.id !== item.id)
          : prev.map((p) => (p.id === item.id ? { ...p, isRead: true } : p)),
      );
      syncUnread(Math.max(0, unread - 1));
      void markMapNotificationReadAction(item.id);
    }
    const href = deeplinkOf(item);
    if (href) router.push(href);
  };

  const readAll = async () => {
    const prevItems = items;
    const prevUnread = unread;
    setItems((prev) => (filter === 'unread' ? [] : prev.map((p) => ({ ...p, isRead: true }))));
    syncUnread(0);
    const res = await markAllMapNotificationsReadAction();
    if (res.error) {
      setItems(prevItems);
      syncUnread(prevUnread);
      setError(res.error);
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-white">
      <div className="flex shrink-0 items-center gap-2 border-b border-slate-100 px-3 py-2">
        <span className="text-amber-500">
          <BellIcon className="h-4 w-4" />
        </span>
        <h2 className="min-w-0 flex-1 truncate text-[15px] font-bold text-slate-900">
          Thông báo
          {unread > 0 ? <span className="ml-1.5 text-[12px] font-semibold text-rose-500">{unread} mới</span> : null}
        </h2>
        {isLoggedIn && unread > 0 ? (
          <button
            type="button"
            onClick={() => void readAll()}
            className="rounded-lg px-2 py-1 text-[11.5px] font-semibold text-[#0F766E] hover:bg-[#F0FDFA]"
          >
            Đọc tất cả
          </button>
        ) : null}
        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
          aria-label="Đóng thông báo"
        >
          <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
            <path d="M5 5l10 10M15 5 5 15" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      {!isLoggedIn ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
            <BellIcon className="h-6 w-6" />
          </span>
          <p className="text-[13px] text-slate-600">Đăng nhập để nhận thông báo duyệt tin, lịch hẹn và giao dịch.</p>
          <Link
            href="/login?next=%2Fmaps"
            className="rounded-full bg-[#115E59] px-4 py-1.5 text-[12.5px] font-semibold text-white"
          >
            Đăng nhập
          </Link>
        </div>
      ) : (
        <>
          <div className="flex shrink-0 items-center gap-1 px-3 py-1.5">
            {(['all', 'unread'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                aria-pressed={filter === f}
                className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold transition ${
                  filter === f ? 'bg-slate-900 text-white' : 'text-slate-500 hover:bg-slate-100'
                }`}
              >
                {f === 'all' ? 'Tất cả' : `Chưa đọc${unread > 0 ? ` (${unread})` : ''}`}
              </button>
            ))}
            {onOpenAccount ? (
              <button
                type="button"
                onClick={onOpenAccount}
                className="ml-auto text-[11px] font-semibold text-slate-400 hover:text-slate-600"
              >
                Tài khoản ›
              </button>
            ) : null}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto border-t border-slate-100" style={{ scrollbarGutter: 'stable' }}>
            {loading ? (
              <ul className="divide-y divide-slate-100" aria-busy="true">
                {Array.from({ length: 6 }, (_, i) => (
                  <li key={i} className="flex gap-2.5 px-3 py-3">
                    <span className="h-7 w-7 animate-pulse rounded-lg bg-slate-100" />
                    <span className="flex-1 space-y-1.5">
                      <span className="block h-3 w-3/4 animate-pulse rounded bg-slate-100" />
                      <span className="block h-2.5 w-full animate-pulse rounded bg-slate-100" />
                    </span>
                  </li>
                ))}
              </ul>
            ) : error && items.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <p className="text-[12.5px] text-rose-600">{error}</p>
                <button
                  type="button"
                  onClick={() => void load(1, false)}
                  className="mt-2 text-[12px] font-semibold text-[#0F766E] hover:underline"
                >
                  Thử lại
                </button>
              </div>
            ) : items.length === 0 ? (
              <div className="px-4 py-12 text-center">
                <span className="mx-auto inline-flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                  <BellIcon className="h-5 w-5" />
                </span>
                <p className="mt-2 text-[12.5px] text-slate-500">
                  {filter === 'unread' ? 'Bạn đã đọc hết thông báo.' : 'Chưa có thông báo nào.'}
                </p>
              </div>
            ) : (
              <>
                <ul className="divide-y divide-slate-100">
                  {items.map((item) => (
                    <NotificationRow key={item.id} item={item} now={now} onOpen={open} />
                  ))}
                </ul>
                {page < totalPages ? (
                  <div className="p-2">
                    <button
                      type="button"
                      disabled={loadingMore}
                      onClick={() => void load(page + 1, true)}
                      className="w-full rounded-lg py-1.5 text-[12px] font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                    >
                      {loadingMore ? 'Đang tải…' : 'Xem thêm'}
                    </button>
                  </div>
                ) : null}
              </>
            )}
          </div>

          <div className="shrink-0 border-t border-slate-100 px-3 py-1.5 text-center">
            <Link href="/dashboard/notifications" className="text-[11.5px] font-semibold text-slate-500 hover:text-[#0F766E]">
              Mở trang thông báo đầy đủ
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
