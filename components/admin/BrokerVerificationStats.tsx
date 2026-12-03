'use client';

import type { BrokerVerificationStats as Stats } from '@/app/actions/broker-verification.actions';
import { StatsRangeFilter } from '@/components/admin/StatsRangeFilter';
import { NotificationBanner } from '@/components/ui/NotificationToast';
import { cn } from '@/lib/cn';
import { formatDateTime } from '@/lib/broker-verification';
import Link from 'next/link';
import { useState } from 'react';

function Card({
  label,
  value,
  sub,
  tone = 'slate',
  href,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: 'slate' | 'emerald' | 'rose' | 'amber' | 'sky' | 'indigo';
  href?: string;
}) {
  const valueTone = {
    slate: 'text-slate-900',
    emerald: 'text-emerald-700',
    rose: 'text-rose-700',
    amber: 'text-amber-700',
    sky: 'text-sky-700',
    indigo: 'text-indigo-700',
  }[tone];
  const body = (
    <>
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className={cn('mt-1 text-2xl font-bold tabular-nums', valueTone)}>{value}</p>
      {sub ? <p className="mt-0.5 truncate text-[11px] text-slate-500">{sub}</p> : null}
    </>
  );
  const cls = cn(
    'rounded-xl border bg-white px-4 py-3 shadow-sm',
    tone === 'amber' ? 'border-amber-200' : 'border-slate-200',
    href && 'transition hover:border-teal-300 hover:shadow',
  );
  return href ? (
    <Link href={href} className={cls}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

const fmt = (n: number) => n.toLocaleString('vi-VN');

/**
 * Thống kê hồ sơ xác thực môi giới — mặc định 7 ngày gần nhất.
 * Gửi mới theo thời điểm nộp; duyệt / từ chối theo thời điểm xử lý; "đang chờ" và "môi giới hiệu lực" là số hiện tại.
 */
export function BrokerVerificationStats({
  stats,
  error,
  from,
  to,
  status,
  q,
}: {
  stats: Stats | null;
  error: string | null;
  /** ISO trên URL ('' = mặc định 7 ngày) */
  from: string;
  to: string;
  /** Giữ tab / từ khoá của danh sách khi đổi khoảng thời gian */
  status: string;
  q: string;
}) {
  const [rangeError, setRangeError] = useState<string | null>(null);
  const keep = (s: string) => `/admin/broker-verifications?status=${s}${q ? `&q=${encodeURIComponent(q)}` : ''}${from ? `&from=${encodeURIComponent(from)}` : ''}${to ? `&to=${encodeURIComponent(to)}` : ''}`;

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-900">
          Thống kê · <span className="text-teal-700">{from || to ? 'khoảng đã chọn' : '7 ngày gần nhất'}</span>
        </h2>
      </div>

      <StatsRangeFilter
        basePath="/admin/broker-verifications"
        from={from}
        to={to}
        appliedFrom={stats?.from}
        appliedTo={stats?.to}
        onError={setRangeError}
        extraParams={{ status, ...(q ? { q } : {}) }}
      />
      <NotificationBanner tone="error" message={rangeError || error} />

      {stats ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <Card
            label="Hồ sơ gửi mới"
            value={fmt(stats.submitted)}
            sub={`CCCD: ${fmt(stats.submittedLevel1)} · Chứng chỉ: ${fmt(stats.submittedLevel2)}${stats.cancelled ? ` · huỷ ${fmt(stats.cancelled)}` : ''}`}
            tone="sky"
            href={keep('')}
          />
          <Card
            label="Đã duyệt"
            value={fmt(stats.approved)}
            sub={
              stats.approved + stats.rejected > 0
                ? `Tỉ lệ duyệt ${Math.round(stats.approvalRate * 100)}%`
                : 'Chưa xử lý hồ sơ nào'
            }
            tone="emerald"
            href={keep('APPROVED')}
          />
          <Card label="Từ chối" value={fmt(stats.rejected)} sub="Đã gửi lý do cho người dùng" tone="rose" href={keep('REJECTED')} />
          <Card
            label="Đang chờ duyệt"
            value={fmt(stats.pendingNow)}
            sub={stats.oldestPendingAt ? `Lâu nhất từ ${formatDateTime(stats.oldestPendingAt)}` : 'Không còn hồ sơ chờ'}
            tone={stats.pendingNow > 0 ? 'amber' : 'slate'}
            href={keep('PENDING')}
          />
          <Card
            label="Thời gian xử lý TB"
            value={
              stats.avgReviewHours == null
                ? '—'
                : stats.avgReviewHours < 1
                  ? `${Math.max(1, Math.round(stats.avgReviewHours * 60))} phút`
                  : `${stats.avgReviewHours.toLocaleString('vi-VN')} giờ`
            }
            sub="Từ lúc nộp đến khi duyệt / từ chối"
          />
          <Card
            label="Môi giới đang hiệu lực"
            value={fmt(stats.activeBrokers)}
            sub={`Chuyên nghiệp: ${fmt(stats.advancedBrokers)} · Chưa xác thực: ${fmt(stats.unverifiedBrokers)}`}
            tone="indigo"
          />
        </div>
      ) : null}
      <p className="text-[11px] text-slate-500">
        Gửi mới tính theo thời điểm nộp; duyệt / từ chối theo thời điểm xử lý. “Đang chờ duyệt” và “Môi giới đang hiệu lực”
        là số hiện tại, không phụ thuộc khoảng thời gian.
      </p>
    </section>
  );
}
