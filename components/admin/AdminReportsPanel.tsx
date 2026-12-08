'use client';

import {
  handleAdminListingReportAction,
  type AdminListingFormState,
  type AdminListingReport,
} from '@/app/actions/admin-listings.actions';
import { banAdminUserAction } from '@/app/actions/admin-users.actions';
import { ReportResolutionPlan } from '@/components/reports/ReportResolutionPlan';
import { NotificationBanner, ToastNotification } from '@/components/ui/NotificationToast';
import { buildListingPublicPath } from '@/lib/listing-slug';
import {
  DEFAULT_DISMISS_ACTION,
  DEFAULT_RESOLVE_ACTION,
  DISMISS_RESOLUTION_ACTIONS,
  RESOLVE_RESOLUTION_ACTIONS,
  REPORT_RESOLUTION_ACTIONS,
} from '@/lib/report-resolution';
import { formatListingDate } from '@/lib/sample-room-listings';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState, useTransition } from 'react';

const INITIAL: AdminListingFormState = { error: null, message: null };

const STATUS_FILTERS = [
  { value: 'pending', label: 'Chờ xử lý' },
  { value: '', label: 'Tất cả' },
  { value: 'resolved', label: 'Đã xử lý' },
  { value: 'dismissed', label: 'Bỏ qua' },
  { value: 'rejected', label: 'Từ chối' },
  { value: 'cancelled', label: 'Đã hủy' },
] as const;

const LIMIT_OPTIONS = [10, 20, 30, 50];

const REPORT_STATUS_LABEL: Record<string, string> = {
  pending: 'Chờ xử lý',
  resolved: 'Đã xử lý',
  rejected: 'Từ chối báo cáo',
  dismissed: 'Bỏ qua',
  cancelled: 'Đã hủy',
};

type ReportDraft = {
  note: string;
  hideListing: boolean;
  resolutionAction: string;
};

function defaultDraft(): ReportDraft {
  return {
    note: '',
    hideListing: true,
    resolutionAction: DEFAULT_RESOLVE_ACTION,
  };
}

function reportStatusClass(status: string) {
  if (status === 'pending') return 'border-amber-200 bg-amber-50 text-amber-800';
  if (status === 'resolved') return 'border-emerald-200 bg-emerald-50 text-emerald-800';
  if (status === 'cancelled') return 'border-slate-200 bg-slate-100 text-slate-500';
  if (status === 'rejected' || status === 'dismissed') {
    return 'border-slate-200 bg-slate-100 text-slate-600';
  }
  return 'border-slate-200 bg-slate-50 text-slate-700';
}

function buildFilterHref(opts: {
  status?: string;
  listingId?: string;
  page?: number;
  limit?: number;
}) {
  const qs = new URLSearchParams();
  if (opts.status) qs.set('status', opts.status);
  if (opts.listingId) qs.set('listingId', opts.listingId);
  if (opts.limit && opts.limit !== 20) qs.set('limit', String(opts.limit));
  if (opts.page && opts.page > 1) qs.set('page', String(opts.page));
  const s = qs.toString();
  return s ? `/admin/reports?${s}` : '/admin/reports';
}

function pageWindow(current: number, total: number) {
  const pages: number[] = [];
  const start = Math.max(1, current - 2);
  const end = Math.min(total, current + 2);
  for (let i = start; i <= end; i += 1) pages.push(i);
  return pages;
}

function listingAdminHref(report: AdminListingReport) {
  const q = report.listingCode || report.listingId;
  return q ? `/admin/listings?q=${encodeURIComponent(q)}` : '/admin/listings';
}

function listingPublicHref(report: AdminListingReport) {
  if (!report.listingId) return null;
  return buildListingPublicPath({
    slug: report.listingSlug || undefined,
    code: report.listingCode || undefined,
    title: report.listingTitle || undefined,
    id: report.listingId,
  });
}

type BanTarget = {
  accountId: string;
  label: string;
  kind: 'owner' | 'reporter';
  isActive: boolean | null;
  reportId: string;
};

