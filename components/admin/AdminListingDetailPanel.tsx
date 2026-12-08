'use client';

import { ListingCodeChip } from '@/components/listings/ListingCodeChip';
import { ListingRichDescription } from '@/components/listings/ListingRichDescription';
import { stripListingDescription } from '@/lib/listing-description';
import {
  getAdminListingReportsAction,
  type AdminListingReport,
  type AdminListingRow,
} from '@/app/actions/admin-listings.actions';
import { ListingLocationMap } from '@/components/maps/ListingLocationMap';
import { ReportResolutionPlan } from '@/components/reports/ReportResolutionPlan';
import {
  LISTING_REJECTION_CUSTOM,
  LISTING_REJECTION_PRESETS,
} from '@/lib/listing-moderation';
import {
  DEFAULT_DISMISS_ACTION,
  DEFAULT_RESOLVE_ACTION,
  DISMISS_RESOLUTION_ACTIONS,
  REPORT_RESOLUTION_ACTIONS,
  RESOLVE_RESOLUTION_ACTIONS,
} from '@/lib/report-resolution';
import {
  USER_LISTING_STATUS_LABEL,
  posterTypeLabel,
  shouldShowBedrooms,
  type UserListingStatus,
} from '@/lib/user-listings';
import { formatListingDate, formatVnd } from '@/lib/sample-room-listings';
import { buildListingPublicPath } from '@/lib/listing-slug';
import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';
import { depositSummary, formatLeaseMonths, formatMaxOccupants } from '@/lib/rental-terms';

type DetailTab = 'info' | 'reports';

type SectionId =
  | 'images'
  | 'pricing'
  | 'location'
  | 'contact'
  | 'room'
  | 'amenities'
  | 'description'
  | 'system';

const DEFAULT_OPEN: Record<SectionId, boolean> = {
  images: true,
  pricing: true,
  location: true,
  contact: false,
  room: false,
  amenities: false,
  description: true,
  system: false,
};

const REPORT_STATUS_LABEL: Record<string, string> = {
  pending: 'Chờ xử lý',
  resolved: 'Đã xử lý',
  rejected: 'Từ chối báo cáo',
  dismissed: 'Bỏ qua',
  cancelled: 'Đã hủy',
};

function reportStatusClass(status: string) {
  if (status === 'pending') return 'border-amber-200 bg-amber-50 text-amber-800';
  if (status === 'resolved') return 'border-emerald-200 bg-emerald-50 text-emerald-800';
  if (status === 'rejected' || status === 'dismissed') {
    return 'border-slate-200 bg-slate-100 text-slate-600';
  }
  return 'border-slate-200 bg-slate-50 text-slate-700';
}

function isListingStillValid(item: AdminListingRow) {
  if (!item.expiresAt) return true;
  const end = new Date(item.expiresAt);
  if (!Number.isFinite(end.getTime())) return true;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return end.getTime() >= today.getTime();
}

