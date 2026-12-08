'use client';

import {
  approveAdminListingAction,
  deleteAdminListingAction,
  getAdminListingAction,
  handleAdminListingReportAction,
  hideAdminListingAction,
  rejectAdminListingAction,
  restoreAdminListingAction,
  setAdminListingActiveAction,
  type AdminListingFormState,
  type AdminListingRow,
  type AdminListingTodayStats,
  type AdminListingTotals,
} from '@/app/actions/admin-listings.actions';
import type { AdminAccountOption } from '@/app/actions/admin-users.actions';
import { AccountFilterCombobox } from '@/components/admin/AccountFilterCombobox';
import { AdminListingDetailPanel } from '@/components/admin/AdminListingDetailPanel';
import { ListingCodeChip } from '@/components/listings/ListingCodeChip';
import { NotificationBanner, ToastNotification } from '@/components/ui/NotificationToast';
import {
  LISTING_DELETED_FILTER,
  USER_LISTING_STATUS_LABEL,
  posterTypeLabel,
  type UserListingStatus,
} from '@/lib/user-listings';
import type { ListingSource } from '@/lib/listing-source';
import { SCRAPE_SITE_OPTIONS } from '@/lib/scrape-sites';
import { formatListingDate, formatVnd } from '@/lib/sample-room-listings';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, useTransition } from 'react';

const INITIAL: AdminListingFormState = { error: null, message: null };

const STATUS_FILTERS: Array<{
  value: string;
  label: string;
  /** Không có = không hiện số đếm trong ngày */
  countKey?: keyof AdminListingTotals;
}> = [
  // "Tất cả" không gồm tin người dùng đã xoá — xem ở tab "Người dùng đã xoá"
  { value: '', label: 'Tất cả', countKey: 'all' },
  { value: 'pending', label: 'Chờ duyệt', countKey: 'pending' },
  { value: 'approved', label: 'Đang hiển thị', countKey: 'approved' },
  { value: 'draft', label: 'Nháp', countKey: 'draft' },
  { value: 'rejected', label: 'Từ chối', countKey: 'rejected' },
  { value: 'expired', label: 'Hết hạn (status)', countKey: 'expired' },
  // Chủ tin tự xoá (xoá mềm) — ẩn với người dùng, dữ liệu giữ cho thống kê; chỉ admin xoá vĩnh viễn
  { value: LISTING_DELETED_FILTER, label: 'Người dùng đã xoá', countKey: 'deleted' },
];

const SORT_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'newest', label: 'Mới nhất' },
  { value: 'admin', label: 'Ưu tiên: chờ duyệt → còn hạn → mới' },
  { value: 'oldest', label: 'Cũ nhất' },
  { value: 'expires_asc', label: 'Sắp hết hạn' },
  { value: 'expires_desc', label: 'Hết hạn xa nhất' },
];

const VALIDITY_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'all', label: 'Mọi hạn' },
  { value: 'valid', label: 'Còn hạn' },
  { value: 'expired', label: 'Đã hết hạn' },
];

const LIMIT_OPTIONS = [10, 20, 30, 50];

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

function buildFilterHref(
  basePath: string,
  opts: {
    status?: string;
    accountId?: string;
    scrapeSite?: string;
    search?: string;
    page?: number;
    limit?: number;
    sort?: string;
    postedSort?: string;
    priceSort?: string;
    validity?: string;
  },
) {
  const qs = new URLSearchParams();
  if (opts.status) qs.set('status', opts.status);
  if (opts.accountId) qs.set('accountId', opts.accountId);
  if (opts.scrapeSite) qs.set('scrapeSite', opts.scrapeSite);
  if (opts.search) qs.set('q', opts.search);
  if (opts.priceSort) qs.set('priceSort', opts.priceSort);
  if (opts.postedSort && opts.postedSort !== 'newest') {
    qs.set('postedSort', opts.postedSort);
  }
  if (!opts.priceSort && !opts.postedSort) {
    if (opts.sort && opts.sort !== 'newest') qs.set('sort', opts.sort);
  }
  if (opts.validity && opts.validity !== 'all') qs.set('validity', opts.validity);
  if (opts.limit && opts.limit !== 10) qs.set('limit', String(opts.limit));
  if (opts.page && opts.page > 1) qs.set('page', String(opts.page));
  const s = qs.toString();
  return s ? `${basePath}?${s}` : basePath;
}