export function AdminReportsPanel({
  items,
  total,
  page,
  limit,
  totalPages,
  filters,
  error,
}: {
  items: AdminListingReport[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  filters: { status: string; listingId: string };
  error?: string | null;
}) {
  const router = useRouter();
  const [actionState, setActionState] = useState<AdminListingFormState>(INITIAL);
  const [pending, startTransition] = useTransition();
  const [drafts, setDrafts] = useState<Record<string, ReportDraft>>({});
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [banTarget, setBanTarget] = useState<BanTarget | null>(null);

  const pages = pageWindow(page, totalPages);
  const hrefBase = useMemo(
    () => ({
      status: filters.status,
      listingId: filters.listingId,
      limit,
    }),
    [filters.status, filters.listingId, limit],
  );

  const pendingOnPage = items.filter((r) => r.status === 'pending').length;

  const getDraft = (reportId: string) => drafts[reportId] ?? defaultDraft();

  const patchDraft = (reportId: string, patch: Partial<ReportDraft>) => {
    setDrafts((prev) => {
      const base = prev[reportId] ?? defaultDraft();
      const next = { ...base, ...patch };
      const selected = REPORT_RESOLUTION_ACTIONS.find(
        (a) => a.value === next.resolutionAction,
      );
      if (patch.resolutionAction && selected) {
        next.hideListing = selected.preferHide;
      }
      return { ...prev, [reportId]: next };
    });
  };

  const runHandle = (opts: {
    reportId: string;
    status: string;
    resolutionNote: string;
    resolutionAction: string;
    hideListing?: boolean;
  }) => {
    if (!opts.resolutionAction) {
      setActionState({ error: 'Chọn phương án xử lý.', message: null });
      return;
    }
    const fd = new FormData();
    fd.set('reportId', opts.reportId);
    fd.set('status', opts.status);
    fd.set('resolutionAction', opts.resolutionAction);
    if (opts.resolutionNote) fd.set('resolutionNote', opts.resolutionNote);
    if (opts.hideListing) fd.set('hideListing', '1');
    startTransition(async () => {
      const result = await handleAdminListingReportAction(fd);
      setActionState(result);
      if (!result.error) {
        setExpandedId(null);
        router.refresh();
      }
    });
  };

  const runBan = (opts: {
    accountId: string;
    unblock: boolean;
    blockLogin: boolean;
    hideListings: boolean;
    blockDevices: boolean;
    reason: string;
  }) => {
    const fd = new FormData();
    fd.set('accountId', opts.accountId);
    if (opts.unblock) fd.set('unblock', '1');
    if (opts.blockLogin) fd.set('blockLogin', '1');
    if (opts.hideListings) fd.set('hideListings', '1');
    if (opts.blockDevices) fd.set('blockDevices', '1');
    if (opts.reason) fd.set('reason', opts.reason);
    startTransition(async () => {
      const result = await banAdminUserAction(
        { ok: false, error: null, message: null },
        fd,
      );
      setActionState({
        error: result.error,
        message: result.message,
      });
      if (result.ok) {
        setBanTarget(null);
        router.refresh();
      }
    });
  };

  return (
    <div className="flex h-full min-h-[calc(100vh-7rem)] flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Báo cáo từ người dùng
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Chọn phương án xử lý (user cũng xem được) · chặn/gỡ chặn chủ tin & người báo
          </p>
        </div>
        <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600">
          <span>
            <strong className="text-slate-900">{total}</strong> báo cáo
          </span>
          <span className="text-slate-300">|</span>
          <span>
            <strong className="text-amber-700">{pendingOnPage}</strong> chờ trên trang
          </span>
        </div>
      </header>

      <NotificationBanner message={error || actionState.error} tone="error" />
      <ToastNotification
        message={actionState.message}
        tone="success"
        title="Báo cáo"
      />

      <form
        method="get"
        className="flex flex-wrap items-end gap-2 rounded-xl border border-slate-200 bg-white p-3 shadow-sm"
      >
        <div className="min-w-[140px]">
          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Trạng thái
          </label>
          <select
            name="status"
            defaultValue={filters.status}
            className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
          >
            {STATUS_FILTERS.map((opt) => (
              <option key={opt.value || 'all'} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-[180px] flex-1">
          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Mã tin đăng
          </label>
          <input
            name="listingId"
            defaultValue={filters.listingId}
            placeholder="listing id / để trống = tất cả"
            className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
          />
        </div>
        <div className="w-[100px]">
          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            / trang
          </label>
          <select
            name="limit"
            defaultValue={String(limit)}
            className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
          >
            {LIMIT_OPTIONS.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          className="h-10 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800"
        >
          Lọc
        </button>
        {(filters.status || filters.listingId) && (
          <Link
            href="/admin/reports?status=pending"
            className="inline-flex h-10 items-center rounded-lg border border-slate-200 px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Chỉ chờ xử lý
          </Link>
        )}
      </form>

      <div className="min-h-0 flex-1 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Báo cáo</th>
                <th className="px-4 py-3">Tin đăng</th>
                <th className="px-4 py-3">Lý do</th>
                <th className="px-4 py-3">Người báo / Chủ tin</th>
                <th className="px-4 py-3">Trạng thái / Phương án</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                    Không có báo cáo phù hợp bộ lọc.
                  </td>
                </tr>
              ) : (
                items.map((report) => {
                  const expanded = expandedId === report.id;
                  const publicHref = listingPublicHref(report);
                  const draft = getDraft(report.id);
                  const ownerId = report.listingOwnerId;
                  const ownerBlocked = report.listingOwnerIsActive === false;
                  const reporterBlocked = report.reporterIsActive === false;
                  return (
                    <tr key={report.id} className="align-top hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">#{report.id}</p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {formatListingDate(report.createdAt)}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="line-clamp-2 max-w-[220px] font-medium text-slate-900">
                          {report.listingTitle || `Tin #${report.listingId}`}
                        </p>
                        <div className="mt-1 flex flex-wrap gap-2 text-xs">
                          {report.listingCode ? (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-slate-600">
                              {report.listingCode}
                            </span>
                          ) : null}
                          {report.listingIsActive === false ? (
                            <span className="rounded bg-rose-50 px-1.5 py-0.5 font-semibold text-rose-700">
                              Đang ẩn
                            </span>
                          ) : null}
                          <Link
                            href={listingAdminHref(report)}
                            className="font-medium text-[#115E59] hover:underline"
                          >
                            Admin
                          </Link>
                          {publicHref ? (
                            <Link
                              href={publicHref}
                              target="_blank"
                              className="font-medium text-slate-600 hover:underline"
                            >
                              Public
                            </Link>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-800">{report.reason}</p>
                        {report.description ? (
                          <p className="mt-1 line-clamp-3 max-w-[260px] text-xs text-slate-500">
                            {report.description}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        <div className="space-y-1.5">
                          <div>
                            <span className="text-slate-500">Báo cáo:</span>{' '}
                            <span className="font-medium text-slate-800">
                              #{report.reporterId || '—'}
                            </span>
                            {reporterBlocked ? (
                              <span className="ml-1 rounded bg-rose-50 px-1 py-0.5 text-[10px] font-semibold text-rose-700">
                                Đã chặn
                              </span>
                            ) : null}
                          </div>
                          <div>
                            <span className="text-slate-500">Chủ tin:</span>{' '}
                            <span className="font-medium text-slate-800">
                              #{ownerId || '—'}
                            </span>
                            {ownerBlocked ? (
                              <span className="ml-1 rounded bg-rose-50 px-1 py-0.5 text-[10px] font-semibold text-rose-700">
                                Đã chặn
                              </span>
                            ) : null}
                          </div>
                        </div>
                        {report.handledBy ? (
                          <p className="mt-1.5 text-slate-500">
                            XL bởi #{report.handledBy}
                            {report.handledAt
                              ? ` · ${formatListingDate(report.handledAt)}`
                              : ''}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-semibold ${reportStatusClass(report.status)}`}
                        >
                          {REPORT_STATUS_LABEL[report.status] || report.status}
                        </span>
                        <ReportResolutionPlan
                          status={report.status}
                          resolutionAction={report.resolutionAction}
                          resolutionNote={report.resolutionNote}
                          compact
                        />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex flex-col items-end gap-1.5">
                          {report.status === 'pending' ? (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedId(expanded ? null : report.id)
                              }
                              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              {expanded ? 'Đóng' : 'Xử lý báo cáo'}
                            </button>
                          ) : null}

                          {ownerId ? (
                            <button
                              type="button"
                              disabled={pending}
                              onClick={() =>
                                setBanTarget({
                                  accountId: ownerId,
                                  label: `Chủ tin #${ownerId}`,
                                  kind: 'owner',
                                  isActive: report.listingOwnerIsActive ?? null,
                                  reportId: report.id,
                                })
                              }
                              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold disabled:opacity-50 ${
                                ownerBlocked
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                  : 'border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100'
                              }`}
                            >
                              {ownerBlocked ? 'Gỡ chặn chủ tin' : 'Chặn chủ tin'}
                            </button>
                          ) : null}

                          {report.reporterId ? (
                            <button
                              type="button"
                              disabled={pending}
                              onClick={() =>
                                setBanTarget({
                                  accountId: report.reporterId,
                                  label: `Người báo #${report.reporterId}`,
                                  kind: 'reporter',
                                  isActive: report.reporterIsActive ?? null,
                                  reportId: report.id,
                                })
                              }
                              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold disabled:opacity-50 ${
                                reporterBlocked
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                  : 'border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100'
                              }`}
                            >
                              {reporterBlocked
                                ? 'Gỡ chặn người báo'
                                : 'Chặn người báo'}
                            </button>
                          ) : null}

                          {expanded && report.status === 'pending' ? (
                            <div className="w-[300px] rounded-xl border border-slate-200 bg-slate-50 p-3 text-left shadow-sm">
                              <label className="block text-[11px] font-semibold text-slate-500">
                                Phương án xử lý (user cũng xem)
                              </label>
                              <select
                                value={draft.resolutionAction}
                                onChange={(e) =>
                                  patchDraft(report.id, {
                                    resolutionAction: e.target.value,
                                  })
                                }
                                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                              >
                                {RESOLVE_RESOLUTION_ACTIONS.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                                {DISMISS_RESOLUTION_ACTIONS.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                              <label className="mt-2 block text-[11px] font-semibold text-slate-500">
                                Ghi chú bổ sung
                              </label>
                              <textarea
                                value={draft.note}
                                onChange={(e) =>
                                  patchDraft(report.id, { note: e.target.value })
                                }
                                rows={2}
                                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                                placeholder="Ghi chú (tuỳ chọn, user cũng xem)"
                              />
                              <label className="mt-2 flex items-center gap-2 text-xs text-slate-700">
                                <input
                                  type="checkbox"
                                  checked={draft.hideListing}
                                  onChange={(e) =>
                                    patchDraft(report.id, {
                                      hideListing: e.target.checked,
                                    })
                                  }
                                />
                                Tạm ẩn tin đăng
                              </label>
                              <div className="mt-2 flex flex-wrap gap-1.5">
                                <button
                                  type="button"
                                  disabled={pending}
                                  onClick={() =>
                                    runHandle({
                                      reportId: report.id,
                                      status: 'resolved',
                                      resolutionNote: draft.note,
                                      resolutionAction:
                                        draft.resolutionAction ||
                                        DEFAULT_RESOLVE_ACTION,
                                      hideListing: draft.hideListing,
                                    })
                                  }
                                  className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                                >
                                  Xử lý
                                </button>
                                <button
                                  type="button"
                                  disabled={pending}
                                  onClick={() => {
                                    const dismissAction =
                                      DISMISS_RESOLUTION_ACTIONS.some(
                                        (a) => a.value === draft.resolutionAction,
                                      )
                                        ? draft.resolutionAction
                                        : DEFAULT_DISMISS_ACTION;
                                    runHandle({
                                      reportId: report.id,
                                      status: 'dismissed',
                                      resolutionNote: draft.note,
                                      resolutionAction: dismissAction,
                                      hideListing: false,
                                    });
                                  }}
                                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                                >
                                  Bỏ qua
                                </button>
                              </div>
                            </div>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-3 text-sm">
            <p className="text-slate-500">
              Trang {page}/{Math.max(1, totalPages)}
            </p>
            <div className="flex flex-wrap items-center gap-1">
              <Link
                href={buildFilterHref({
                  ...hrefBase,
                  page: Math.max(1, page - 1),
                })}
                aria-disabled={page <= 1}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                  page <= 1
                    ? 'pointer-events-none border-slate-100 text-slate-300'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                Trước
              </Link>
              {pages.map((p) => (
                <Link
                  key={p}
                  href={buildFilterHref({ ...hrefBase, page: p })}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                    p === page
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {p}
                </Link>
              ))}
              <Link
                href={buildFilterHref({
                  ...hrefBase,
                  page: Math.min(totalPages, page + 1),
                })}
                aria-disabled={page >= totalPages}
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

      {banTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white shadow-xl">
            <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <p className="text-lg font-semibold text-slate-900">
                  {banTarget.isActive === false
                    ? 'Gỡ chặn tài khoản'
                    : 'Chặn tài khoản'}
                </p>
                <p className="text-sm text-slate-600">
                  {banTarget.label} · báo cáo #{banTarget.reportId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBanTarget(null)}
                className="rounded-md px-2 py-1 text-slate-500 hover:bg-slate-100"
              >
                Đóng
              </button>
            </div>

            {banTarget.isActive === false ? (
              <div className="space-y-4 px-5 py-4">
                <p className="text-sm text-slate-600">
                  Mở lại đăng nhập và gỡ chặn thiết bị gắn với tài khoản này. Tin đã ẩn
                  giữ nguyên.
                </p>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setBanTarget(null)}
                    className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() =>
                      runBan({
                        accountId: banTarget.accountId,
                        unblock: true,
                        blockLogin: false,
                        hideListings: false,
                        blockDevices: true,
                        reason: `Gỡ chặn từ báo cáo #${banTarget.reportId}`,
                      })
                    }
                    className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    Xác nhận gỡ chặn
                  </button>
                </div>
              </div>
            ) : (
              <form
                className="space-y-3 px-5 py-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  const fd = new FormData(e.currentTarget);
                  runBan({
                    accountId: banTarget.accountId,
                    unblock: false,
                    blockLogin: fd.get('blockLogin') === '1',
                    hideListings: fd.get('hideListings') === '1',
                    blockDevices: fd.get('blockDevices') === '1',
                    reason:
                      String(fd.get('reason') || '').trim() ||
                      `Chặn từ báo cáo #${banTarget.reportId}`,
                  });
                }}
              >
                <label className="flex items-start gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    name="blockLogin"
                    value="1"
                    defaultChecked
                    className="mt-1"
                  />
                  <span>
                    <strong>Chặn đăng nhập</strong>
                    <span className="block text-xs text-slate-500">
                      INACTIVE + hủy session
                    </span>
                  </span>
                </label>
                {banTarget.kind === 'owner' ? (
                  <label className="flex items-start gap-2 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      name="hideListings"
                      value="1"
                      defaultChecked
                      className="mt-1"
                    />
                    <span>
                      <strong>Ẩn tất cả tin đăng</strong>
                      <span className="block text-xs text-slate-500">
                        Tắt hiển thị công khai tin của chủ tin
                      </span>
                    </span>
                  </label>
                ) : null}
                <label className="flex items-start gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    name="blockDevices"
                    value="1"
                    defaultChecked
                    className="mt-1"
                  />
                  <span>
                    <strong>Chặn đăng ký từ thiết bị</strong>
                    <span className="block text-xs text-slate-500">
                      Chặn tạo TK mới từ device đã gắn
                    </span>
                  </span>
                </label>
                <label className="block space-y-1">
                  <span className="text-sm font-medium text-slate-700">Lý do</span>
                  <textarea
                    name="reason"
                    rows={2}
                    defaultValue={`Chặn từ báo cáo #${banTarget.reportId}`}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setBanTarget(null)}
                    className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={pending}
                    className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                  >
                    Xác nhận chặn
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
