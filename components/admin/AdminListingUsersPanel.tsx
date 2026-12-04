'use client';

import type { AdminListingPoster } from '@/app/actions/admin-listings.actions';
import {
  getAdminUserDetailAction,
  setListingAutoApproveAction,
  type AdminUserDetail,
} from '@/app/actions/admin-users.actions';
import { ListingAutoApproveDialog } from '@/components/admin/ListingAutoApproveDialog';
import { NotificationBanner } from '@/components/ui/NotificationToast';
import Link from 'next/link';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useFormState } from 'react-dom';

const ShieldIcon = () => (
  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
    <path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.3 7.5 9.5 4.3-1.2 7.5-4.9 7.5-9.5V6L12 3Z" />
    <path d="m8.8 12.2 2.2 2.2 4.3-4.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

function formatWhen(iso: string | null) {
  if (!iso) return '—';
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

function accountTypeLabel(type: string) {
  if (type === 'ORGANIZATION') return 'Tổ chức';
  if (type === 'PERSONAL') return 'Cá nhân';
  return type || '—';
}

function displayName(row: AdminListingPoster) {
  return row.fullname.trim() || 'Chưa có tên';
}

function displayPhone(row: AdminListingPoster) {
  return row.phone.trim() || '—';
}

function Field({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-0.5 text-sm font-medium text-slate-900">{value || '—'}</p>
    </div>
  );
}

export function AdminListingUsersPanel({
  items,
  error,
}: {
  items: AdminListingPoster[];
  error?: string | null;
}) {
  const totalListings = items.reduce((sum, row) => sum + row.listingCount, 0);
  const totalPending = items.reduce((sum, row) => sum + row.pendingCount, 0);

  // Duyệt tin tự động: cấp / thu hồi trong modal Hồ sơ user (người đăng đã ký cam kết với admin)
  const [autoUserId, setAutoUserId] = useState<number | null>(null);
  const autoUser = autoUserId !== null ? (items.find((row) => row.userId === autoUserId) ?? null) : null;
  const [autoState, autoAction] = useFormState(setListingAutoApproveAction, {
    ok: false,
    error: null,
    message: null,
  });
  const [autoNotice, setAutoNotice] = useState<string | null>(null);
  useEffect(() => {
    if (!autoState.ok) return;
    setAutoUserId(null);
    setAutoNotice(autoState.message);
  }, [autoState]);

  const [profileRow, setProfileRow] = useState<AdminListingPoster | null>(null);
  const [profile, setProfile] = useState<AdminUserDetail | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const closeProfile = useCallback(() => {
    setProfileRow(null);
    setProfile(null);
    setProfileError(null);
    setProfileLoading(false);
  }, []);

  const openProfile = useCallback((row: AdminListingPoster) => {
    setProfileRow(row);
    setProfile(null);
    setProfileError(null);
    setProfileLoading(true);
  }, []);

  useEffect(() => {
    if (!profileRow) return;

    let cancelled = false;
    (async () => {
      const result = await getAdminUserDetailAction(profileRow.userId);
      if (cancelled) return;
      setProfileLoading(false);
      if (!result.ok) {
        setProfileError(result.error);
        setProfile(null);
        return;
      }
      setProfile(result.data);
      setProfileError(null);
    })();

    return () => {
      cancelled = true;
    };
  }, [profileRow]);

  useEffect(() => {
    if (!profileRow) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeProfile();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [profileRow, closeProfile]);

  return (
    <div className="flex h-full min-h-[calc(100vh-7rem)] flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Người dùng đăng tin
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Danh sách tài khoản đã có tin đăng · xem chi tiết theo user
          </p>
        </div>
        <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600">
          <span>
            <strong className="text-slate-900">{items.length}</strong> user
          </span>
          <span className="text-slate-300">|</span>
          <span>
            <strong className="text-slate-900">{totalListings}</strong> tin
          </span>
          <span className="text-slate-300">|</span>
          <span>
            <strong className="text-amber-700">{totalPending}</strong> chờ duyệt
          </span>
        </div>
      </header>

      <NotificationBanner message={error || null} tone="error" />
      <NotificationBanner message={autoNotice} tone="success" />

      <div className="flex flex-wrap gap-2">
        <Link
          href="/admin/listings"
          className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-900 hover:bg-teal-100"
        >
          Xem toàn bộ tin đăng
        </Link>
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center shadow-sm">
          <p className="text-base font-semibold text-slate-900">Chưa có user đăng tin</p>
          <p className="mt-1 text-sm text-slate-500">
            Khi có tin trên Nest API, danh sách user sẽ hiện tại đây.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-4 py-3">Họ tên</th>
                  <th className="px-4 py-3">SĐT</th>
                  <th className="px-4 py-3">Tổng tin</th>
                  <th className="px-4 py-3">Chờ duyệt</th>
                  <th className="px-4 py-3">Đang hiện</th>
                  <th className="px-4 py-3">Nháp</th>
                  <th className="px-4 py-3">Từ chối</th>
                  <th className="px-4 py-3">Cập nhật gần nhất</th>
                  <th className="px-4 py-3">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((row) => (
                  <tr key={row.userId} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => openProfile(row)}
                        className="text-left font-semibold text-slate-900 hover:text-teal-800 hover:underline"
                      >
                        {displayName(row)}
                      </button>
                    </td>
                    <td className="px-4 py-3 tabular-nums text-slate-700">
                      {displayPhone(row)}
                    </td>
                    <td className="px-4 py-3 font-semibold tabular-nums text-slate-900">
                      {row.listingCount}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-amber-700">
                      {row.pendingCount}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-emerald-700">
                      {row.approvedCount}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-slate-600">
                      {row.draftCount}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-rose-700">
                      {row.rejectedCount}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                      {formatWhen(row.lastUpdatedAt)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/admin/listings?accountId=${encodeURIComponent(String(row.userId))}`}
                          className="rounded-md border border-teal-200 bg-teal-50 px-2.5 py-1.5 text-xs font-medium text-teal-800 hover:bg-teal-100"
                        >
                          Xem tin đăng
                        </Link>
                        {row.pendingCount > 0 ? (
                          <Link
                            href={`/admin/listings?accountId=${encodeURIComponent(String(row.userId))}&status=pending`}
                            className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-100"
                          >
                            Chờ duyệt
                          </Link>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => openProfile(row)}
                          className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Hồ sơ user
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {autoUser ? (
        <ListingAutoApproveDialog
          key={autoUser.userId}
          user={{
            id: autoUser.userId,
            fullname: displayName(autoUser),
            email: autoUser.email,
            phone: autoUser.phone,
            listingAutoApprove: autoUser.listingAutoApprove,
          }}
          action={autoAction}
          state={autoState}
          onClose={() => setAutoUserId(null)}
        />
      ) : null}

      {profileRow ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="listing-user-profile-title"
          onClick={closeProfile}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-auto rounded-xl bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <p
                  id="listing-user-profile-title"
                  className="text-lg font-semibold text-slate-900"
                >
                  Hồ sơ người dùng
                </p>
                <p className="text-sm text-slate-600">
                  {profile?.email || displayName(profileRow)}
                </p>
              </div>
              <button
                type="button"
                onClick={closeProfile}
                className="rounded-md px-2 py-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                Đóng
              </button>
            </div>

            <div className="space-y-4 px-5 py-4 text-sm">
              {profileLoading ? (
                <p className="py-8 text-center text-slate-500">Đang tải hồ sơ…</p>
              ) : null}

              {profileError ? (
                <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">
                  {profileError}
                </p>
              ) : null}

              {profile ? (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Họ tên" value={profile.fullname || '—'} />
                    <Field label="Email" value={profile.email || '—'} />
                    <Field label="Số điện thoại" value={profile.phone || '—'} />
                    <Field label="Loại tài khoản" value={accountTypeLabel(profile.accountType)} />
                    <Field label="Role" value={profile.role || '—'} />
                    <Field label="Trạng thái" value={profile.status || '—'} />
                    <Field
                      label="Email đã xác minh"
                      value={profile.isEmailVerified ? 'Có' : 'Chưa'}
                    />
                    <Field label="Auth provider" value={profile.authProvider || '—'} />
                    <Field label="Ngày tạo" value={formatWhen(profile.createdAt || null)} />
                    <Field label="Cập nhật" value={formatWhen(profile.updatedAt || null)} />
                  </div>

                  <div className="rounded-lg border border-slate-200 p-3">
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                      Thống kê tin đăng
                    </p>
                    <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
                      <div className="rounded bg-slate-50 px-2 py-1.5 text-center">
                        <p className="text-lg font-semibold tabular-nums text-slate-900">
                          {profileRow.listingCount}
                        </p>
                        <p className="text-[11px] text-slate-500">Tổng</p>
                      </div>
                      <div className="rounded bg-amber-50 px-2 py-1.5 text-center">
                        <p className="text-lg font-semibold tabular-nums text-amber-800">
                          {profileRow.pendingCount}
                        </p>
                        <p className="text-[11px] text-amber-700">Chờ duyệt</p>
                      </div>
                      <div className="rounded bg-emerald-50 px-2 py-1.5 text-center">
                        <p className="text-lg font-semibold tabular-nums text-emerald-800">
                          {profileRow.approvedCount}
                        </p>
                        <p className="text-[11px] text-emerald-700">Đang hiện</p>
                      </div>
                      <div className="rounded bg-slate-50 px-2 py-1.5 text-center">
                        <p className="text-lg font-semibold tabular-nums text-slate-700">
                          {profileRow.draftCount}
                        </p>
                        <p className="text-[11px] text-slate-500">Nháp</p>
                      </div>
                      <div className="rounded bg-rose-50 px-2 py-1.5 text-center">
                        <p className="text-lg font-semibold tabular-nums text-rose-800">
                          {profileRow.rejectedCount}
                        </p>
                        <p className="text-[11px] text-rose-700">Từ chối</p>
                      </div>
                    </div>
                    <p className="mt-2 text-xs text-slate-500">
                      Cập nhật tin gần nhất: {formatWhen(profileRow.lastUpdatedAt)}
                    </p>
                  </div>

                  {(() => {
                    const row = items.find((r) => r.userId === profileRow.userId) ?? profileRow;
                    const info = row.listingAutoApprove;
                    return (
                      <div
                        className={`flex flex-wrap items-start justify-between gap-3 rounded-lg border p-3 ${
                          info?.enabled ? 'border-emerald-200 bg-emerald-50/60' : 'border-slate-200'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">
                            Kiểm duyệt tin đăng
                          </p>
                          {info?.enabled ? (
                            <>
                              <p className="mt-1 font-medium text-emerald-800">
                                ✓ Duyệt tin tự động (đã ký cam kết)
                              </p>
                              <p className="text-xs text-slate-600">
                                Cấp lúc {formatWhen(info.grantedAt)}
                                {info.note ? ` · ${info.note}` : ''}
                              </p>
                            </>
                          ) : (
                            <p className="mt-1 text-slate-700">Kiểm duyệt thường — tin chờ admin duyệt</p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setAutoUserId(row.userId)}
                          className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-3 py-2 text-xs font-semibold ${
                            info?.enabled
                              ? 'border-rose-200 bg-white text-rose-700 hover:bg-rose-50'
                              : 'border-emerald-300 bg-white text-emerald-800 hover:bg-emerald-50'
                          }`}
                        >
                          <ShieldIcon />
                          {info?.enabled ? 'Thu hồi' : 'Cấp duyệt tự động'}
                        </button>
                      </div>
                    );
                  })()}

                  <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-3">
                    <Link
                      href={`/admin/listings?accountId=${encodeURIComponent(String(profileRow.userId))}`}
                      className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-900 hover:bg-teal-100"
                    >
                      Xem tin đăng của user
                    </Link>
                    <Link
                      href={`/admin/users?keyword=${encodeURIComponent(profile.email || '')}`}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Mở trang quản lý user
                    </Link>
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
