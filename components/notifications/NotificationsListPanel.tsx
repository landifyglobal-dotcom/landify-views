'use client';

import {
  markAdminNotificationReadAction,
  markAllMyNotificationsReadAction,
  markMyNotificationReadAction,
  type AppNotification,
} from '@/app/actions/notifications.actions';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { NOTIFICATIONS_PAGE_SIZE, pageWindow } from '@/lib/notification-paging';
import { NOTIFICATIONS_CHANGED_EVENT } from '@/components/notifications/unread-count';
import { useMemo, useState, useTransition } from 'react';

const CALENDAR_ICON = 'M4 10h16M8.5 3.5v4M15.5 3.5v4M6 5.5h12a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7.5a2 2 0 0 1 2-2Z';
const PENDING_ICON = 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z';
const EDIT_ICON = 'M4 20h4L19 9l-4-4L4 16v4Z';
const REFRESH_ICON = 'M20 11a8 8 0 0 0-14-4L4 9m0-5v5h5m-5 4a8 8 0 0 0 14 4l2-2m0 5v-5h-5';
const USER_ICON = 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0';

const TYPE_META: Record<
  string,
  { label: string; iconPath: string; tone: string }
> = {
  listing_rejected: {
    label: 'Từ chối tin',
    iconPath: 'M6 6l12 12M18 6 6 18',
    tone: 'border-rose-200 bg-rose-50 text-rose-700',
  },
  listing_approved: {
    label: 'Duyệt tin',
    iconPath: 'M5 13l4 4L19 7',
    tone: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  },
  listing_hidden: {
    label: 'Tạm ẩn',
    iconPath: 'M3 3l18 18M10.5 10.7a2 2 0 0 0 2.8 2.8M9.9 5.1A9 9 0 0 1 21 12c0 1.5-.4 2.9-1 4.1M4.2 4.2A9 9 0 0 0 3 12c0 5 4 9 9 9 1.5 0 2.9-.4 4.1-1',
    tone: 'border-violet-200 bg-violet-50 text-violet-700',
  },
  listings_hidden_bulk: {
    label: 'Tạm ẩn',
    iconPath: 'M3 3l18 18M10.5 10.7a2 2 0 0 0 2.8 2.8M9.9 5.1A9 9 0 0 1 21 12c0 1.5-.4 2.9-1 4.1M4.2 4.2A9 9 0 0 0 3 12c0 5 4 9 9 9 1.5 0 2.9-.4 4.1-1',
    tone: 'border-violet-200 bg-violet-50 text-violet-700',
  },
  listing_submitted: {
    label: 'Chờ duyệt',
    iconPath: PENDING_ICON,
    tone: 'border-amber-200 bg-amber-50 text-amber-700',
  },
  listing_resubmitted: {
    label: 'Chờ duyệt lại',
    iconPath: PENDING_ICON,
    tone: 'border-amber-200 bg-amber-50 text-amber-700',
  },
  listing_updated: {
    label: 'Cập nhật tin',
    iconPath: EDIT_ICON,
    tone: 'border-sky-200 bg-sky-50 text-sky-700',
  },
  listing_shown: {
    label: 'Hiển thị lại',
    iconPath: 'M5 13l4 4L19 7',
    tone: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  },
  listing_renewed: {
    label: 'Gia hạn',
    iconPath: REFRESH_ICON,
    tone: 'border-sky-200 bg-sky-50 text-sky-700',
  },
  listing_refreshed: {
    label: 'Làm mới',
    iconPath: REFRESH_ICON,
    tone: 'border-sky-200 bg-sky-50 text-sky-700',
  },
  listing_deleted: {
    label: 'Xóa tin',
    iconPath: 'M4 7h16M9 7V4h6v3m-8 0 1 13h8l1-13',
    tone: 'border-rose-200 bg-rose-50 text-rose-700',
  },
  listing_review_requested: {
    label: 'Cần kiểm tra',
    iconPath: EDIT_ICON,
    tone: 'border-amber-200 bg-amber-50 text-amber-700',
  },
  admin_listing_pending: {
    label: 'Tin chờ duyệt',
    iconPath: PENDING_ICON,
    tone: 'border-amber-200 bg-amber-50 text-amber-700',
  },
  admin_report_pending: {
    label: 'Báo cáo mới',
    iconPath: 'M5 21V4.5h11l-1.7 3.5 1.7 3.5H5',
    tone: 'border-rose-200 bg-rose-50 text-rose-700',
  },
  report_handled: {
    label: 'Kết quả báo cáo',
    iconPath: 'M5 13l4 4L19 7',
    tone: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  },
  appointment_requested: {
    label: 'Lịch hẹn mới',
    iconPath: CALENDAR_ICON,
    tone: 'border-amber-200 bg-amber-50 text-amber-700',
  },
  appointment_confirmed: {
    label: 'Lịch hẹn',
    iconPath: CALENDAR_ICON,
    tone: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  },
  appointment_rejected: {
    label: 'Lịch hẹn',
    iconPath: CALENDAR_ICON,
    tone: 'border-rose-200 bg-rose-50 text-rose-700',
  },
  appointment_cancelled: {
    label: 'Hủy lịch hẹn',
    iconPath: CALENDAR_ICON,
    tone: 'border-slate-200 bg-slate-50 text-slate-700',
  },
  account_welcome: {
    label: 'Chào mừng',
    iconPath: USER_ICON,
    tone: 'border-teal-200 bg-teal-50 text-teal-700',
  },
  login_success: {
    label: 'Đăng nhập',
    iconPath: USER_ICON,
    tone: 'border-teal-200 bg-teal-50 text-teal-700',
  },
  profile_updated: {
    label: 'Hồ sơ',
    iconPath: USER_ICON,
    tone: 'border-sky-200 bg-sky-50 text-sky-700',
  },
  password_changed: {
    label: 'Bảo mật',
    iconPath: 'M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z',
    tone: 'border-amber-200 bg-amber-50 text-amber-700',
  },
  // Thông báo hệ thống do admin gửi hàng loạt (trang Gửi thông báo)
  broadcast: {
    label: 'Thông báo hệ thống',
    iconPath: 'M4 10v4h3l5 4V6L7 10H4Zm12.5 2a3.5 3.5 0 0 0-1.6-2.9m1.6-3.1a7 7 0 0 1 0 12',
    tone: 'border-indigo-200 bg-indigo-50 text-indigo-700',
  },
};