function StatusBadge({ status }: { status: UserListingStatus }) {
  const styles: Record<UserListingStatus, string> = {
    pending: 'bg-amber-50 text-amber-800 border-amber-200',
    active: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    expired: 'bg-slate-100 text-slate-600 border-slate-200',
    rejected: 'bg-rose-50 text-rose-800 border-rose-200',
    draft: 'bg-slate-50 text-slate-700 border-slate-200',
  };
  return (
    <span
      className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-semibold ${styles[status]}`}
    >
      {USER_LISTING_STATUS_LABEL[status]}
    </span>
  );
}

function ValidityBadge({ item }: { item: AdminListingRow }) {
  const valid = isListingStillValid(item);
  return (
    <span
      className={[
        'inline-flex rounded-md border px-2 py-0.5 text-[10px] font-semibold',
        valid
          ? 'border-teal-200 bg-teal-50 text-teal-800'
          : 'border-slate-200 bg-slate-100 text-slate-600',
      ].join(' ')}
    >
      {valid ? 'Còn hạn' : 'Hết hạn'}
    </span>
  );
}

function ActiveBadge({ isActive }: { isActive: boolean }) {
  return (
    <span
      className={[
        'inline-flex rounded-md border px-2 py-0.5 text-[10px] font-semibold',
        isActive
          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
          : 'border-slate-300 bg-slate-100 text-slate-600',
      ].join(' ')}
    >
      {isActive ? 'Active' : 'Inactive'}
    </span>
  );
}

function Field({
  label,
  value,
  span = 1,
  emphasize = false,
}: {
  label: string;
  value: ReactNode;
  span?: 1 | 2;
  emphasize?: boolean;
}) {
  return (
    <div className={span === 2 ? 'col-span-2' : undefined}>
      <dt className="text-[11px] text-slate-500">{label}</dt>
      <dd
        className={[
          'mt-0.5 text-xs',
          emphasize ? 'font-semibold text-slate-900' : 'font-medium text-slate-800',
        ].join(' ')}
      >
        {value}
      </dd>
    </div>
  );
}

function ExpandSection({
  id,
  title,
  summary,
  open,
  onToggle,
  children,
}: {
  id: SectionId;
  title: string;
  summary?: string;
  open: boolean;
  onToggle: (id: SectionId) => void;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => onToggle(id)}
        className="flex w-full items-center gap-2 px-3 py-2.5 text-left transition hover:bg-slate-50"
      >
        <span
          className={[
            'inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border border-slate-200 bg-slate-50 text-[10px] font-bold text-slate-600 transition',
            open ? 'rotate-90' : '',
          ].join(' ')}
          aria-hidden
        >
          ›
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-semibold text-slate-900">{title}</span>
          {summary && !open ? (
            <span className="mt-0.5 block truncate text-[11px] text-slate-500">{summary}</span>
          ) : null}
        </span>
        <span className="shrink-0 text-[10px] font-medium uppercase tracking-wide text-slate-400">
          {open ? 'Thu gọn' : 'Mở rộng'}
        </span>
      </button>
      {open ? (
        <div className="border-t border-slate-100 px-3 py-3">{children}</div>
      ) : null}
    </section>
  );
}

export function AdminListingDetailPanel({
  listing,
  detailLoading,
  detailError,
  pending,
  moderationTick = 0,
  rejectId,
  rejectReason,
  onRejectReasonChange,
  onStartReject,
  onCancelReject,
  onApprove,
  onRejectConfirm,
  onSetActive,
  onHide,
  onHandleReport,
  onRestore,
  onDelete,
}: {
  listing: AdminListingRow;
  detailLoading?: boolean;
  detailError?: string | null;
  pending: boolean;
  moderationTick?: number;
  rejectId: string | null;
  rejectReason: string;
  onRejectReasonChange: (value: string) => void;
  onStartReject: () => void;
  onCancelReject: () => void;
  onApprove: () => void;
  onRejectConfirm: () => void;
  onSetActive: (isActive: boolean) => void;
  onHide: () => void;
  onHandleReport: (opts: {
    reportId: string;
    status: string;
    resolutionAction: string;
    resolutionNote: string;
    hideListing: boolean;
  }) => void;
  /** Khôi phục tin chủ tin đã xoá (xoá mềm) */
  onRestore?: () => void;
  onDelete: () => void;
}) {
  const [open, setOpen] = useState<Record<SectionId, boolean>>(DEFAULT_OPEN);
  const [tab, setTab] = useState<DetailTab>('info');
  const [reports, setReports] = useState<AdminListingReport[]>([]);
  const [reportsTotal, setReportsTotal] = useState(0);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [reportsError, setReportsError] = useState<string | null>(null);
  const [rejectPreset, setRejectPreset] = useState('');
  const [reportDrafts, setReportDrafts] = useState<
    Record<
      string,
      { note: string; hideListing: boolean; resolutionAction: string }
    >
  >({});

  const isActive = listing.isActive !== false;

  useEffect(() => {
    setOpen(DEFAULT_OPEN);
    setTab('info');
    setRejectPreset('');
    setReportDrafts({});
  }, [listing.id]);

  useEffect(() => {
    let cancelled = false;
    setReportsLoading(true);
    setReportsError(null);
    void getAdminListingReportsAction(listing.id).then((result) => {
      if (cancelled) return;
      setReports(result.items);
      setReportsTotal(result.total);
      setReportsError(result.error);
      setReportsLoading(false);
      if (result.total === 0 && !result.error) {
        setTab('info');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [listing.id, listing.updatedAt, listing.isActive, moderationTick]);

  const toggle = (id: SectionId) => {
    setOpen((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const expandAll = () => {
    setOpen({
      images: true,
      pricing: true,
      location: true,
      contact: true,
      room: true,
      amenities: true,
      description: true,
      system: true,
    });
  };

  const collapseAll = () => {
    setOpen({
      images: false,
      pricing: false,
      location: false,
      contact: false,
      room: false,
      amenities: false,
      description: false,
      system: false,
    });
  };

  const hasReports = reportsTotal > 0;
  const pendingReports = reports.filter((r) => r.status === 'pending').length;

  const loftLabel =
    listing.hasLoft == null
      ? '—'
      : listing.hasLoft
        ? listing.loftType || 'Có'
        : 'Không';

  const studentWorkerLabel = [
    `SV: ${
      listing.studentsOnly == null
        ? '—'
        : listing.studentsOnly
          ? 'chỉ SV'
          : 'không bắt buộc'
    }`,
    `CN: ${
      listing.allowsWorkers == null
        ? '—'
        : listing.allowsWorkers
          ? 'cho phép'
          : 'không'
    }`,
  ].join(' · ');

  return (
    <div className="flex max-h-[calc(100vh-10rem)] flex-col">
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3 sm:p-4">
        {detailLoading ? (
          <p className="text-[11px] font-medium text-slate-400">Đang đồng bộ API chi tiết…</p>
        ) : null}
        {detailError ? (
          <p className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-800">
            {detailError} · đang dùng dữ liệu danh sách
          </p>
        ) : null}

        {/* Header luôn hiện */}
        <header className="rounded-lg border border-slate-200 bg-gradient-to-br from-slate-50 to-white p-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <ListingCodeChip code={listing.code} />
                <h2 className="text-base font-semibold leading-snug text-slate-900">
                  {listing.title}
                </h2>
                {/* Tin chủ đã xoá: không hiện nhãn trạng thái / hạn / nguồn (đã ở tab "Người dùng đã xoá") */}
                {listing.deletedAt ? null : (
                  <>
                    <StatusBadge status={listing.status} />
                    <ActiveBadge isActive={isActive} />
                    <ValidityBadge item={listing} />
                  </>
                )}
                {listing.locationMismatch ? (
                  <span className="inline-flex rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                    Nghi ngờ vị trí
                  </span>
                ) : null}
                {listing.deletedAt ? null : listing.listingSource === 'scraped' ? (
                  <span className="inline-flex rounded-md border border-violet-200 bg-violet-50 px-2 py-0.5 text-[10px] font-semibold text-violet-800">
                    Thu thập (cào)
                  </span>
                ) : (
                  <span className="inline-flex rounded-md border border-teal-200 bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-900">
                    Người dùng đăng
                  </span>
                )}
                {hasReports ? (
                  <span className="inline-flex rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                    {reportsTotal} báo cáo
                    {pendingReports > 0 ? ` · ${pendingReports} chờ` : ''}
                  </span>
                ) : null}
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                Tin #{listing.id}
                {listing.slug ? ` · /${listing.slug}` : ''}
              </p>
              {listing.listingSource === 'scraped' ? (
                <p className="mt-1 text-[11px] text-violet-700">
                  {listing.externalId ? (
                    <span className="mr-2">ID ngoài: {listing.externalId}</span>
                  ) : null}
                  {listing.sourceUrl ? (
                    <a
                      href={listing.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium underline underline-offset-2 hover:text-violet-900"
                    >
                      Mở URL nguồn
                    </a>
                  ) : null}
                  {listing.scrapedAt ? (
                    <span className="ml-2 text-slate-500">
                      Cào:{' '}
                      {new Date(listing.scrapedAt).toLocaleString('vi-VN')}
                    </span>
                  ) : null}
                </p>
              ) : null}
            </div>
            {tab === 'info' ? (
              <div className="flex shrink-0 gap-1">
                <button
                  type="button"
                  onClick={expandAll}
                  className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[10px] font-medium text-slate-600 hover:bg-slate-50"
                >
                  Mở hết
                </button>
                <button
                  type="button"
                  onClick={collapseAll}
                  className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[10px] font-medium text-slate-600 hover:bg-slate-50"
                >
                  Thu hết
                </button>
              </div>
            ) : null}
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2">
            <div className="rounded-md border border-slate-100 bg-white px-2.5 py-2">
              <p className="text-[10px] text-slate-500">Giá/tháng</p>
              <p className="text-sm font-semibold text-slate-900">{formatVnd(listing.price)}</p>
            </div>
            <div className="rounded-md border border-slate-100 bg-white px-2.5 py-2">
              <p className="text-[10px] text-slate-500">Diện tích</p>
              <p className="text-sm font-semibold text-slate-900">{listing.area} m²</p>
            </div>
            <div className="rounded-md border border-slate-100 bg-white px-2.5 py-2">
              <p className="text-[10px] text-slate-500">Loại</p>
              <p className="truncate text-sm font-semibold text-slate-900">{listing.roomType}</p>
            </div>
          </div>

          {listing.rejectionReason ? (
            <div className="mt-3 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-2 text-xs text-rose-800">
              <p className="font-semibold">Lý do từ chối</p>
              <p className="mt-0.5 whitespace-pre-wrap">{listing.rejectionReason}</p>
            </div>
          ) : null}
        </header>

        {/* Tabs: Thông tin | Báo cáo (chỉ hiện tab Báo cáo nếu có) */}
        {hasReports || reportsLoading ? (
          <div className="flex gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setTab('info')}
              className={[
                'flex-1 rounded-md px-3 py-1.5 text-xs font-semibold transition',
                tab === 'info'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700',
              ].join(' ')}
            >
              Thông tin
            </button>
            <button
              type="button"
              onClick={() => setTab('reports')}
              className={[
                'flex-1 rounded-md px-3 py-1.5 text-xs font-semibold transition',
                tab === 'reports'
                  ? 'bg-white text-rose-800 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700',
              ].join(' ')}
            >
              Báo cáo
              {hasReports ? (
                <span className="ml-1 inline-flex min-w-[1.1rem] justify-center rounded-full bg-rose-100 px-1.5 text-[10px] font-bold text-rose-700">
                  {reportsTotal}
                </span>
              ) : (
                <span className="ml-1 text-[10px] font-normal text-slate-400">…</span>
              )}
            </button>
          </div>
        ) : null}

        {tab === 'reports' ? (
          <div className="space-y-2">
            {reportsLoading ? (
              <p className="py-6 text-center text-xs text-slate-500">Đang tải báo cáo…</p>
            ) : reportsError ? (
              <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {reportsError}
              </p>
            ) : reports.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                Tin này chưa có báo cáo.
              </p>
            ) : (
              <ul className="space-y-2">
                {reports.map((report) => (
                  <li
                    key={report.id}
                    className="rounded-lg border border-slate-200 bg-white p-3"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-semibold text-slate-900">
                        #{report.id}
                      </span>
                      <span
                        className={[
                          'inline-flex rounded-md border px-1.5 py-0.5 text-[10px] font-semibold',
                          reportStatusClass(report.status),
                        ].join(' ')}
                      >
                        {REPORT_STATUS_LABEL[report.status] || report.status}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {formatListingDate(report.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs font-medium text-slate-800">
                      Lý do: {report.reason}
                    </p>
                    {report.description ? (
                      <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-slate-600">
                        {report.description}
                      </p>
                    ) : null}
                    <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px]">
                      <div>
                        <dt className="text-slate-500">Người báo cáo</dt>
                        <dd className="font-medium text-slate-800">
                          Account #{report.reporterId || '—'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Xử lý bởi</dt>
                        <dd className="font-medium text-slate-800">
                          {report.handledBy ? `Account #${report.handledBy}` : '—'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Xử lý lúc</dt>
                        <dd className="font-medium text-slate-800">
                          {report.handledAt
                            ? formatListingDate(report.handledAt)
                            : '—'}
                        </dd>
                      </div>
                      <div className="col-span-2">
                        <ReportResolutionPlan
                          status={report.status}
                          resolutionAction={report.resolutionAction}
                          resolutionNote={report.resolutionNote}
                          handledAt={report.handledAt}
                        />
                      </div>
                    </dl>
                    {report.status === 'pending' ? (
                      <div className="mt-3 space-y-2 rounded-md border border-slate-100 bg-slate-50 p-2.5">
                        <label className="block text-[11px] font-medium text-slate-700">
                          Phương án xử lý (user cũng xem)
                          <select
                            value={
                              reportDrafts[report.id]?.resolutionAction ??
                              DEFAULT_RESOLVE_ACTION
                            }
                            onChange={(e) => {
                              const value = e.target.value;
                              const selected = REPORT_RESOLUTION_ACTIONS.find(
                                (a) => a.value === value,
                              );
                              setReportDrafts((prev) => ({
                                ...prev,
                                [report.id]: {
                                  note: prev[report.id]?.note ?? '',
                                  resolutionAction: value,
                                  hideListing:
                                    selected?.preferHide ??
                                    prev[report.id]?.hideListing ??
                                    true,
                                },
                              }));
                            }}
                            className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-900 outline-none focus:border-slate-400"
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
                        </label>
                        <label className="block text-[11px] font-medium text-slate-700">
                          Ghi chú bổ sung
                          <textarea
                            rows={2}
                            value={reportDrafts[report.id]?.note ?? ''}
                            onChange={(e) =>
                              setReportDrafts((prev) => ({
                                ...prev,
                                [report.id]: {
                                  note: e.target.value,
                                  hideListing:
                                    prev[report.id]?.hideListing ?? true,
                                  resolutionAction:
                                    prev[report.id]?.resolutionAction ??
                                    DEFAULT_RESOLVE_ACTION,
                                },
                              }))
                            }
                            placeholder="Ghi chú (tuỳ chọn, user cũng xem)…"
                            className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-900 outline-none focus:border-slate-400"
                          />
                        </label>
                        <label className="flex items-center gap-2 text-[11px] font-medium text-slate-700">
                          <input
                            type="checkbox"
                            checked={reportDrafts[report.id]?.hideListing ?? true}
                            onChange={(e) =>
                              setReportDrafts((prev) => ({
                                ...prev,
                                [report.id]: {
                                  note: prev[report.id]?.note ?? '',
                                  hideListing: e.target.checked,
                                  resolutionAction:
                                    prev[report.id]?.resolutionAction ??
                                    DEFAULT_RESOLVE_ACTION,
                                },
                              }))
                            }
                            className="rounded border-slate-300"
                          />
                          Tạm ẩn tin đăng khi xử lý
                        </label>
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            disabled={pending}
                            onClick={() =>
                              onHandleReport({
                                reportId: report.id,
                                status: 'resolved',
                                resolutionAction:
                                  reportDrafts[report.id]?.resolutionAction ??
                                  DEFAULT_RESOLVE_ACTION,
                                resolutionNote:
                                  reportDrafts[report.id]?.note ?? '',
                                hideListing:
                                  reportDrafts[report.id]?.hideListing ?? true,
                              })
                            }
                            className="rounded-md bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            Xử lý xong
                          </button>
                          <button
                            type="button"
                            disabled={pending}
                            onClick={() => {
                              const current =
                                reportDrafts[report.id]?.resolutionAction ??
                                DEFAULT_DISMISS_ACTION;
                              const dismissAction =
                                DISMISS_RESOLUTION_ACTIONS.some(
                                  (a) => a.value === current,
                                )
                                  ? current
                                  : DEFAULT_DISMISS_ACTION;
                              onHandleReport({
                                reportId: report.id,
                                status: 'dismissed',
                                resolutionAction: dismissAction,
                                resolutionNote:
                                  reportDrafts[report.id]?.note ?? '',
                                hideListing: false,
                              });
                            }}
                            className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                          >
                            Bỏ qua báo cáo
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <>
        <ExpandSection
          id="images"
          title="Hình ảnh"
          summary={
            listing.images.length > 0
              ? `${listing.images.length} ảnh`
              : 'Chưa có ảnh'
          }
          open={open.images}
          onToggle={toggle}
        >
          {listing.images.length > 0 ? (
            <div className="space-y-2">
              <div className="overflow-hidden rounded-lg bg-slate-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={listing.coverImage || listing.images[0]}
                  alt=""
                  className="h-44 w-full object-cover"
                />
              </div>
              {listing.images.length > 1 ? (
                <div className="grid grid-cols-4 gap-1.5">
                  {listing.images.slice(0, 8).map((url) => (
                    <div
                      key={url}
                      className="aspect-video overflow-hidden rounded-md bg-slate-100"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={url} alt="" className="h-full w-full object-cover" />
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          ) : (
            <p className="text-xs text-slate-500">Không có hình ảnh.</p>
          )}
        </ExpandSection>

        <ExpandSection
          id="pricing"
          title="Giá & chi phí"
          summary={`${formatVnd(listing.price)} · cọc ${depositSummary(listing, formatVnd, { short: true })}`}
          open={open.pricing}
          onToggle={toggle}
        >
          <dl className="grid grid-cols-2 gap-x-3 gap-y-2.5">
            <Field label="Giá thuê" value={formatVnd(listing.price)} emphasize />
            <Field label="Đặt cọc" value={depositSummary(listing, formatVnd)} />
            <Field label="Điện" value={`${formatVnd(listing.electricPrice)}/kWh`} />
            <Field label="Nước" value={`${formatVnd(listing.waterPrice)}/m³`} />
            <Field label="Phí dịch vụ" value={formatVnd(listing.serviceFee)} />
            <Field
              label="Người đăng"
              value={`${posterTypeLabel(listing.posterType)}${
                listing.verifiedBroker ? ' · verified' : ''
              }`}
            />
          </dl>
        </ExpandSection>

        <ExpandSection
          id="location"
          title="Địa chỉ & bản đồ"
          summary={listing.address || 'Chưa có địa chỉ'}
          open={open.location}
          onToggle={toggle}
        >
          <div className="space-y-3">
            {listing.locationMismatch ? (
              <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">
                <p className="font-semibold">Tin nghi ngờ — lệch vị trí ghim</p>
                {listing.locationMismatchDetail ? (
                  <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-amber-900/90">
                    {listing.locationMismatchDetail.mismatches?.includes('ward') ? (
                      <li>
                        Phường/xã: chọn “{listing.locationMismatchDetail.selectedWard || '—'}”
                        · ghim “{listing.locationMismatchDetail.pinnedWard || '—'}”
                      </li>
                    ) : null}
                    {listing.locationMismatchDetail.mismatches?.includes('street') ? (
                      <li>
                        Đường: chọn “{listing.locationMismatchDetail.selectedStreet || '—'}”
                        · ghim “{listing.locationMismatchDetail.pinnedStreet || '—'}”
                      </li>
                    ) : null}
                    {listing.locationMismatchDetail.checkedAt ? (
                      <li>
                        Kiểm tra lúc{' '}
                        {new Date(listing.locationMismatchDetail.checkedAt).toLocaleString('vi-VN')}
                      </li>
                    ) : null}
                  </ul>
                ) : (
                  <p className="mt-1 text-amber-900/90">
                    Địa chỉ đang chọn không khớp vị trí lat/lng đã ghim.
                  </p>
                )}
              </div>
            ) : null}
            <dl className="grid grid-cols-2 gap-x-3 gap-y-2.5">
              <Field label="Địa chỉ" value={listing.address || '—'} span={2} />
              <Field label="Phường/Xã" value={listing.ward || '—'} />
              <Field label="Quận/Huyện" value={listing.district || '—'} />
              <Field
                label="Tọa độ"
                value={`${listing.lat.toFixed(5)}, ${listing.lng.toFixed(5)}`}
                span={2}
              />
            </dl>
            <ListingLocationMap
              key={`map-${listing.id}`}
              lat={listing.lat}
              lng={listing.lng}
              title={listing.title}
              heightClass="h-52"
            />
          </div>
        </ExpandSection>

        <ExpandSection
          id="contact"
          title="Liên hệ"
          summary={[listing.contactName, listing.contactPhone].filter(Boolean).join(' · ')}
          open={open.contact}
          onToggle={toggle}
        >
          <dl className="grid grid-cols-2 gap-x-3 gap-y-2.5">
            <Field label="Họ tên" value={listing.contactName || '—'} />
            <Field label="SĐT" value={listing.contactPhone || '—'} />
            <Field label="Zalo" value={listing.contactZalo || '—'} />
            <Field label="Account ID" value={listing.ownerAccountId || '—'} />
          </dl>
        </ExpandSection>

        <ExpandSection
          id="room"
          title="Chi tiết phòng"
          summary={`${listing.roomType} · ${listing.area} m²`}
          open={open.room}
          onToggle={toggle}
        >
          <dl className="grid grid-cols-2 gap-x-3 gap-y-2.5">
            <Field label="Loại phòng" value={listing.roomType} />
            <Field label="Diện tích" value={`${listing.area} m²`} />
            {shouldShowBedrooms(listing) ? (
              <Field
                label="Phòng ngủ / WC"
                value={`${listing.bedrooms ?? '—'} / ${listing.bathrooms ?? '—'}`}
              />
            ) : (
              <Field label="WC" value={listing.bathrooms ?? '—'} />
            )}
            <Field label="Tầng" value={listing.floor || '—'} />
            <Field label="Nội thất" value={listing.furnitureStatus || '—'} />
            <Field
              label="Số người tối đa"
              value={listing.maxOccupants != null ? formatMaxOccupants(listing.maxOccupants) : '—'}
            />
            <Field
              label="Thuê tối thiểu"
              value={listing.minLeaseMonths != null ? formatLeaseMonths(listing.minLeaseMonths) : '—'}
            />
            <Field label="Đối tượng" value={listing.targetTenant || '—'} />
            <Field label="Giới tính" value={listing.genderRequirement || '—'} />
            <Field label="Gác" value={loftLabel} />
            <Field label="SV / CN" value={studentWorkerLabel} />
          </dl>
        </ExpandSection>

        <ExpandSection
          id="amenities"
          title="Tiện ích & xung quanh"
          summary={
            listing.amenities.length > 0
              ? `${listing.amenities.length} tiện ích`
              : 'Chưa có tiện ích'
          }
          open={open.amenities}
          onToggle={toggle}
        >
          <div className="space-y-3">
            {listing.amenities.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {listing.amenities.map((item) => (
                  <span
                    key={item}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                  >
                    {item}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">Không có tiện ích.</p>
            )}

            {listing.nearby.length > 0 ? (
              <div>
                <p className="text-[11px] font-semibold text-slate-500">Gần đây</p>
                <ul className="mt-1 list-inside list-disc text-xs text-slate-700">
                  {listing.nearby.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            {listing.videoUrl || (listing.reviewLinks && listing.reviewLinks.length > 0) ? (
              <div>
                <p className="text-[11px] font-semibold text-slate-500">Video / Review</p>
                <ul className="mt-1 space-y-1 text-xs">
                  {listing.videoUrl ? (
                    <li>
                      <a
                        href={listing.videoUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="font-medium text-teal-700 hover:underline"
                      >
                        Video URL
                      </a>
                    </li>
                  ) : null}
                  {(listing.reviewLinks || []).map((item) => (
                    <li key={item.url}>
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        className="font-medium text-teal-700 hover:underline"
                      >
                        {item.platform === 'youtube' ? 'YouTube' : 'TikTok'}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        </ExpandSection>

        <ExpandSection
          id="description"
          title="Mô tả"
          summary={listing.description ? stripListingDescription(listing.description).slice(0, 60) : '—'}
          open={open.description}
          onToggle={toggle}
        >
          <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-700">
            {listing.description ? <ListingRichDescription source={listing.description} /> : '—'}
          </p>
        </ExpandSection>

        <ExpandSection
          id="system"
          title="Thông tin hệ thống"
          summary={`Xem ${listing.viewCount ?? 0} · VIP ${listing.vipLevel ?? 0}`}
          open={open.system}
          onToggle={toggle}
        >
          <dl className="grid grid-cols-2 gap-x-3 gap-y-2.5">
            <Field
              label="Hiển thị (active)"
              value={isActive ? 'Active — đang bật' : 'Inactive — đã tắt / tạm ẩn'}
              emphasize
            />
            <Field label="Lượt xem" value={listing.viewCount ?? 0} />
            <Field
              label="Gia hạn / VIP"
              value={`${listing.renewalCount ?? 0} lần · VIP ${listing.vipLevel ?? 0}`}
            />
            <Field label="Đăng" value={formatListingDate(listing.postedAt)} />
            <Field label="Hết hạn" value={formatListingDate(listing.expiresAt)} />
            <Field
              label="Có thể vào"
              value={
                listing.availableFrom ? formatListingDate(listing.availableFrom) : '—'
              }
            />
            <Field
              label="Duyệt lúc"
              value={listing.approvedAt ? formatListingDate(listing.approvedAt) : '—'}
            />
            <Field label="Cập nhật" value={formatListingDate(listing.updatedAt)} />
            <Field
              label="Refresh"
              value={listing.refreshedAt ? formatListingDate(listing.refreshedAt) : '—'}
            />
          </dl>
        </ExpandSection>
          </>
        )}
      </div>

      <div className="shrink-0 space-y-3 border-t border-slate-100 bg-slate-50/90 p-3 sm:p-4">
        {listing.deletedAt ? (
          // Chủ tin đã xoá (xoá mềm): chỉ còn Khôi phục / Xoá vĩnh viễn — muốn duyệt, bật… thì khôi phục trước
          <div className="space-y-2">
            <p className="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-2 text-[11px] leading-5 text-rose-800">
              Chủ tin đã xoá lúc <strong>{new Date(listing.deletedAt).toLocaleString('vi-VN')}</strong>. Tin không còn
              hiển thị với người dùng; dữ liệu (lượt xem, lưu, báo cáo…) được giữ lại cho thống kê.
            </p>
            <div className="flex flex-wrap gap-2">
              {onRestore ? (
                <button
                  type="button"
                  disabled={pending}
                  onClick={onRestore}
                  className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
                >
                  Khôi phục
                </button>
              ) : null}
              <button
                type="button"
                disabled={pending}
                onClick={onDelete}
                className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
              >
                Xoá vĩnh viễn
              </button>
            </div>
          </div>
        ) : (
        <div className="flex flex-wrap gap-2">
          {(listing.status === 'pending' || listing.status === 'draft') && (
            <button
              type="button"
              disabled={pending}
              onClick={onApprove}
              className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              Duyệt hiển thị
            </button>
          )}
          {/* Tin đã duyệt & đang hiển thị: không từ chối (muốn gỡ thì dùng Tắt hiển thị / Tạm ẩn) */}
          {listing.status !== 'rejected' && !(listing.status === 'active' && isActive) && (
            <button
              type="button"
              disabled={pending}
              onClick={onStartReject}
              className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
            >
              Từ chối
            </button>
          )}
          {listing.status === 'rejected' && (
            <button
              type="button"
              disabled={pending}
              onClick={onApprove}
              className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
            >
              Duyệt lại
            </button>
          )}
          {isActive ? (
            <button
              type="button"
              disabled={pending}
              onClick={() => onSetActive(false)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Tắt (Inactive)
            </button>
          ) : (
            <button
              type="button"
              disabled={pending}
              onClick={() => onSetActive(true)}
              className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
            >
              Bật (Active)
            </button>
          )}
          {listing.status === 'active' && isActive ? (
            <button
              type="button"
              disabled={pending}
              onClick={onHide}
              className="rounded-lg border border-violet-300 bg-violet-50 px-3 py-2 text-xs font-semibold text-violet-800 hover:bg-violet-100 disabled:opacity-50"
            >
              Tạm ẩn
            </button>
          ) : null}
          <button
            type="button"
            disabled={pending}
            onClick={onDelete}
            className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
          >
            Xoá vĩnh viễn
          </button>
          <Link
            href={buildListingPublicPath({
              slug: listing.slug,
              code: listing.code,
              title: listing.title,
              id: listing.id,
            })}
            target="_blank"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Xem public
          </Link>
        </div>
        )}

        {rejectId === listing.id ? (
          <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50/60 p-3">
            <p className="text-xs font-semibold text-amber-900">
              Lý do từ chối (gửi email cho người đăng)
            </p>
            <label className="block text-[11px] font-medium text-amber-900">
              Chọn lý do có sẵn
              <select
                value={rejectPreset}
                onChange={(e) => {
                  const value = e.target.value;
                  setRejectPreset(value);
                  if (value && value !== LISTING_REJECTION_CUSTOM) {
                    onRejectReasonChange(value);
                  } else if (value === LISTING_REJECTION_CUSTOM) {
                    onRejectReasonChange('');
                  }
                }}
                className="mt-1 w-full rounded-md border border-amber-300 bg-white px-2.5 py-2 text-sm text-slate-900 outline-none focus:border-amber-500"
              >
                <option value="">— Chọn —</option>
                {LISTING_REJECTION_PRESETS.map((preset) => (
                  <option key={preset} value={preset}>
                    {preset}
                  </option>
                ))}
                <option value={LISTING_REJECTION_CUSTOM}>Khác (nhập tay)</option>
              </select>
            </label>
            <label className="block text-xs font-semibold text-amber-900">
              {rejectPreset === LISTING_REJECTION_CUSTOM || !rejectPreset
                ? 'Nội dung lý do'
                : 'Chi tiết thêm (tuỳ chọn)'}
              <textarea
                value={rejectReason}
                onChange={(e) => {
                  onRejectReasonChange(e.target.value);
                  if (
                    rejectPreset &&
                    rejectPreset !== LISTING_REJECTION_CUSTOM &&
                    e.target.value !== rejectPreset
                  ) {
                    setRejectPreset(LISTING_REJECTION_CUSTOM);
                  }
                }}
                rows={3}
                placeholder="Lý do sẽ hiển thị trong email thông báo…"
                className="mt-1 w-full rounded-md border border-amber-300 bg-white px-2.5 py-2 text-sm text-slate-900 outline-none focus:border-amber-500"
              />
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={pending || !rejectReason.trim()}
                onClick={onRejectConfirm}
                className="rounded-md bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-800 disabled:opacity-50"
              >
                Xác nhận từ chối & gửi mail
              </button>
              <button
                type="button"
                onClick={() => {
                  setRejectPreset('');
                  onCancelReject();
                }}
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
              >
                Hủy
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
