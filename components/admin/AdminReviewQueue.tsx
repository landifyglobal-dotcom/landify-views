import Link from 'next/link';

import type { AdminReviewCounts } from '@/app/actions/notifications.actions';

/** Việc người dùng gửi lên đang chờ admin xử lý — số liệu lấy từ hàng đợi thật. */
export function AdminReviewQueue({ counts }: { counts: AdminReviewCounts }) {
  const items = [
    {
      href: '/admin/listings?status=pending',
      label: 'Tin chờ duyệt',
      count: counts.pendingListings,
      action: 'Duyệt tin',
    },
    {
      href: '/admin/reports?status=pending',
      label: 'Báo cáo chờ xử lý',
      count: counts.pendingReports,
      action: 'Xử lý báo cáo',
    },
  ];

  return (
    <section aria-label="Việc cần xử lý" className="grid gap-3 sm:grid-cols-2">
      {items.map((item) => {
        const hasWork = item.count > 0;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={[
              'flex items-center justify-between gap-3 rounded-xl border bg-white p-4 shadow-sm transition hover:shadow',
              hasWork ? 'border-amber-300' : 'border-slate-200',
            ].join(' ')}
          >
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-slate-900">{item.label}</span>
              <span className="mt-0.5 block text-xs text-slate-500">
                {hasWork ? `${item.action} →` : 'Không có việc đang chờ'}
              </span>
            </span>
            <span
              className={[
                'shrink-0 text-2xl font-bold tabular-nums',
                hasWork ? 'text-amber-700' : 'text-slate-300',
              ].join(' ')}
            >
              {item.count}
            </span>
          </Link>
        );
      })}
    </section>
  );
}