function typeMeta(type: string | null) {
  if (type && TYPE_META[type]) return TYPE_META[type];
  return {
    label: type || 'Hệ thống',
    iconPath: 'M12 8v4m0 4h.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z',
    tone: 'border-slate-200 bg-slate-50 text-slate-700',
  };
}

export function formatWhen(iso: string) {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return '—';
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function NotificationIcon({ type }: { type: string | null }) {
  const meta = typeMeta(type);
  return (
    <span
      className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${meta.tone}`}
      title={meta.label}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden>
        <path d={meta.iconPath} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    </span>
  );
}

function StatusBadge({ isRead }: { isRead: boolean }) {
  return (
    <span
      className={[
        'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold',
        isRead
          ? 'border-slate-200 bg-slate-50 text-slate-500'
          : 'border-teal-200 bg-teal-50 text-teal-800',
      ].join(' ')}
    >
      <span
        className={[
          'h-1.5 w-1.5 rounded-full',
          isRead ? 'bg-slate-400' : 'bg-teal-500',
        ].join(' ')}
      />
      {isRead ? 'Đã đọc' : 'Chưa đọc'}
    </span>
  );
}

export function NotificationsListPanel({
  items,
  total,
  error,
  mode,
  scope = 'mine',
  filter,
  basePath,
  page = 1,
}: {
  items: AppNotification[];
  total: number;
  error?: string | null;
  mode: 'admin' | 'user';
  /** Admin: 'mine' = thông báo gửi cho mình, 'all' = toàn hệ thống. */
  scope?: 'mine' | 'all';
  filter: 'all' | 'unread' | 'read';
  basePath: string;
  /** Trang đang xem (mỗi trang NOTIFICATIONS_PAGE_SIZE thông báo) */
  page?: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [localError, setLocalError] = useState<string | null>(null);

  const unreadCount = useMemo(
    () => items.filter((item) => !item.isRead).length,
    [items],
  );

  const markRead = (id: string) => {
    startTransition(async () => {
      const result =
        mode === 'admin'
          ? await markAdminNotificationReadAction(id)
          : await markMyNotificationReadAction(id);
      if (result.error) {
        setLocalError(result.error);
        return;
      }
      setLocalError(null);
      afterRead();
    });
  };

  const markAllRead = () => {
    startTransition(async () => {
      const result = await markAllMyNotificationsReadAction();
      if (result.error) {
        setLocalError(result.error);
        return;
      }
      setLocalError(null);
      afterRead();
    });
  };

  const afterRead = () => {
    router.refresh();
    // Menu không render lại theo trang → báo để cập nhật số chưa đọc ngay
    window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED_EVENT));
  };

  const canMarkAll = scope === 'mine' && filter !== 'read' && unreadCount > 0;

  const filters: Array<{ value: typeof filter; label: string }> = [
    { value: 'all', label: 'Tất cả' },
    { value: 'unread', label: 'Chưa đọc' },
    { value: 'read', label: 'Đã đọc' },
  ];

  const lastPage = Math.max(1, Math.ceil(total / NOTIFICATIONS_PAGE_SIZE));
  const buildHref = (status: typeof filter, nextScope: typeof scope, nextPage = 1) => {
    const qs = new URLSearchParams();
    if (nextScope === 'all') qs.set('scope', 'all');
    if (status !== 'all') qs.set('status', status);
    if (nextPage > 1) qs.set('page', String(nextPage));
    const query = qs.toString();
    return query ? `${basePath}?${query}` : basePath;
  };

  const scopes: Array<{ value: typeof scope; label: string }> = [
    { value: 'mine', label: 'Gửi cho tôi' },
    { value: 'all', label: 'Toàn hệ thống' },
  ];

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Thông báo</h1>
          <p className="mt-1 text-sm text-slate-600">
            {mode === 'admin'
              ? scope === 'all'
                ? 'Danh sách thông báo hệ thống gửi tới người dùng (in-app).'
                : 'Tin chờ duyệt, báo cáo vi phạm mới và các thông báo gửi cho bạn.'
              : 'Thông báo về tài khoản, tin đăng, kết quả kiểm duyệt và các cập nhật liên quan.'}
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-500">
          {/* Admin chỉnh tuỳ chọn ngay trên trang /admin/notifications */}
          {mode !== 'admin' ? (
            <Link
              href="/dashboard/settings?tab=notifications"
              className="rounded-md border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 transition hover:bg-slate-50"
            >
              ⚙ Cài đặt thông báo
            </Link>
          ) : null}
          <span className="rounded-md border border-slate-200 bg-white px-2.5 py-1 font-medium">
            {total} thông báo
          </span>
          {filter === 'all' ? (
            <span className="rounded-md border border-teal-200 bg-teal-50 px-2.5 py-1 font-semibold text-teal-800">
              {unreadCount} chưa đọc (trang này)
            </span>
          ) : null}
          {canMarkAll ? (
            <button
              type="button"
              disabled={pending}
              onClick={markAllRead}
              className="rounded-md border border-teal-700 bg-teal-700 px-2.5 py-1 font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
            >
              {pending ? 'Đang cập nhật…' : 'Đọc tất cả'}
            </button>
          ) : null}
        </div>
      </div>

      {mode === 'admin' ? (
        <div className="flex flex-wrap gap-1.5">
          {scopes.map((item) => (
            <Link
              key={item.value}
              href={buildHref(filter, item.value)}
              className={[
                'rounded-lg border px-3 py-1.5 text-xs font-semibold transition',
                scope === item.value
                  ? 'border-slate-800 bg-slate-800 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
              ].join(' ')}
            >
              {item.label}
            </Link>
          ))}
        </div>
      ) : null}

      <div className="flex flex-wrap gap-1.5">
        {filters.map((item) => {
          const active = filter === item.value;
          const href = buildHref(item.value, scope);
          return (
            <Link
              key={item.value}
              href={href}
              className={[
                'rounded-lg border px-3 py-1.5 text-xs font-semibold transition',
                active
                  ? 'border-teal-700 bg-teal-700 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
              ].join(' ')}
            >
              {item.label}
            </Link>
          );
        })}
      </div>

      {error || localError ? (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error || localError}
        </p>
      ) : null}

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-12 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-50 text-slate-400">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" aria-hidden>
              <path
                d="M6 8a6 6 0 1 1 12 0c0 7 3 7 3 7H3s3 0 3-7Zm6 13a2 2 0 0 0 2-2h-4a2 2 0 0 0 2 2Z"
                stroke="currentColor"
                strokeWidth="1.6"
              />
            </svg>
          </div>
          <p className="text-sm font-medium text-slate-700">Chưa có thông báo</p>
          <p className="mt-1 text-xs text-slate-500">
            Các cập nhật về tài khoản và tin đăng sẽ hiện tại đây.
          </p>
        </div>
      ) : (
        <ul className="space-y-2">
          {items.map((item) => {
            const meta = typeMeta(item.type);
            const deeplink =
              item.data && typeof item.data.deeplink === 'string'
                ? item.data.deeplink
                : null;
            return (
              <li
                key={item.id}
                className={[
                  'rounded-xl border bg-white p-3 shadow-sm transition',
                  item.isRead
                    ? 'border-slate-200'
                    : 'border-teal-200 bg-teal-50/30',
                ].join(' ')}
              >
                <div className="flex gap-3">
                  <NotificationIcon type={item.type} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-sm font-semibold text-slate-900">
                        {item.title}
                      </p>
                      <StatusBadge isRead={item.isRead} />
                      <span
                        className={`inline-flex rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${meta.tone}`}
                      >
                        {meta.label}
                      </span>
                      {mode === 'admin' && scope === 'all' ? (
                        <span className="text-[11px] text-slate-400">
                          User #{item.userId}
                        </span>
                      ) : null}
                    </div>
                    {item.body ? (
                      <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-slate-600">
                        {item.body}
                      </p>
                    ) : null}
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <span className="text-[11px] text-slate-400">
                        {formatWhen(item.createdAt)}
                      </span>
                      {!item.isRead ? (
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => markRead(item.id)}
                          className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                          Đánh dấu đã đọc
                        </button>
                      ) : null}
                      {deeplink && scope === 'mine' ? (
                        <Link
                          href={deeplink.replace(/^https?:\/\/[^/]+/, '') || '/dashboard/tin-dang'}
                          className="rounded-md border border-teal-200 bg-teal-50 px-2 py-1 text-[11px] font-semibold text-teal-800 hover:bg-teal-100"
                        >
                          Xem chi tiết
                        </Link>
                      ) : null}
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {lastPage > 1 ? (
        <nav aria-label="Phân trang thông báo" className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <p className="text-xs text-slate-500">
            Trang {page}/{lastPage} · {total} thông báo
          </p>
          <div className="flex flex-wrap items-center gap-1">
            {page > 1 ? (
              <Link
                href={buildHref(filter, scope, page - 1)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                ← Trước
              </Link>
            ) : (
              <span className="rounded-lg border border-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-300">← Trước</span>
            )}
            {pageWindow(page, lastPage).map((n, i) =>
              n === 'gap' ? (
                <span key={`gap-${i}`} className="px-1 text-xs text-slate-400">
                  …
                </span>
              ) : (
                <Link
                  key={n}
                  href={buildHref(filter, scope, n)}
                  aria-current={n === page ? 'page' : undefined}
                  className={[
                    'min-w-8 rounded-lg border px-2.5 py-1.5 text-center text-xs font-semibold',
                    n === page
                      ? 'border-teal-700 bg-teal-700 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
                  ].join(' ')}
                >
                  {n}
                </Link>
              ),
            )}
            {page < lastPage ? (
              <Link
                href={buildHref(filter, scope, page + 1)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Sau →
              </Link>
            ) : (
              <span className="rounded-lg border border-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-300">Sau →</span>
            )}
          </div>
        </nav>
      ) : null}
    </section>
  );
}
