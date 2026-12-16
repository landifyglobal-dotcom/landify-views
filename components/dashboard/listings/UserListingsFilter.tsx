'use client';

import {
  USER_LISTINGS_FILTER_ID,
  useUserListingsFilterPanel,
} from '@/components/dashboard/listings/UserListingsFilterContext';
import { MY_LISTING_PAGE_LIMITS } from '@/lib/my-listings-query';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';

export const VIEW_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'all', label: 'Tất cả trạng thái' },
  { value: 'active', label: 'Đang hiển thị' },
  { value: 'pending', label: 'Chờ duyệt' },
  { value: 'expired', label: 'Hết hạn' },
  { value: 'rejected', label: 'Bị từ chối' },
  { value: 'draft', label: 'Bản nháp' },
];

export const SORT_OPTIONS: Array<{ value: string; label: string }> = [
  { value: '', label: 'Mặc định (chờ duyệt → còn hạn)' },
  { value: 'newest', label: 'Đăng mới nhất' },
  { value: 'oldest', label: 'Đăng cũ nhất' },
  { value: 'expires_asc', label: 'Sắp hết hạn' },
  { value: 'price_asc', label: 'Giá thấp → cao' },
  { value: 'price_desc', label: 'Giá cao → thấp' },
];

export type UserListingsFilterValues = {
  q: string;
  view: string;
  roomTypeId: string;
  sort: string;
  limit: number;
};

const field =
  'h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-800 outline-none focus:border-teal-600';

/** Bộ lọc danh sách tin: đưa vào URL (?q=&view=&roomType=&sort=&limit=) để trang tải lại ở server; luôn về trang 1 */
export function UserListingsFilter({
  values,
  roomTypes,
  total,
  basePath = '/dashboard/tin-dang',
}: {
  values: UserListingsFilterValues;
  roomTypes: Array<{ id: number; name: string }>;
  total: number;
  basePath?: string;
}) {
  const router = useRouter();
  const [v, setV] = useState(values);
  const { open } = useUserListingsFilterPanel();

  const dirty = v.q.trim() !== '' || v.view !== 'all' || v.roomTypeId !== '' || v.sort !== '' || v.limit !== 10;

  const go = (next: UserListingsFilterValues) => {
    const p = new URLSearchParams();
    if (next.q.trim()) p.set('q', next.q.trim());
    if (next.view !== 'all') p.set('view', next.view);
    if (next.roomTypeId) p.set('roomType', next.roomTypeId);
    if (next.sort) p.set('sort', next.sort);
    if (next.limit !== 10) p.set('limit', String(next.limit));
    const qs = p.toString();
    router.push(qs ? `${basePath}?${qs}` : basePath);
  };

  // Ô chọn áp dụng ngay khi đổi; ô tìm kiếm áp dụng khi bấm Tìm / Enter
  const change = (patch: Partial<UserListingsFilterValues>) => {
    const next = { ...v, ...patch };
    setV(next);
    go(next);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    go(v);
  };

  const reset = () => {
    const cleared = { q: '', view: 'all', roomTypeId: '', sort: '', limit: 10 };
    setV(cleared);
    go(cleared);
  };

  return (
    <form
      id={USER_LISTINGS_FILTER_ID}
      onSubmit={submit}
      hidden={!open}
      className="space-y-2 rounded-xl border border-slate-200 bg-white p-3 shadow-sm"
    >
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,1fr))]">
        <label className="sm:col-span-2 lg:col-span-1">
          <span className="sr-only">Tìm theo tiêu đề hoặc mã tin</span>
          <input
            type="search"
            value={v.q}
            onChange={(e) => setV({ ...v, q: e.target.value })}
            placeholder="Tìm theo tiêu đề hoặc mã tin…"
            className={field}
          />
        </label>
        <label>
          <span className="sr-only">Trạng thái</span>
          <select value={v.view} onChange={(e) => change({ view: e.target.value })} className={field}>
            {VIEW_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">Loại phòng</span>
          <select value={v.roomTypeId} onChange={(e) => change({ roomTypeId: e.target.value })} className={field}>
            <option value="">Tất cả loại phòng</option>
            {roomTypes.map((r) => (
              <option key={r.id} value={String(r.id)}>
                {r.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">Sắp xếp</span>
          <select value={v.sort} onChange={(e) => change({ sort: e.target.value })} className={field}>
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500">
          <b className="font-semibold text-slate-800">{total}</b> tin{dirty ? ' phù hợp bộ lọc' : ''}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 text-xs text-slate-600">
            Hiển thị
            <select
              value={v.limit}
              onChange={(e) => change({ limit: Number(e.target.value) })}
              className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-xs"
            >
              {MY_LISTING_PAGE_LIMITS.map((n) => (
                <option key={n} value={n}>
                  {n} tin/trang
                </option>
              ))}
            </select>
          </label>
          {dirty ? (
            <button
              type="button"
              onClick={reset}
              className="h-8 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Xóa bộ lọc
            </button>
          ) : null}
          <button
            type="submit"
            className="h-8 rounded-lg bg-teal-700 px-3 text-xs font-semibold text-white hover:bg-teal-800"
          >
            Tìm
          </button>
        </div>
      </div>
    </form>
  );
}
