'use client';

import {
  banAdminUserAction,
  rotateAdminUserApiKeysAction,
  updateAdminUserRoleAction,
} from '@/app/actions/admin-users.actions';
import {
  buildAdminUsersHref,
  isoToDateInputValue,
  type AdminUsersParsedQuery,
} from '@/lib/admin-users-query';
import { FEATURE_API_KEYS } from '@/lib/features';
import type { AdminUsersListResponse } from '@/app/(admin)/admin/users/fetch-admin-users';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useFormState } from 'react-dom';

function formatDt(iso: string) {
  try {
    return new Date(iso).toLocaleString('vi-VN', {
      dateStyle: 'short',
      timeStyle: 'short',
    });
  } catch {
    return iso;
  }
}

export function AdminUsersManagement({
  data,
  query,
}: {
  data: AdminUsersListResponse;
  query: AdminUsersParsedQuery;
}) {
  const { items, pagination } = data;
  const { page, totalPages, total, limit } = pagination;
  const [selectedUser, setSelectedUser] = useState<AdminUsersListResponse['items'][number] | null>(
    null,
  );
  const [roleUser, setRoleUser] = useState<AdminUsersListResponse['items'][number] | null>(null);
  const [apiKeyUser, setApiKeyUser] = useState<AdminUsersListResponse['items'][number] | null>(null);
  const [banUser, setBanUser] = useState<AdminUsersListResponse['items'][number] | null>(null);
  const [roleState, roleAction] = useFormState(updateAdminUserRoleAction, {
    ok: false,
    error: null,
    message: null,
  });
  const [apiKeyState, apiKeyAction] = useFormState(rotateAdminUserApiKeysAction, {
    ok: false,
    error: null,
    message: null,
  });
  const [banState, banAction] = useFormState(banAdminUserAction, {
    ok: false,
    error: null,
    message: null,
  });
  const sttStart = useMemo(() => (page - 1) * limit, [page, limit]);

  useEffect(() => {
    if (roleState.ok) {
      setRoleUser(null);
    }
  }, [roleState.ok]);

  useEffect(() => {
    if (apiKeyState.ok) {
      setApiKeyUser(null);
    }
  }, [apiKeyState.ok]);

  useEffect(() => {
    if (banState.ok) {
      setBanUser(null);
    }
  }, [banState.ok]);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-slate-900">Danh sách user / đăng ký mới</h1>
        <p className="mt-1 text-sm text-slate-600">
          Tra cứu nhanh theo trạng thái, từ khóa và khoảng ngày đăng ký.
        </p>
      </header>

      <form
        method="get"
        action="/admin/users"
        className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm md:p-5"
      >
        <input type="hidden" name="page" value="1" />

        <div className="grid gap-3 md:grid-cols-[minmax(0,10rem)_minmax(0,1fr)_minmax(0,10.5rem)_minmax(0,10.5rem)_auto] md:items-end">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-600">Trạng thái</span>
            <select
              name="status"
              defaultValue={query.status ?? ''}
              className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
            >
              <option value="">Tất cả</option>
              <option value="ACTIVE">Đang hoạt động</option>
              <option value="INACTIVE">Ngừng hoạt động</option>
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-600">Tìm kiếm</span>
            <input
              name="keyword"
              defaultValue={query.keyword ?? ''}
              placeholder="Email, họ tên hoặc SĐT…"
              className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 placeholder:text-slate-400"
              autoComplete="off"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-600">Từ ngày</span>
            <input
              type="date"
              name="registeredFrom"
              defaultValue={isoToDateInputValue(query.registeredFrom)}
              className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-600">Đến ngày</span>
            <input
              type="date"
              name="registeredTo"
              defaultValue={isoToDateInputValue(query.registeredTo)}
              className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900"
            />
          </label>

          <div className="flex flex-wrap items-center gap-2 md:pb-0.5">
            <Link
              href="/admin/users"
              className="inline-flex h-10 items-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              Làm mới
            </Link>
            <button
              type="submit"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-teal-900"
            >
              <svg
                className="h-4 w-4 shrink-0 opacity-95"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m21 21-4.35-4.35" />
              </svg>
              Tra cứu
            </button>
          </div>
        </div>

        <details className="mt-5 border-t border-slate-100 pt-4">
          <summary className="cursor-pointer select-none text-sm font-medium text-slate-700 hover:text-slate-900">
            Bộ lọc nâng cao
          </summary>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-600">Loại tài khoản</span>
              <select
                name="accountType"
                defaultValue={query.accountType ?? ''}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Tất cả</option>
                <option value="PERSONAL">Cá nhân</option>
                <option value="ORGANIZATION">Tổ chức</option>
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-600">Role</span>
              <select
                name="role"
                defaultValue={query.role ?? ''}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Tất cả</option>
                <option value="ADMIN">ADMIN</option>
                <option value="MANAGER">MANAGER</option>
                <option value="CUSTOMER">CUSTOMER</option>
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-600">Đăng ký trong N ngày gần nhất</span>
              <input
                name="newWithinDays"
                type="number"
                min={1}
                max={365}
                defaultValue={query.newWithinDays ?? ''}
                placeholder="VD: 7"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-600">Sắp xếp theo</span>
              <select
                name="sortBy"
                defaultValue={query.sortBy}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="created_at">Ngày đăng ký</option>
                <option value="updated_at">Ngày cập nhật</option>
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-600">Thứ tự</span>
              <select
                name="sortOrder"
                defaultValue={query.sortOrder}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="DESC">Mới nhất trước</option>
                <option value="ASC">Cũ nhất trước</option>
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-600">Số dòng / trang</span>
              <select
                name="limit"
                defaultValue={String(query.limit)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {[10, 20, 50, 100].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </details>
      </form>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <p className="text-sm font-medium text-slate-800">
            {total} tài khoản · trang {page}/{Math.max(1, totalPages)}
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
              <tr>
                <th className="whitespace-nowrap px-3 py-2">STT</th>
                <th className="whitespace-nowrap px-3 py-2">Email</th>
                <th className="whitespace-nowrap px-3 py-2">Tên</th>
                <th className="whitespace-nowrap px-3 py-2">SĐT</th>
                <th className="whitespace-nowrap px-3 py-2">Loại</th>
                <th className="whitespace-nowrap px-3 py-2">Role</th>
                <th className="whitespace-nowrap px-3 py-2">Trạng thái</th>
                <th className="whitespace-nowrap px-3 py-2">Active</th>
                <th className="whitespace-nowrap px-3 py-2">Email ✓</th>
                <th className="whitespace-nowrap px-3 py-2">Auth</th>
                <th className="whitespace-nowrap px-3 py-2">Đăng ký</th>
                <th className="whitespace-nowrap px-3 py-2">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((row, index) => (
                <tr key={row.id} className="hover:bg-slate-50/80">
                  <td className="whitespace-nowrap px-3 py-2 font-mono text-xs text-slate-600">
                    {sttStart + index + 1}
                  </td>
                  <td className="max-w-[180px] truncate px-3 py-2 text-slate-900">{row.email}</td>
                  <td className="max-w-[160px] px-3 py-2 text-slate-800">
                    <p className="truncate">{row.fullname}</p>
                    {row.listingAutoApprove?.enabled ? (
                      <span
                        className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap text-emerald-700 ring-1 ring-emerald-200"
                        title={`Tin đăng được duyệt tự động${
                          row.listingAutoApprove.note ? ` — ${row.listingAutoApprove.note}` : ''
                        }`}
                      >
                        ✓ Duyệt tin tự động
                      </span>
                    ) : null}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-slate-700">{row.phone || '—'}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-slate-700" title={row.accountType}>
                    {row.accountTypeLabel}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-800">
                      {row.role}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-xs">{row.status}</td>
                  <td className="whitespace-nowrap px-3 py-2">
                    {row.isActive ? (
                      <span className="text-emerald-700">Có</span>
                    ) : (
                      <span className="text-slate-500">Không</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">
                    {row.isEmailVerified ? (
                      <span className="text-emerald-700">✓</span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-xs text-slate-600">{row.authProvider}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-xs text-slate-600">{formatDt(row.createdAt)}</td>
                  <td className="whitespace-nowrap px-3 py-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        title="Xem chi tiết"
                        onClick={() => setSelectedUser(row)}
                        className="rounded-lg border border-slate-300 bg-white p-2 text-slate-700 hover:bg-slate-50"
                      >
                        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      </button>
                    <button
                      type="button"
                        title="Cập nhật quyền"
                        onClick={() => setRoleUser(row)}
                        className="rounded-lg border border-slate-300 bg-white p-2 text-slate-700 hover:bg-slate-50"
                      >
                        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M12 2l3 6 6 .9-4.5 4.4 1 6.2L12 17l-5.5 2.5 1-6.2L3 8.9 9 8z" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        title={row.isActive ? 'Chặn user' : 'Mở khóa user'}
                        onClick={() => setBanUser(row)}
                        className={`rounded-lg border bg-white p-2 hover:bg-slate-50 ${
                          row.isActive
                            ? 'border-rose-200 text-rose-700'
                            : 'border-emerald-200 text-emerald-700'
                        }`}
                      >
                        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                          {row.isActive ? (
                            <>
                              <circle cx="12" cy="12" r="9" />
                              <path d="M7 7l10 10" />
                            </>
                          ) : (
                            <>
                              <path d="M7 11v-1a5 5 0 0 1 10 0v1" />
                              <rect x="6" y="11" width="12" height="9" rx="2" />
                            </>
                          )}
                        </svg>
                      </button>
                      {FEATURE_API_KEYS && row.accountType === 'ORGANIZATION' ? (
                        <button
                          type="button"
                          title="Thay đổi API key"
                          onClick={() => setApiKeyUser(row)}
                          className="rounded-lg border border-slate-300 bg-white p-2 text-slate-700 hover:bg-slate-50"
                        >
                          <svg
                            viewBox="0 0 24 24"
                            className="h-4 w-4"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                          >
                            <path d="M21 2v6h-6" />
                            <path d="M3 12a9 9 0 0 1 15-6l3 2.5" />
                            <path d="M3 22v-6h6" />
                            <path d="M21 12a9 9 0 0 1-15 6l-3-2.5" />
                          </svg>
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {items.length === 0 ? (
          <p className="p-6 text-center text-sm text-slate-500">Không có bản ghi phù hợp.</p>
        ) : null}
      </div>

      {totalPages > 1 ? (
        <nav className="flex flex-wrap items-center justify-center gap-2">
          <PaginationLink
            disabled={page <= 1}
            href={buildAdminUsersHref(query, { page: page - 1 })}
            label="← Trước"
          />
          <span className="text-sm text-slate-600">
            Trang {page} / {totalPages}
          </span>
          <PaginationLink
            disabled={page >= totalPages}
            href={buildAdminUsersHref(query, { page: page + 1 })}
            label="Sau →"
          />
        </nav>
      ) : null}

      {selectedUser ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-auto rounded-xl bg-white shadow-xl">
            <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <p className="text-lg font-semibold text-slate-900">Chi tiết người dùng</p>
                <p className="text-sm text-slate-600">{selectedUser.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className="rounded-md px-2 py-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                Đóng
              </button>
            </div>

            <div className="space-y-5 px-5 py-4 text-sm">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs text-slate-500">Tên tài khoản</p>
                <p className="mt-1 font-medium text-slate-900">{selectedUser.fullname || '—'}</p>
              </div>

              <div
                className={`rounded-lg border p-3 ${
                  selectedUser.listingAutoApprove?.enabled
                    ? 'border-emerald-200 bg-emerald-50/60'
                    : 'border-slate-200'
                }`}
              >
                <p className="text-xs text-slate-500">Kiểm duyệt tin đăng</p>
                {selectedUser.listingAutoApprove?.enabled ? (
                  <div className="mt-1 space-y-0.5">
                    <p className="font-medium text-emerald-800">✓ Duyệt tin tự động (đã ký cam kết)</p>
                    {selectedUser.listingAutoApprove.grantedAt ? (
                      <p className="text-xs text-slate-600">
                        Cấp lúc {formatDt(selectedUser.listingAutoApprove.grantedAt)}
                      </p>
                    ) : null}
                    {selectedUser.listingAutoApprove.note ? (
                      <p className="text-xs whitespace-pre-line text-slate-700">
                        {selectedUser.listingAutoApprove.note}
                      </p>
                    ) : null}
                  </div>
                ) : (
                  <p className="mt-1 text-slate-700">Kiểm duyệt thường — tin chờ admin duyệt</p>
                )}
              </div>

              <div className="rounded-lg border border-slate-200 p-3">
                <p className="text-xs text-slate-500">Thành viên tổ chức</p>
                {selectedUser.accountType !== 'ORGANIZATION' ? (
                  <p className="mt-1 text-slate-500">Tài khoản cá nhân</p>
                ) : selectedUser?.organizationMembers?.length === 0 ? (
                  <p className="mt-1 text-slate-500">Chưa có thành viên</p>
                ) : (
                  <div className="mt-2 space-y-2">
                    {selectedUser?.organizationMembers?.map((member) => (
                      <div
                        key={member.memberAccountId}
                        className="rounded border border-slate-200 bg-slate-50 px-3 py-2"
                      >
                        <p className="font-medium text-slate-900">{member.fullname || 'Chưa có tên'}</p>
                        <p className="text-xs text-slate-600">{member.email}</p>
                        <p className="text-xs text-slate-500">{member.phone || '—'}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {FEATURE_API_KEYS && selectedUser.accountType === 'ORGANIZATION' ? (
                <div className="rounded-lg border border-slate-200 p-3">
                  <p className="text-xs text-slate-500">API key tổ chức</p>
                  {selectedUser.apiKeys?.hasKeys ? (
                    <div className="mt-2 space-y-1 text-xs text-slate-700">
                      <p>Query key: {selectedUser.apiKeys.queryKeyMasked || '—'}</p>
                      <p>Data key: {selectedUser.apiKeys.dataKeyMasked || '—'}</p>
                      <p>
                        Cập nhật lần cuối:{' '}
                        {selectedUser.apiKeys.updatedAt
                          ? formatDt(selectedUser.apiKeys.updatedAt)
                          : '—'}
                      </p>
                    </div>
                  ) : (
                    <p className="mt-1 text-slate-500">Chưa có API key</p>
                  )}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {roleUser ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white shadow-xl">
            <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <p className="text-lg font-semibold text-slate-900">Cập nhật quyền người dùng</p>
                <p className="text-sm text-slate-600">{roleUser.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setRoleUser(null)}
                className="rounded-md px-2 py-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                Đóng
              </button>
            </div>

            <form action={roleAction} className="space-y-4 px-5 py-4">
              <input type="hidden" name="accountId" value={String(roleUser.id)} />
              <label className="block space-y-1.5">
                <span className="text-sm font-medium text-slate-700">Quyền</span>
                <select
                  name="role"
                  defaultValue={roleUser.role}
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="ADMIN">ADMIN</option>
                  <option value="MANAGER">MANAGER</option>
                  <option value="CUSTOMER">CUSTOMER</option>
                </select>
              </label>

              {roleState.error ? <p className="text-sm text-red-600">{roleState.error}</p> : null}
              {roleState.message ? <p className="text-sm text-emerald-700">{roleState.message}</p> : null}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRoleUser(null)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-900"
                >
                  Cập nhật
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {apiKeyUser ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white shadow-xl">
            <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <p className="text-lg font-semibold text-slate-900">Thay đổi API key</p>
                <p className="text-sm text-slate-600">{apiKeyUser.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setApiKeyUser(null)}
                className="rounded-md px-2 py-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                Đóng
              </button>
            </div>

            <form action={apiKeyAction} className="space-y-4 px-5 py-4">
              <input type="hidden" name="accountId" value={String(apiKeyUser.id)} />
              <p className="text-sm text-slate-700">
                Hệ thống sẽ tự sinh mới 2 key (mỗi key 46 ký tự) cho tài khoản tổ chức này.
              </p>

              {apiKeyState.error ? <p className="text-sm text-red-600">{apiKeyState.error}</p> : null}
              {apiKeyState.message ? (
                <p className="text-sm text-emerald-700">{apiKeyState.message}</p>
              ) : null}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setApiKeyUser(null)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-900"
                >
                  Xác nhận thay đổi
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {banUser ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white shadow-xl">
            <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <p className="text-lg font-semibold text-slate-900">
                  {banUser.isActive ? 'Chặn người dùng' : 'Mở khóa người dùng'}
                </p>
                <p className="text-sm text-slate-600">{banUser.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setBanUser(null)}
                className="rounded-md px-2 py-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                Đóng
              </button>
            </div>

            <form action={banAction} className="space-y-4 px-5 py-4">
              <input type="hidden" name="accountId" value={String(banUser.id)} />
              {banUser.isActive ? (
                <>
                  <input type="hidden" name="unblock" value="0" />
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
                        Tài khoản INACTIVE, hủy phiên hiện tại
                      </span>
                    </span>
                  </label>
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
                        Tắt hiển thị công khai mọi tin của user
                      </span>
                    </span>
                  </label>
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
                        Chặn tạo tài khoản mới từ device_id đã gắn với user
                      </span>
                    </span>
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-sm font-medium text-slate-700">Lý do (tuỳ chọn)</span>
                    <textarea
                      name="reason"
                      rows={2}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      placeholder="Ghi chú nội bộ…"
                    />
                  </label>
                </>
              ) : (
                <>
                  <input type="hidden" name="unblock" value="1" />
                  <p className="text-sm text-slate-600">
                    Mở lại đăng nhập và gỡ chặn thiết bị gắn với tài khoản này. Tin đăng đã ẩn giữ
                    nguyên (bật lại từng tin nếu cần).
                  </p>
                </>
              )}

              {banState.error ? <p className="text-sm text-red-600">{banState.error}</p> : null}
              {banState.message ? (
                <p className="text-sm text-emerald-700">{banState.message}</p>
              ) : null}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setBanUser(null)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className={`rounded-lg px-4 py-2 text-sm font-semibold text-white ${
                    banUser.isActive
                      ? 'bg-rose-600 hover:bg-rose-700'
                      : 'bg-emerald-600 hover:bg-emerald-700'
                  }`}
                >
                  {banUser.isActive ? 'Xác nhận chặn' : 'Mở khóa'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function PaginationLink({
  href,
  label,
  disabled,
}: {
  href: string;
  label: string;
  disabled: boolean;
}) {
  if (disabled) {
    return (
      <span className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-400">
        {label}
      </span>
    );
  }
  return (
    <Link
      href={href}
      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
    >
      {label}
    </Link>
  );
}
