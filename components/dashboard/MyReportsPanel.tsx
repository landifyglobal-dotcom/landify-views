'use client';

import {
  cancelMyReportAction,
  updateMyReportAction,
  type MyListingReport,
  type MyReportFormState,
} from '@/app/actions/my-reports.actions';
import { ReportResolutionPlan } from '@/components/reports/ReportResolutionPlan';
import { NotificationBanner, ToastNotification } from '@/components/ui/NotificationToast';
import { buildListingPublicPath } from '@/lib/listing-slug';
import { formatListingDate } from '@/lib/sample-room-listings';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState, useTransition } from 'react';

const INITIAL: MyReportFormState = { error: null, message: null };

const STATUS_FILTERS = [
  { value: 'all', label: 'Tất cả' },
  { value: 'pending', label: 'Chờ xử lý' },
  { value: 'resolved', label: 'Đã xử lý' },
  { value: 'dismissed', label: 'Bỏ qua' },
  { value: 'rejected', label: 'Từ chối' },
  { value: 'cancelled', label: 'Đã hủy' },
] as const;

const STATUS_LABEL: Record<string, string> = {
  pending: 'Chờ xử lý',
  resolved: 'Đã xử lý',
  dismissed: 'Bỏ qua',
  rejected: 'Từ chối',
  cancelled: 'Đã hủy',
};

function statusClass(status: string) {
  if (status === 'pending') return 'border-amber-200 bg-amber-50 text-amber-800';
  if (status === 'resolved') return 'border-emerald-200 bg-emerald-50 text-emerald-800';
  if (status === 'cancelled') return 'border-slate-200 bg-slate-100 text-slate-500';
  if (status === 'rejected' || status === 'dismissed') {
    return 'border-slate-200 bg-slate-100 text-slate-600';
  }
  return 'border-slate-200 bg-slate-50 text-slate-700';
}

function listingHref(report: MyListingReport) {
  if (!report.listingId) return null;
  return buildListingPublicPath({
    slug: report.listingSlug || undefined,
    code: report.listingCode || undefined,
    title: report.listingTitle || undefined,
    id: report.listingId,
  });
}

