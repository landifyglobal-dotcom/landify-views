'use client';

import {
  createRoadNameAction,
  deleteRoadNameAction,
  updateRoadNameAction,
  type RoadNameFormState,
  type RoadNameItem,
  type RoadNamesListResponse,
} from '@/app/actions/admin-road-names.actions';
import { NotificationBanner, ToastNotification } from '@/components/ui/NotificationToast';
import {
  CAN_THO_PROVINCE_ID,
  CAN_THO_WARDS_NEW_SORTED,
} from '@/lib/can-tho-admin-units';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useFormState } from 'react-dom';

const INITIAL: RoadNameFormState = { error: null, message: null };

const ROAD_TYPES = [
  { value: 'duong', label: 'Đường' },
  { value: 'hem', label: 'Hẻm' },
  { value: 'ngo', label: 'Ngõ' },
  { value: 'other', label: 'Khác' },
] as const;

const inputClass =
  'h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-[#115E59]/50 focus:ring-2 focus:ring-[#115E59]/15';

function wardLabel(wardId: string) {
  const ward = CAN_THO_WARDS_NEW_SORTED.find((w) => w.id === wardId);
  return ward?.fullName || ward?.name || wardId || '—';
}

function typeLabel(type: string | null) {
  if (!type) return '—';
  const found = ROAD_TYPES.find((t) => t.value === type);
  return found?.label ?? type;
}

