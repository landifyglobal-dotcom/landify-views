'use client';

import {
  cancelAppointmentAction,
  setAppointmentStatusAction,
  type AppointmentStatus,
  type ListingAppointment,
} from '@/app/actions/listing-appointments.actions';
import { NotificationBanner } from '@/components/ui/NotificationToast';
import { buildListingPublicPath } from '@/lib/listing-slug';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

const STATUS_META: Record<AppointmentStatus, { label: string; tone: string }> = {
  pending: { label: 'Chờ xác nhận', tone: 'border-amber-200 bg-amber-50 text-amber-800' },
  confirmed: { label: 'Đã xác nhận', tone: 'border-emerald-200 bg-emerald-50 text-emerald-800' },
  rejected: { label: 'Đã từ chối', tone: 'border-rose-200 bg-rose-50 text-rose-700' },
  cancelled: { label: 'Đã hủy', tone: 'border-slate-200 bg-slate-100 text-slate-500' },
  expired: { label: 'Đã qua', tone: 'border-slate-200 bg-slate-100 text-slate-500' },
};

const TABS = [
  { value: 'received', label: 'Khách đặt với tôi' },
  { value: 'mine', label: 'Lịch tôi đã đặt' },
] as const;

function formatWhen(iso: string) {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return '—';
  return date.toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

const buttonBase =
  'rounded-lg border px-3 py-1.5 text-xs font-semibold transition disabled:opacity-50';

export function AppointmentsPanel({
  tab,
  items,
  total,
  page,
  totalPages,
  error,
}: {
  tab: 'received' | 'mine';
  items: ListingAppointment[];
  total: number;
  page: number;
  totalPages: number;
  error: string | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [actionError, setActionError] = useState<string | null>(null);

  const run = (action: () => Promise<{ error: string | null }>) => {
    setActionError(null);
    startTransition(async () => {
      const result = await action();
      if (result.error) {
        setActionError(result.error);
        return;
      }
      router.refresh();
    });
  };

  const pageHref = (next: number) =>
    `/dashboard/lich-hen?tab=${tab}${next > 1 ? `&page=${next}` : ''}`;

  return (
    <section className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Lịch hẹn xem phòng</h1>
        <p className="mt-1 text-sm text-slate-600">
          {tab === 'received'
            ? 'Xác nhận hoặc từ chối lịch khách đặt trên tin của bạn.'
            : 'Theo dõi các lịch hẹn bạn đã đặt.'}
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {TABS.map((item) => (
          <Link
            key={item.value}
            href={`/dashboard/lich-hen?tab=${item.value}`}
            className={[
              'rounded-lg border px-3 py-1.5 text-xs font-semibold transition',
              tab === item.value
                ? 'border-teal-700 bg-teal-700 text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
            ].join(' ')}
          >
            {item.label}
          </Link>
        ))}
      </div>

      <NotificationBanner message={error || actionError} tone="error" />

      {items.length === 0 && !error ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-12 text-center">
          <p className="text-sm font-medium text-slate-700">Chưa có lịch hẹn</p>
          <p className="mt-1 text-xs text-slate-500">
            {tab === 'received'
              ? 'Khi có khách đặt lịch xem phòng, lịch hẹn sẽ hiện tại đây.'
              : 'Bạn có thể đặt lịch trong phần liên hệ người đăng của mỗi tin.'}
          </p>
        </div>
      ) : (
        <ul className="space-y-2">
          {items.map((item) => {
            const meta = STATUS_META[item.status] ?? STATUS_META.expired;
            const href = buildListingPublicPath({
              slug: item.listingSlug || undefined,
              code: item.listingCode || undefined,
              title: item.listingTitle || undefined,
              id: item.listingId,
            });
            const canAct = item.status === 'pending' || item.status === 'confirmed';
            return (
              <li key={item.id} className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      href={href}
                      className="line-clamp-2 text-sm font-semibold text-slate-900 hover:text-teal-700"
                    >
                      {item.listingTitle || `Tin #${item.listingId}`}
                    </Link>
                    {item.listingAddress ? (
                      <p className="mt-0.5 text-xs text-slate-500">{item.listingAddress}</p>
                    ) : null}
                  </div>
                  <span
                    className={`inline-flex shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${meta.tone}`}
                  >
                    {meta.label}
                  </span>
                </div>

                <dl className="mt-2 grid gap-x-4 gap-y-1 text-xs text-slate-700 sm:grid-cols-2">
                  <div>
                    <dt className="inline font-semibold">Thời gian: </dt>
                    <dd className="inline">{formatWhen(item.scheduledAt)}</dd>
                  </div>
                  {item.roomLabel ? (
                    <div>
                      <dt className="inline font-semibold">Phòng: </dt>
                      <dd className="inline">{item.roomLabel}</dd>
                    </div>
                  ) : null}
                  <div>
                    <dt className="inline font-semibold">Họ tên: </dt>
                    <dd className="inline">
                      {item.fullName}
                      {item.isGuest ? (
                        <span className="ml-1.5 rounded border border-slate-200 bg-slate-50 px-1 py-px text-[10px] font-semibold text-slate-600">
                          Khách lẻ
                        </span>
                      ) : null}
                    </dd>
                  </div>
                  <div>
                    <dt className="inline font-semibold">Điện thoại: </dt>
                    <dd className="inline">
                      {tab === 'received' ? (
                        <a href={`tel:${item.phone}`} className="font-semibold text-teal-700 hover:underline">
                          {item.phone}
                        </a>
                      ) : (
                        item.phone
                      )}
                    </dd>
                  </div>
                </dl>

                {canAct && tab === 'received' && item.isGuest ? (
                  <p className="mt-2 text-xs text-amber-700">
                    Khách chưa có tài khoản nên không nhận được thông báo, vui lòng gọi điện để báo kết quả.
                  </p>
                ) : null}

                {canAct ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {tab === 'received' && item.status === 'pending' ? (
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => run(() => setAppointmentStatusAction(item.id, 'confirmed'))}
                        className={`${buttonBase} border-teal-700 bg-teal-700 text-white hover:brightness-110`}
                      >
                        Xác nhận
                      </button>
                    ) : null}
                    {tab === 'received' ? (
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => run(() => setAppointmentStatusAction(item.id, 'rejected'))}
                        className={`${buttonBase} border-slate-200 bg-white text-slate-700 hover:bg-slate-50`}
                      >
                        Từ chối
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => run(() => cancelAppointmentAction(item.id))}
                        className={`${buttonBase} border-slate-200 bg-white text-slate-700 hover:bg-slate-50`}
                      >
                        Hủy lịch
                      </button>
                    )}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      {totalPages > 1 ? (
        <div className="flex items-center justify-between text-xs text-slate-600">
          <span>
            Trang {page}/{totalPages} · {total} lịch hẹn
          </span>
          <div className="flex gap-2">
            {page > 1 ? (
              <Link href={pageHref(page - 1)} className="font-semibold text-teal-700 hover:underline">
                Trang trước
              </Link>
            ) : null}
            {page < totalPages ? (
              <Link href={pageHref(page + 1)} className="font-semibold text-teal-700 hover:underline">
                Trang sau
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