function pageWindow(current: number, total: number) {
  const pages: number[] = [];
  const start = Math.max(1, current - 2);
  const end = Math.min(total, current + 2);
  for (let i = start; i <= end; i += 1) pages.push(i);
  return pages;
}

export function AdminListingsPanel({
  items,
  total,
  page,
  limit,
  totalPages,
  filters,
  error,
  todayStats,
  selectedAccount = null,
  listingSource = 'user',
  basePath = '/admin/listings',
}: {
  items: AdminListingRow[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  error?: string | null;
  todayStats: AdminListingTodayStats;
  selectedAccount?: AdminAccountOption | null;
  /** Khóa cứng luồng dữ liệu cho page admin */
  listingSource?: ListingSource;
  basePath?: string;
  filters: {
    status: string;
    accountId: string;
    scrapeSite?: string;
    search: string;
    sort: string;
    /** Trang cào: ngày đăng (newest|oldest) — khi sort không phải giá */
    postedSort?: string;
    /** Trang cào: giá (''|price_asc|price_desc) */
    priceSort?: string;
    validity: string;
    limit: number;
  };
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [flash, setFlash] = useState<AdminListingFormState>(INITIAL);
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  // Tìm đúng mã tin (vd mở từ thông báo) → chọn sẵn tin đó, kể cả khi không đứng đầu danh sách
  const codeMatchId = useMemo(() => {
    const term = filters.search.trim().toUpperCase();
    return term ? items.find((item) => item.code?.toUpperCase() === term)?.id ?? null : null;
  }, [items, filters.search]);
  const [selectedId, setSelectedId] = useState<string | null>(codeMatchId ?? items[0]?.id ?? null);
  const [detail, setDetail] = useState<AdminListingRow | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const isScraped = listingSource === 'scraped';
  const pageTitle = isScraped
    ? 'Tin thu thập (cào web)'
    : 'Tin đăng người dùng';

  useEffect(() => {
    if (!items.some((item) => item.id === selectedId)) {
      setSelectedId(codeMatchId ?? items[0]?.id ?? null);
    }
  }, [items, selectedId, codeMatchId]);

  useEffect(() => {
    if (codeMatchId) setSelectedId(codeMatchId);
  }, [codeMatchId]);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      setDetailError(null);
      setDetailLoading(false);
      return;
    }

    let cancelled = false;
    setDetailLoading(true);
    setDetailError(null);

    void getAdminListingAction(selectedId).then((result) => {
      if (cancelled) return;
      if (!result.ok) {
        setDetail(null);
        setDetailError(result.error);
        setDetailLoading(false);
        return;
      }
      setDetail(result.data);
      setDetailError(null);
      setDetailLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [selectedId]);

  const listSelected = useMemo(
    () => items.find((item) => item.id === selectedId) ?? null,
    [items, selectedId],
  );
  const selected = detail ?? listSelected;

  const from = total === 0 ? 0 : (page - 1) * limit + 1;
  const to = Math.min(total, page * limit);
  const pages = pageWindow(page, totalPages);

  const [moderationTick, setModerationTick] = useState(0);

  const runAction = (fn: () => Promise<AdminListingFormState>) => {
    startTransition(async () => {
      const result = await fn();
      setFlash(result);
      if (!result.error) {
        setRejectId(null);
        setRejectReason('');
        setModerationTick((n) => n + 1);
        if (selectedId) {
          const refreshed = await getAdminListingAction(selectedId);
          if (refreshed.ok) setDetail(refreshed.data);
        }
        router.refresh();
      }
    });
  };

  const hrefBase = {
    status: filters.status,
    accountId: isScraped ? undefined : filters.accountId,
    scrapeSite: isScraped ? filters.scrapeSite || '' : undefined,
    search: filters.search,
    sort: isScraped ? undefined : filters.sort,
    postedSort: isScraped ? filters.postedSort || 'newest' : undefined,
    priceSort: isScraped ? filters.priceSort || '' : undefined,
    validity: isScraped ? undefined : filters.validity,
    limit: filters.limit,
  };

  return (
    <div className="flex h-full min-h-[calc(100vh-7rem)] flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          {pageTitle}
        </h1>
      </header>

      <NotificationBanner message={flash.error || error || null} tone="error" />
      <ToastNotification message={flash.message} tone="success" title="Tin đăng" />


      <div className="flex flex-wrap gap-2">
        {!isScraped ? (
          <Link
            href="/admin/listing-users"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            ← Người dùng đăng tin
          </Link>
        ) : null}
        <Link
          href={isScraped ? '/admin/listings' : '/admin/listings-scraped'}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          {isScraped ? '→ Tin người dùng đăng' : '→ Tin thu thập (cào)'}
        </Link>
      </div>

      <form
        method="get"
        action={basePath}
        className="grid gap-2 rounded-xl border border-slate-200 bg-white p-3 shadow-sm lg:grid-cols-[1.2fr_minmax(14rem,1.1fr)_1fr_140px_100px_auto]"
      >
        <input
          name="q"
          defaultValue={filters.search}
          placeholder="Tìm theo mã tin, tiêu đề, id…"
          className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
        />
        {isScraped ? (
          <select
            name="scrapeSite"
            defaultValue={filters.scrapeSite || ''}
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
          >
            <option value="">Tất cả nguồn cào</option>
            {SCRAPE_SITE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        ) : (
          <AccountFilterCombobox
            key={`account-${filters.accountId || 'all'}`}
            name="accountId"
            initialAccountId={filters.accountId}
            initialAccount={selectedAccount}
          />
        )}
        {isScraped ? (
          <>
            <select
              name="postedSort"
              defaultValue={filters.postedSort || 'newest'}
              className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
              aria-label="Ngày đăng"
            >
              <option value="newest">Ngày đăng · mới nhất</option>
              <option value="oldest">Ngày đăng · cũ nhất</option>
            </select>
            <select
              name="priceSort"
              defaultValue={filters.priceSort || ''}
              className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
              aria-label="Giá"
            >
              <option value="">Giá · mặc định</option>
              <option value="price_asc">Giá · thấp → cao</option>
              <option value="price_desc">Giá · cao → thấp</option>
            </select>
          </>
        ) : (
          <>
            <select
              name="sort"
              defaultValue={filters.sort || 'newest'}
              className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
            >
              {SORT_OPTIONS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
            <select
              name="validity"
              defaultValue={filters.validity || 'all'}
              className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
            >
              {VALIDITY_OPTIONS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </>
        )}
        <select
          name="limit"
          defaultValue={String(filters.limit || 10)}
          className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
        >
          {LIMIT_OPTIONS.map((n) => (
            <option key={n} value={n}>
              {n}/trang
            </option>
          ))}
        </select>
        <input type="hidden" name="status" value={filters.status} />
        <button
          type="submit"
          className="h-10 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800"
        >
          Lọc
        </button>
      </form>

      {!isScraped ? (
        <div className="flex flex-wrap items-center gap-2">
          {STATUS_FILTERS.filter((item) => !(isScraped && item.value === LISTING_DELETED_FILTER)).map((item) => {
            const active = filters.status === item.value;
            // Số trên tab = TỔNG toàn bộ; "hôm nay" (tin tạo trong ngày) hiện ở tooltip
            const todayCount =
              item.countKey && item.countKey !== 'deleted'
                ? Number(todayStats[item.countKey]) || 0
                : 0;
            const count = item.countKey
              ? todayStats.totals
                ? Number(todayStats.totals[item.countKey]) || 0
                : todayCount // API cũ chưa trả tổng
              : null;
            return (
              <Link
                key={item.value || 'all'}
                title={
                  count !== null && item.countKey !== 'deleted'
                    ? `Tổng ${count} tin · hôm nay thêm ${todayCount}`
                    : undefined
                }
                href={buildFilterHref(basePath, {
                  ...hrefBase,
                  status: item.value,
                  page: 1,
                })}
                className={[
                  'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition',
                  active
                    ? 'border-teal-700 bg-teal-700 text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
                ].join(' ')}
              >
                {item.label}
                {count !== null ? (
                  <span
                    className={[
                      'inline-flex min-w-[1.25rem] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums',
                      active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700',
                    ].join(' ')}
                  >
                    {count}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </div>
      ) : null}

      <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(340px,1.05fr)]">
        <div className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          {items.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <p className="text-base font-semibold text-slate-900">Không có tin đăng</p>
              <p className="mt-1 text-sm text-slate-500">
                {isScraped ? 'Thử đổi bộ lọc hoặc nguồn cào.' : 'Thử đổi bộ lọc hoặc accountId.'}
              </p>
            </div>
          ) : (
            <div className="min-h-0 flex-1 overflow-y-auto">
              <ul className="divide-y divide-slate-100">
                {items.map((item) => {
                  const active = item.id === selectedId;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(item.id)}
                        className={[
                          'flex w-full items-start gap-3 px-4 py-3 text-left transition',
                          active ? 'bg-teal-50/80' : 'hover:bg-slate-50',
                          item.deletedAt ? 'opacity-70' : '',
                        ].join(' ')}
                      >
                        <div className="h-14 w-16 shrink-0 overflow-hidden rounded-md bg-slate-200">
                          {item.coverImage || item.images[0] ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={item.coverImage || item.images[0]}
                              alt=""
                              className="h-full w-full object-cover"
                            />
                          ) : null}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <ListingCodeChip code={item.code} copyable={false} />
                            <p className="truncate text-sm font-semibold text-slate-900">
                              {item.title}
                            </p>
                            {/* Tin chủ đã xoá: bỏ các nhãn trạng thái / hạn / nguồn */}
                            {item.deletedAt ? null : (
                              <>
                                <StatusBadge status={item.status} />
                                <span
                                  className={[
                                    'inline-flex rounded-md border px-1.5 py-0.5 text-[10px] font-semibold',
                                    item.isActive !== false
                                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                      : 'border-slate-300 bg-slate-100 text-slate-600',
                                  ].join(' ')}
                                >
                                  {item.isActive !== false ? 'Active' : 'Inactive'}
                                </span>
                                <ValidityBadge item={item} />
                                <span
                                  className={[
                                    'inline-flex rounded-md border px-1.5 py-0.5 text-[10px] font-semibold',
                                    (item.listingSource || listingSource) === 'scraped'
                                      ? 'border-violet-200 bg-violet-50 text-violet-800'
                                      : 'border-teal-200 bg-teal-50 text-teal-900',
                                  ].join(' ')}
                                >
                                  {(item.listingSource || listingSource) === 'scraped'
                                    ? 'Cào'
                                    : 'User'}
                                </span>
                              </>
                            )}
                            {item.locationMismatch ? (
                              <span className="inline-flex rounded-md border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
                                Nghi ngờ vị trí
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-0.5 truncate text-xs text-slate-500">
                            #{item.id}
                            {item.slug ? ` · ${item.slug}` : ''} · {item.roomType} ·{' '}
                            {posterTypeLabel(item.posterType)}
                          </p>
                          <p className="mt-1 text-xs text-slate-600">
                            <span className="font-semibold text-slate-800">
                              {formatVnd(item.price)}
                            </span>
                            {' · '}
                            {item.ward}, {item.district}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            Đăng {formatListingDate(item.postedAt)} · Hết hạn{' '}
                            {formatListingDate(item.expiresAt)}
                          </p>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {/* Pagination luôn hiện */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/80 px-4 py-2.5 text-xs text-slate-600">
            <span>
              Hiển thị <strong className="text-slate-900">{from}</strong>–
              <strong className="text-slate-900">{to}</strong> /{' '}
              <strong className="text-slate-900">{total}</strong> tin · trang{' '}
              <strong className="text-slate-900">
                {page}/{Math.max(1, totalPages)}
              </strong>
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <Link
                href={buildFilterHref(basePath, { ...hrefBase, page: Math.max(1, page - 1) })}
                aria-disabled={page <= 1}
                className={[
                  'rounded-md border px-2.5 py-1 font-medium',
                  page <= 1
                    ? 'pointer-events-none border-slate-100 text-slate-300'
                    : 'border-slate-300 bg-white hover:bg-slate-50',
                ].join(' ')}
              >
                Trước
              </Link>
              {pages[0] > 1 ? (
                <>
                  <Link
                    href={buildFilterHref(basePath, { ...hrefBase, page: 1 })}
                    className="rounded-md border border-slate-300 bg-white px-2.5 py-1 font-medium hover:bg-slate-50"
                  >
                    1
                  </Link>
                  {pages[0] > 2 ? <span className="px-1 text-slate-400">…</span> : null}
                </>
              ) : null}
              {pages.map((p) => (
                <Link
                  key={p}
                  href={buildFilterHref(basePath, { ...hrefBase, page: p })}
                  className={[
                    'rounded-md border px-2.5 py-1 font-medium',
                    p === page
                      ? 'border-teal-700 bg-teal-700 text-white'
                      : 'border-slate-300 bg-white hover:bg-slate-50',
                  ].join(' ')}
                >
                  {p}
                </Link>
              ))}
              {pages[pages.length - 1] < totalPages ? (
                <>
                  {pages[pages.length - 1] < totalPages - 1 ? (
                    <span className="px-1 text-slate-400">…</span>
                  ) : null}
                  <Link
                    href={buildFilterHref(basePath, { ...hrefBase, page: totalPages })}
                    className="rounded-md border border-slate-300 bg-white px-2.5 py-1 font-medium hover:bg-slate-50"
                  >
                    {totalPages}
                  </Link>
                </>
              ) : null}
              <Link
                href={buildFilterHref(basePath, {
                  ...hrefBase,
                  page: Math.min(totalPages, page + 1),
                })}
                aria-disabled={page >= totalPages}
                className={[
                  'rounded-md border px-2.5 py-1 font-medium',
                  page >= totalPages
                    ? 'pointer-events-none border-slate-100 text-slate-300'
                    : 'border-slate-300 bg-white hover:bg-slate-50',
                ].join(' ')}
              >
                Sau
              </Link>
            </div>
          </div>
        </div>

        <aside className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          {!selectedId ? (
            <p className="px-4 py-10 text-center text-sm text-slate-500">
              Chọn một tin để xem chi tiết.
            </p>
          ) : detailLoading && !selected ? (
            <p className="px-4 py-10 text-center text-sm text-slate-500">
              Đang tải chi tiết tin…
            </p>
          ) : detailError && !selected ? (
            <p className="px-4 py-10 text-center text-sm text-rose-600">{detailError}</p>
          ) : !selected ? (
            <p className="px-4 py-10 text-center text-sm text-slate-500">
              Không tìm thấy tin đăng.
            </p>
          ) : (
            <AdminListingDetailPanel
              listing={selected}
              detailLoading={detailLoading}
              detailError={detailError}
              pending={pending}
              moderationTick={moderationTick}
              rejectId={rejectId}
              rejectReason={rejectReason}
              onRejectReasonChange={setRejectReason}
              onStartReject={() => {
                setRejectId(selected.id);
                setRejectReason('');
              }}
              onCancelReject={() => setRejectId(null)}
              onApprove={() => {
                const fd = new FormData();
                fd.set('id', selected.id);
                runAction(() => approveAdminListingAction(fd));
              }}
              onRejectConfirm={() => {
                const fd = new FormData();
                fd.set('id', selected.id);
                fd.set('rejectionReason', rejectReason);
                runAction(() => rejectAdminListingAction(fd));
              }}
              onSetActive={(isActive) => {
                const fd = new FormData();
                fd.set('id', selected.id);
                fd.set('isActive', isActive ? '1' : '0');
                if (!isActive) {
                  fd.set('reason', 'Admin tắt hiển thị tin đăng');
                }
                runAction(() => setAdminListingActiveAction(fd));
              }}
              onHide={() => {
                if (
                  !confirm(
                    `Tạm ẩn tin #${selected.id}? Tin vẫn giữ trạng thái duyệt nhưng không hiện công khai.`,
                  )
                ) {
                  return;
                }
                const fd = new FormData();
                fd.set('id', selected.id);
                fd.set('reason', 'Tạm ẩn do báo cáo / kiểm duyệt');
                runAction(() => hideAdminListingAction(fd));
              }}
              onHandleReport={({
                reportId,
                status,
                resolutionAction,
                resolutionNote,
                hideListing,
              }) => {
                const fd = new FormData();
                fd.set('reportId', reportId);
                fd.set('status', status);
                fd.set('resolutionAction', resolutionAction);
                if (resolutionNote) fd.set('resolutionNote', resolutionNote);
                fd.set('hideListing', hideListing ? '1' : '0');
                runAction(() => handleAdminListingReportAction(fd));
              }}
              onRestore={() => {
                if (!confirm(`Khôi phục tin #${selected.id}? Tin trở lại dạng tạm ẩn (Inactive).`)) return;
                const fd = new FormData();
                fd.set('id', selected.id);
                runAction(() => restoreAdminListingAction(fd));
              }}
              onDelete={() => {
                if (
                  !confirm(
                    `Xóa VĨNH VIỄN tin #${selected.id}?\n\nLượt xem, lượt lưu, báo cáo, lịch hẹn của tin bị xoá theo và không còn dùng cho thống kê. Không thể hoàn tác.`,
                  )
                ) {
                  return;
                }
                const fd = new FormData();
                fd.set('id', selected.id);
                runAction(() => deleteAdminListingAction(fd));
              }}
            />
          )}
        </aside>
      </div>
    </div>
  );
}