export function AdminRoadNamesPanel({
  roads,
  filters,
}: {
  roads: RoadNamesListResponse;
  filters: { q: string; wardId: string; status: string; page: number };
}) {
  const [createState, createAction] = useFormState(createRoadNameAction, INITIAL);
  const [updateState, updateAction] = useFormState(updateRoadNameAction, INITIAL);
  const [editingId, setEditingId] = useState<string | null>(null);

  useEffect(() => {
    if (updateState.message) setEditingId(null);
  }, [updateState.message]);

  const totalPages = Math.max(
    1,
    Number(roads.totalPages) || Math.ceil((roads.total || 0) / (roads.limit || 20)) || 1,
  );
  const currentPage = Math.min(Math.max(1, filters.page || roads.page || 1), totalPages);
  const from = roads.total === 0 ? 0 : (currentPage - 1) * (roads.limit || 20) + 1;
  const to = Math.min(currentPage * (roads.limit || 20), roads.total);

  const buildHref = (overrides: {
    page?: number;
    q?: string;
    wardId?: string;
    status?: string;
  }) => {
    const qs = new URLSearchParams();
    const page = overrides.page ?? 1;
    if (page > 1) qs.set('page', String(page));
    const q = (overrides.q ?? filters.q).trim();
    if (q) qs.set('q', q);
    const wardId = overrides.wardId !== undefined ? overrides.wardId : filters.wardId;
    if (wardId) qs.set('wardId', wardId);
    const status = overrides.status !== undefined ? overrides.status : filters.status;
    if (status && status !== 'active') qs.set('status', status);
    const s = qs.toString();
    return s ? `/admin/road-names?${s}` : '/admin/road-names';
  };

  const pageWindow = useMemo(() => {
    const start = Math.max(1, currentPage - 2);
    const end = Math.min(totalPages, start + 4);
    const adjustedStart = Math.max(1, end - 4);
    return Array.from({ length: end - adjustedStart + 1 }, (_, i) => adjustedStart + i);
  }, [currentPage, totalPages]);

  const hasFilters =
    Boolean(filters.q) || Boolean(filters.wardId) || (filters.status && filters.status !== 'active');

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Tên đường / hẻm</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Quản lý danh mục đường theo phường/xã — dùng khi nhập địa chỉ tiện ích lân cận.
          </p>
        </div>
      </header>

      <form
        action={createAction}
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_2px_12px_rgba(15,23,42,0.04)] sm:p-5"
      >
        <input type="hidden" name="provinceId" value={CAN_THO_PROVINCE_ID} />
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold tracking-wide text-slate-400 uppercase">
              Thêm mới
            </p>
            <h2 className="mt-0.5 text-lg font-semibold text-slate-900">Tạo tên đường</h2>
          </div>
          <button
            type="submit"
            className="inline-flex h-10 items-center justify-center rounded-xl bg-[#115E59] px-5 text-sm font-semibold text-white transition hover:brightness-110"
          >
            Thêm đường
          </button>
        </div>

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-12">
          <label className="block space-y-1.5 xl:col-span-3">
            <span className="text-xs font-semibold text-slate-600">Phường / xã *</span>
            <select name="wardId" required defaultValue="" className={inputClass}>
              <option value="" disabled>
                Chọn phường/xã…
              </option>
              {CAN_THO_WARDS_NEW_SORTED.map((ward) => (
                <option key={ward.id} value={ward.id}>
                  {ward.fullName || ward.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1.5 xl:col-span-3">
            <span className="text-xs font-semibold text-slate-600">Tên đường / hẻm *</span>
            <input
              name="name"
              required
              maxLength={255}
              placeholder="Đường 3/2"
              className={inputClass}
            />
          </label>
          <label className="block space-y-1.5 xl:col-span-2">
            <span className="text-xs font-semibold text-slate-600">Loại</span>
            <select name="type" defaultValue="duong" className={inputClass}>
              {ROAD_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1.5 xl:col-span-2">
            <span className="text-xs font-semibold text-slate-600">Alias</span>
            <input
              name="alias"
              maxLength={255}
              placeholder="Ba Tháng Hai"
              className={inputClass}
            />
          </label>
          <label className="block space-y-1.5 xl:col-span-2">
            <span className="text-xs font-semibold text-slate-600">Trạng thái</span>
            <select name="status" defaultValue="active" className={inputClass}>
              <option value="active">Đang dùng</option>
              <option value="inactive">Tạm ẩn</option>
            </select>
          </label>
          <label className="block space-y-1.5 xl:col-span-12">
            <span className="text-xs font-semibold text-slate-600">Ghi chú</span>
            <input
              name="notes"
              maxLength={500}
              placeholder="Nguồn OSM, ghi chú nội bộ…"
              className={inputClass}
            />
          </label>
        </div>

        <NotificationBanner message={createState.error} tone="error" />
        <ToastNotification message={createState.message} tone="success" title="Tên đường" />
      </form>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_2px_12px_rgba(15,23,42,0.04)]">
        <div className="space-y-3 border-b border-slate-100 px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-slate-900">
              {roads.total} bản ghi
              {roads.total > 0 ? (
                <span className="font-normal text-slate-500">
                  {' '}
                  · {from}–{to} · trang {currentPage}/{totalPages}
                </span>
              ) : null}
            </p>
          </div>

          <form
            method="get"
            action="/admin/road-names"
            className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(10rem,14rem)_minmax(8rem,10rem)_auto_auto]"
          >
            <label className="block">
              <span className="sr-only">Từ khóa</span>
              <input
                name="q"
                defaultValue={filters.q}
                placeholder="Tìm tên hoặc alias…"
                className={inputClass}
              />
            </label>
            <label className="block">
              <span className="sr-only">Phường / xã</span>
              <select name="wardId" defaultValue={filters.wardId} className={inputClass}>
                <option value="">Tất cả phường/xã</option>
                {CAN_THO_WARDS_NEW_SORTED.map((ward) => (
                  <option key={ward.id} value={ward.id}>
                    {ward.fullName || ward.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="sr-only">Trạng thái</span>
              <select name="status" defaultValue={filters.status || 'active'} className={inputClass}>
                <option value="active">Đang dùng</option>
                <option value="inactive">Tạm ẩn</option>
                <option value="all">Tất cả</option>
              </select>
            </label>
            <button
              type="submit"
              className="inline-flex h-10 items-center justify-center rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Tra cứu
            </button>
            {hasFilters ? (
              <Link
                href="/admin/road-names"
                className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                Xóa lọc
              </Link>
            ) : (
              <span className="hidden sm:block" aria-hidden />
            )}
          </form>
        </div>

        <NotificationBanner message={updateState.error} tone="error" />
        <ToastNotification message={updateState.message} tone="success" title="Cập nhật đường" />

        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/80 text-left text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
                <th className="px-3 py-2.5">ID</th>
                <th className="px-3 py-2.5">Tên</th>
                <th className="px-3 py-2.5">Loại</th>
                <th className="px-3 py-2.5">Phường / xã</th>
                <th className="px-3 py-2.5">Alias</th>
                <th className="px-3 py-2.5">TT</th>
                <th className="px-3 py-2.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {roads.items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    {hasFilters ? 'Không có bản ghi khớp bộ lọc.' : 'Chưa có tên đường nào.'}
                  </td>
                </tr>
              ) : (
                roads.items.map((road: RoadNameItem) => {
                  const editing = editingId === road.id;
                  return (
                    <tr key={road.id} className="align-top hover:bg-slate-50/80">
                      {editing ? (
                        <td colSpan={7} className="px-3 py-3">
                          <form
                            action={updateAction}
                            className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50/80 p-3 md:grid-cols-2 xl:grid-cols-12"
                          >
                            <input type="hidden" name="id" value={road.id} />
                            <label className="block space-y-1 xl:col-span-3">
                              <span className="text-[11px] font-semibold text-slate-500">
                                Phường / xã
                              </span>
                              <select
                                name="wardId"
                                required
                                defaultValue={road.wardId}
                                className={inputClass}
                              >
                                {CAN_THO_WARDS_NEW_SORTED.map((ward) => (
                                  <option key={ward.id} value={ward.id}>
                                    {ward.fullName || ward.name}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label className="block space-y-1 xl:col-span-3">
                              <span className="text-[11px] font-semibold text-slate-500">Tên</span>
                              <input
                                name="name"
                                required
                                maxLength={255}
                                defaultValue={road.name}
                                className={inputClass}
                              />
                            </label>
                            <label className="block space-y-1 xl:col-span-2">
                              <span className="text-[11px] font-semibold text-slate-500">Loại</span>
                              <select
                                name="type"
                                defaultValue={road.type || 'duong'}
                                className={inputClass}
                              >
                                {ROAD_TYPES.map((t) => (
                                  <option key={t.value} value={t.value}>
                                    {t.label}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label className="block space-y-1 xl:col-span-2">
                              <span className="text-[11px] font-semibold text-slate-500">Alias</span>
                              <input
                                name="alias"
                                maxLength={255}
                                defaultValue={road.alias || ''}
                                className={inputClass}
                              />
                            </label>
                            <label className="block space-y-1 xl:col-span-2">
                              <span className="text-[11px] font-semibold text-slate-500">
                                Trạng thái
                              </span>
                              <select
                                name="status"
                                defaultValue={road.status || 'active'}
                                className={inputClass}
                              >
                                <option value="active">Đang dùng</option>
                                <option value="inactive">Tạm ẩn</option>
                              </select>
                            </label>
                            <label className="block space-y-1 xl:col-span-9">
                              <span className="text-[11px] font-semibold text-slate-500">
                                Ghi chú
                              </span>
                              <input
                                name="notes"
                                maxLength={500}
                                defaultValue={road.notes || ''}
                                className={inputClass}
                              />
                            </label>
                            <div className="flex items-end gap-2 xl:col-span-3">
                              <button
                                type="submit"
                                className="inline-flex h-10 flex-1 items-center justify-center rounded-xl bg-[#115E59] px-3 text-sm font-semibold text-white hover:brightness-110"
                              >
                                Lưu
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-600 hover:bg-white"
                              >
                                Hủy
                              </button>
                            </div>
                            {road.osmId ? (
                              <p className="text-[11px] text-slate-400 xl:col-span-12">
                                OSM: {road.osmId}
                              </p>
                            ) : null}
                          </form>
                        </td>
                      ) : (
                        <>
                          <td className="whitespace-nowrap px-3 py-3 font-mono text-xs text-slate-400">
                            #{road.id}
                          </td>
                          <td className="max-w-[200px] px-3 py-3">
                            <p className="truncate font-medium text-slate-900">
                              {road.name || '(chưa đặt tên)'}
                            </p>
                            {road.notes ? (
                              <p className="mt-0.5 truncate text-[11px] text-slate-400">
                                {road.notes}
                              </p>
                            ) : null}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 text-slate-700">
                            {typeLabel(road.type)}
                          </td>
                          <td className="max-w-[160px] truncate px-3 py-3 text-slate-600">
                            {wardLabel(road.wardId)}
                          </td>
                          <td className="max-w-[140px] truncate px-3 py-3 text-slate-500">
                            {road.alias || '—'}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3">
                            <span
                              className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                road.status === 'active'
                                  ? 'bg-emerald-50 text-emerald-800'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {road.status === 'active' ? 'Đang dùng' : road.status || '—'}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditingId(road.id)}
                                className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                              >
                                Sửa
                              </button>
                              <form action={deleteRoadNameAction}>
                                <input type="hidden" name="id" value={road.id} />
                                <button
                                  type="submit"
                                  className="inline-flex h-8 items-center rounded-lg border border-rose-200 bg-white px-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                                  onClick={(e) => {
                                    if (
                                      !window.confirm(
                                        `Xóa “${road.name || road.id}” khỏi danh mục?`,
                                      )
                                    ) {
                                      e.preventDefault();
                                    }
                                  }}
                                >
                                  Xóa
                                </button>
                              </form>
                            </div>
                          </td>
                        </>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-3">
            <p className="text-xs text-slate-500">
              Hiển thị {from}–{to} / {roads.total}
            </p>
            <div className="flex flex-wrap items-center gap-1">
              <Link
                href={buildHref({ page: Math.max(1, currentPage - 1) })}
                aria-disabled={currentPage <= 1}
                className={`inline-flex h-8 items-center rounded-lg border px-2.5 text-xs font-semibold ${
                  currentPage <= 1
                    ? 'pointer-events-none border-slate-100 text-slate-300'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                Trước
              </Link>
              {pageWindow.map((pageNum) => (
                <Link
                  key={pageNum}
                  href={buildHref({ page: pageNum })}
                  className={`inline-flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-xs font-semibold ${
                    pageNum === currentPage
                      ? 'bg-[#115E59] text-white'
                      : 'border border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {pageNum}
                </Link>
              ))}
              <Link
                href={buildHref({ page: Math.min(totalPages, currentPage + 1) })}
                aria-disabled={currentPage >= totalPages}
                className={`inline-flex h-8 items-center rounded-lg border px-2.5 text-xs font-semibold ${
                  currentPage >= totalPages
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
    </div>
  );
}