function WorkflowSteps({ status }: { status: string }) {
  const steps = [
    { key: 'sent', label: 'Đã gửi' },
    { key: 'pending', label: 'Chờ xử lý' },
    {
      key: 'done',
      label:
        status === 'resolved'
          ? 'Đã xử lý'
          : status === 'dismissed'
            ? 'Bỏ qua'
            : status === 'rejected'
              ? 'Từ chối'
              : status === 'cancelled'
                ? 'Đã hủy'
                : 'Kết quả',
    },
  ] as const;

  const activeIndex =
    status === 'pending' ? 1 : status === 'cancelled' || status !== 'pending' ? 2 : 1;

  return (
    <ol className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
      {steps.map((step, index) => {
        const done = index < activeIndex || (index === activeIndex && status !== 'pending');
        const current = index === activeIndex && status === 'pending';
        const final =
          index === 2 &&
          ['resolved', 'dismissed', 'rejected', 'cancelled'].includes(status);
        return (
          <li key={step.key} className="flex items-center gap-1.5">
            {index > 0 ? <span className="text-slate-300">→</span> : null}
            <span
              className={[
                'rounded-full px-2 py-0.5 font-semibold',
                done || final
                  ? status === 'resolved' && index === 2
                    ? 'bg-emerald-100 text-emerald-800'
                    : status === 'cancelled' && index === 2
                      ? 'bg-slate-200 text-slate-600'
                      : 'bg-[#115E59]/10 text-[#115E59]'
                  : current
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-slate-100 text-slate-400',
              ].join(' ')}
            >
              {step.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function buildHref(opts: { status?: string; page?: number }) {
  const qs = new URLSearchParams();
  if (opts.status && opts.status !== 'all') qs.set('status', opts.status);
  if (opts.page && opts.page > 1) qs.set('page', String(opts.page));
  const s = qs.toString();
  return s ? `/dashboard/bao-cao?${s}` : '/dashboard/bao-cao';
}

export function MyReportsPanel({
  items,
  total,
  page,
  totalPages,
  filters,
  error,
}: {
  items: MyListingReport[];
  total: number;
  page: number;
  totalPages: number;
  filters: { status: string };
  error?: string | null;
}) {
  const router = useRouter();
  const [actionState, setActionState] = useState<MyReportFormState>(INITIAL);
  const [pending, startTransition] = useTransition();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});

  const pendingCount = useMemo(
    () => items.filter((r) => r.status === 'pending').length,
    [items],
  );

  const run = (fn: () => Promise<MyReportFormState>) => {
    startTransition(async () => {
      const result = await fn();
      setActionState(result);
      if (!result.error) {
        setEditingId(null);
        router.refresh();
      }
    });
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Quản lý báo cáo
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Theo dõi quy trình xử lý các báo cáo bạn đã gửi
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600">
          <strong className="text-slate-900">{total}</strong> báo cáo
          {pendingCount > 0 ? (
            <>
              {' '}
              · <strong className="text-amber-700">{pendingCount}</strong> chờ xử lý
            </>
          ) : null}
        </div>
      </header>

      <section className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600 shadow-sm">
        <p className="font-semibold text-slate-900">Quy trình xử lý</p>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-xs sm:text-sm">
          <li>Bạn gửi báo cáo từ trang tin đăng.</li>
          <li>
            Báo cáo ở trạng thái <strong>Chờ xử lý</strong> — bạn có thể bổ sung mô tả hoặc hủy.
          </li>
          <li>
            Lý do <strong>Nghi ngờ lừa đảo</strong> sẽ tạm ẩn tin ngay để kiểm tra.
          </li>
          <li>
            Admin chọn <strong>phương án xử lý</strong> theo thao tác thực tế (tạm ẩn
            kiểm tra, tạm ẩn yêu cầu người đăng kiểm tra, không phát hiện
            vi phạm…) — bạn xem được kết quả tại đây.
          </li>
        </ol>
      </section>

      <NotificationBanner message={error || actionState.error} tone="error" />
      <ToastNotification
        message={actionState.message}
        tone="success"
        title="Báo cáo"
      />

      <div className="flex flex-wrap gap-1.5">
        {STATUS_FILTERS.map((opt) => {
          const active = filters.status === opt.value;
          return (
            <Link
              key={opt.value}
              href={buildHref({ status: opt.value })}
              className={[
                'rounded-full border px-3 py-1.5 text-xs font-semibold transition',
                active
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
              ].join(' ')}
            >
              {opt.label}
            </Link>
          );
        })}
      </div>

      <div className="space-y-3">
        {items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-12 text-center text-sm text-slate-500">
            Chưa có báo cáo nào{filters.status !== 'all' ? ' trong bộ lọc này' : ''}.
          </div>
        ) : (
          items.map((report) => {
            const href = listingHref(report);
            const editing = editingId === report.id;
            const draft =
              draftNotes[report.id] ?? report.description ?? '';
            return (
              <article
                key={report.id}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500">
                      #{report.id} · {formatListingDate(report.createdAt)}
                    </p>
                    <p className="mt-0.5 font-semibold text-slate-900">
                      {report.listingTitle || `Tin #${report.listingId}`}
                    </p>
                    {report.listingCode ? (
                      <p className="mt-0.5 font-mono text-xs text-slate-500">
                        {report.listingCode}
                      </p>
                    ) : null}
                  </div>
                  <span
                    className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-semibold ${statusClass(report.status)}`}
                  >
                    {STATUS_LABEL[report.status] || report.status}
                  </span>
                </div>

                <WorkflowSteps status={report.status} />

                <p className="mt-3 text-sm text-slate-800">
                  <span className="font-semibold">Lý do:</span> {report.reason}
                </p>
                {report.description ? (
                  <p className="mt-1 text-sm text-slate-600">{report.description}</p>
                ) : null}
                <ReportResolutionPlan
                  status={report.status}
                  resolutionAction={report.resolutionAction}
                  resolutionNote={report.resolutionNote}
                  handledAt={report.handledAt}
                />

                <div className="mt-3 flex flex-wrap gap-2">
                  {href ? (
                    <Link
                      href={href}
                      target="_blank"
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Xem tin đăng
                    </Link>
                  ) : null}

                  {report.status === 'pending' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(editing ? null : report.id);
                          setDraftNotes((prev) => ({
                            ...prev,
                            [report.id]: report.description ?? '',
                          }));
                        }}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        {editing ? 'Đóng' : 'Cập nhật mô tả'}
                      </button>
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => {
                          if (
                            !window.confirm(
                              'Hủy báo cáo này? Không thể hoàn tác sau khi hủy.',
                            )
                          ) {
                            return;
                          }
                          const fd = new FormData();
                          fd.set('reportId', report.id);
                          run(() => cancelMyReportAction(fd));
                        }}
                        className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                      >
                        Hủy báo cáo
                      </button>
                    </>
                  ) : null}
                </div>

                {editing && report.status === 'pending' ? (
                  <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Mô tả bổ sung
                    </label>
                    <textarea
                      value={draft}
                      onChange={(e) =>
                        setDraftNotes((prev) => ({
                          ...prev,
                          [report.id]: e.target.value,
                        }))
                      }
                      rows={3}
                      maxLength={1000}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      placeholder="Bổ sung chi tiết giúp admin xử lý…"
                    />
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => {
                        const fd = new FormData();
                        fd.set('reportId', report.id);
                        fd.set('description', draft);
                        run(() => updateMyReportAction(fd));
                      }}
                      className="mt-2 rounded-lg bg-[#115E59] px-3 py-1.5 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50"
                    >
                      Lưu cập nhật
                    </button>
                  </div>
                ) : null}
              </article>
            );
          })
        )}
      </div>

      {totalPages > 1 ? (
        <div className="flex items-center justify-between gap-2 text-sm">
          <p className="text-slate-500">
            Trang {page}/{totalPages}
          </p>
          <div className="flex gap-1">
            <Link
              href={buildHref({
                status: filters.status,
                page: Math.max(1, page - 1),
              })}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                page <= 1
                  ? 'pointer-events-none border-slate-100 text-slate-300'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              Trước
            </Link>
            <Link
              href={buildHref({
                status: filters.status,
                page: Math.min(totalPages, page + 1),
              })}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                page >= totalPages
                  ? 'pointer-events-none border-slate-100 text-slate-300'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              Sau
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
