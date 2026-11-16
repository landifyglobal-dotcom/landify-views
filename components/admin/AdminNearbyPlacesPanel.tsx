'use client';

import {
  createNearbyPlaceAction,
  createPlaceCategoryAction,
  deleteNearbyPlaceAction,
  deletePlaceCategoryAction,
  updatePlaceCategoryAction,
  type NearbyPlace,
  type NearbyPlacesListResponse,
  type PlaceCategory,
} from '@/app/actions/admin-nearby-places.actions';
import {
  getDistinctRoadNamesByWardAction,
} from '@/app/actions/admin-road-names.actions';
import { AdminNearbyPlacesImportPanel } from '@/components/admin/AdminNearbyPlacesImportPanel';
import { NotificationBanner, ToastNotification } from '@/components/ui/NotificationToast';
import { CAN_THO_WARDS_NEW, CAN_THO_WARDS_NEW_SORTED } from '@/lib/can-tho-admin-units';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useFormState } from 'react-dom';

const INITIAL = { error: null as string | null, message: null as string | null };

const ICON_SUGGESTIONS = [
  'restaurant',
  'cafe',
  'school',
  'university',
  'hospital',
  'market',
  'supermarket',
  'bus',
  'park',
  'atm',
] as const;

const inputClass =
  'h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-[#115E59]/50 focus:ring-2 focus:ring-[#115E59]/15';

function CategoriesPanel({ categories }: { categories: PlaceCategory[] }) {
  const [createState, createAction] = useFormState(createPlaceCategoryAction, INITIAL);
  const [updateState, updateAction] = useFormState(updatePlaceCategoryAction, INITIAL);
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter(
      (cat) =>
        cat.name.toLowerCase().includes(q) ||
        String(cat.icon ?? '')
          .toLowerCase()
          .includes(q) ||
        String(cat.id).includes(q),
    );
  }, [categories, query]);

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
      <form
        action={createAction}
        className="h-fit space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_2px_12px_rgba(15,23,42,0.04)]"
      >
        <div>
          <p className="text-[11px] font-semibold tracking-wide text-slate-400 uppercase">Thêm mới</p>
          <h2 className="mt-1 text-lg font-semibold text-slate-900">Tạo loại địa điểm</h2>
          <p className="mt-1 text-xs text-slate-500">Dùng để phân nhóm tiện ích trên bản đồ.</p>
        </div>
        <label className="block space-y-1.5">
          <span className="text-xs font-semibold text-slate-600">Tên loại *</span>
          <input name="name" required maxLength={100} placeholder="Quán ăn" className={inputClass} />
        </label>
        <label className="block space-y-1.5">
          <span className="text-xs font-semibold text-slate-600">Icon (tuỳ chọn)</span>
          <input
            name="icon"
            maxLength={100}
            placeholder="restaurant"
            list="place-icon-suggestions"
            className={inputClass}
          />
          <datalist id="place-icon-suggestions">
            {ICON_SUGGESTIONS.map((icon) => (
              <option key={icon} value={icon} />
            ))}
          </datalist>
        </label>
        <button
          type="submit"
          className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-[#115E59] text-sm font-semibold text-white transition hover:brightness-110"
        >
          Tạo loại
        </button>
        <NotificationBanner message={createState.error} tone="error" />
        <ToastNotification message={createState.message} tone="success" title="Loại địa điểm" />
      </form>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_2px_12px_rgba(15,23,42,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">
              {filtered.length}
              {filtered.length !== categories.length ? ` / ${categories.length}` : ''} loại địa điểm
            </p>
            <p className="text-xs text-slate-500">Sửa tên / icon rồi nhấn Lưu</p>
          </div>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm loại…"
            className="h-9 w-full max-w-[14rem] rounded-full border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-[#115E59]/40 focus:bg-white"
          />
        </div>
        <NotificationBanner message={updateState.error} tone="error" />
        <ToastNotification message={updateState.message} tone="success" title="Cập nhật loại" />

        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/80 text-left text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
                <th className="w-16 px-4 py-2.5">ID</th>
                <th className="px-4 py-2.5">
                  <span className="grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_auto] gap-2">
                    <span>Tên</span>
                    <span>Icon</span>
                    <span className="text-right">Thao tác</span>
                  </span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={2} className="px-4 py-10 text-center text-slate-500">
                    {categories.length === 0
                      ? 'Chưa có loại nào. Tạo loại trước khi thêm địa điểm.'
                      : 'Không khớp từ khóa tìm kiếm.'}
                  </td>
                </tr>
              ) : (
                filtered.map((cat) => (
                  <tr key={cat.id} className="align-middle hover:bg-slate-50/80">
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-slate-400">
                      #{cat.id}
                    </td>
                    <td className="px-4 py-2.5">
                      <form
                        action={updateAction}
                        className="grid items-center gap-2 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_auto]"
                      >
                        <input type="hidden" name="id" value={cat.id} />
                        <input
                          name="name"
                          defaultValue={cat.name}
                          required
                          aria-label={`Tên loại #${cat.id}`}
                          className={inputClass}
                        />
                        <input
                          name="icon"
                          defaultValue={cat.icon ?? ''}
                          placeholder="icon"
                          aria-label={`Icon loại #${cat.id}`}
                          className={inputClass}
                        />
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="submit"
                            className="inline-flex h-9 items-center rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800"
                          >
                            Lưu
                          </button>
                          <button
                            type="submit"
                            formAction={deletePlaceCategoryAction}
                            formNoValidate
                            className="inline-flex h-9 items-center rounded-lg border border-rose-200 bg-white px-3 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                            onClick={(e) => {
                              if (!window.confirm(`Xóa loại “${cat.name}”?`)) {
                                e.preventDefault();
                              }
                            }}
                          >
                            Xóa
                          </button>
                        </div>
                      </form>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function PlacesPanel({
  categories,
  places,
  filters,
}: {
  categories: PlaceCategory[];
  places: NearbyPlacesListResponse;
  filters: { q: string; categoryId: number | null; page: number };
}) {
  const [createState, createAction] = useFormState(createNearbyPlaceAction, INITIAL);
  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const [wardId, setWardId] = useState('');
  const [roadName, setRoadName] = useState('');
  const [houseNumber, setHouseNumber] = useState('');
  const [roads, setRoads] = useState<string[]>([]);
  const [roadsLoading, setRoadsLoading] = useState(false);
  const [address, setAddress] = useState('');

  const totalPages = Math.max(
    1,
    Number(places.totalPages) || Math.ceil((places.total || 0) / (places.limit || 20)) || 1,
  );
  const currentPage = Math.min(Math.max(1, filters.page || places.page || 1), totalPages);
  const from = places.total === 0 ? 0 : (currentPage - 1) * (places.limit || 20) + 1;
  const to = Math.min(currentPage * (places.limit || 20), places.total);

  const buildPlacesHref = (overrides: {
    page?: number;
    q?: string;
    categoryId?: number | null;
  }) => {
    const qs = new URLSearchParams();
    qs.set('tab', 'places');
    const page = overrides.page ?? 1;
    if (page > 1) qs.set('page', String(page));
    const q = (overrides.q ?? filters.q).trim();
    if (q) qs.set('q', q);
    const categoryId =
      overrides.categoryId !== undefined ? overrides.categoryId : filters.categoryId;
    if (categoryId) qs.set('categoryId', String(categoryId));
    return `/admin/nearby-places?${qs.toString()}`;
  };

  const selectedWard = useMemo(
    () => CAN_THO_WARDS_NEW.find((w) => w.id === wardId) ?? null,
    [wardId],
  );

  useEffect(() => {
    if (!wardId) {
      setRoads([]);
      setRoadName('');
      return;
    }
    let cancelled = false;
    setRoadsLoading(true);
    void getDistinctRoadNamesByWardAction(wardId).then((names) => {
      if (cancelled) return;
      setRoads(names);
      setRoadsLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [wardId]);

  useEffect(() => {
    const parts = [
      houseNumber.trim() ? `Số ${houseNumber.trim()}` : null,
      roadName.trim() || null,
      selectedWard?.fullName || selectedWard?.name || null,
      'Cần Thơ',
    ].filter(Boolean);
    if (parts.length > 1) setAddress(parts.join(', '));
  }, [houseNumber, roadName, selectedWard]);

  const pageWindow = useMemo(() => {
    const start = Math.max(1, currentPage - 2);
    const end = Math.min(totalPages, start + 4);
    const adjustedStart = Math.max(1, end - 4);
    return Array.from({ length: end - adjustedStart + 1 }, (_, i) => adjustedStart + i);
  }, [currentPage, totalPages]);

  return (
    <div className="space-y-5">
      <form
        action={createAction}
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_2px_12px_rgba(15,23,42,0.04)] sm:p-5"
      >
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold tracking-wide text-slate-400 uppercase">
              Thêm mới
            </p>
            <h2 className="mt-0.5 text-lg font-semibold text-slate-900">Tạo địa điểm</h2>
          </div>
          <button
            type="submit"
            disabled={categories.length === 0}
            className="inline-flex h-10 items-center justify-center rounded-xl bg-[#115E59] px-5 text-sm font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Tạo địa điểm
          </button>
        </div>

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-12">
          <label className="block space-y-1.5 xl:col-span-4">
            <span className="text-xs font-semibold text-slate-600">Tên địa điểm *</span>
            <input
              name="name"
              required
              maxLength={255}
              placeholder="Cà phê ABC"
              className={inputClass}
            />
          </label>
          <label className="block space-y-1.5 xl:col-span-3">
            <span className="text-xs font-semibold text-slate-600">Loại *</span>
            <select name="categoryId" required defaultValue="" className={inputClass}>
              <option value="" disabled>
                Chọn loại…
              </option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                  {cat.icon ? ` (${cat.icon})` : ''}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1.5 xl:col-span-2">
            <span className="text-xs font-semibold text-slate-600">Vĩ độ *</span>
            <input
              name="latitude"
              type="number"
              step="0.0000001"
              required
              defaultValue={10.0452}
              className={inputClass}
            />
          </label>
          <label className="block space-y-1.5 xl:col-span-3">
            <span className="text-xs font-semibold text-slate-600">Kinh độ *</span>
            <input
              name="longitude"
              type="number"
              step="0.0000001"
              required
              defaultValue={105.7469}
              className={inputClass}
            />
          </label>

          <label className="block space-y-1.5 xl:col-span-3">
            <span className="text-xs font-semibold text-slate-600">Phường / xã</span>
            <select
              value={wardId}
              onChange={(e) => {
                setWardId(e.target.value);
                setRoadName('');
              }}
              className={inputClass}
            >
              <option value="">Chọn phường/xã…</option>
              {CAN_THO_WARDS_NEW_SORTED.map((ward) => (
                <option key={ward.id} value={ward.id}>
                  {ward.fullName || ward.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1.5 xl:col-span-4">
            <span className="text-xs font-semibold text-slate-600">Đường / hẻm</span>
            <select
              value={roadName}
              onChange={(e) => setRoadName(e.target.value)}
              disabled={!wardId || roadsLoading}
              className={inputClass}
            >
              <option value="">
                {!wardId
                  ? 'Chọn phường/xã trước'
                  : roadsLoading
                    ? 'Đang tải…'
                    : roads.length
                      ? 'Chọn đường…'
                      : 'Chưa có đường trong khu vực'}
              </option>
              {roads.map((road) => (
                <option key={road} value={road}>
                  {road}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1.5 xl:col-span-2">
            <span className="text-xs font-semibold text-slate-600">Số nhà</span>
            <input
              value={houseNumber}
              onChange={(e) => setHouseNumber(e.target.value)}
              maxLength={40}
              placeholder="123"
              className={inputClass}
            />
          </label>
          <label className="block space-y-1.5 xl:col-span-3">
            <span className="text-xs font-semibold text-slate-600">Địa chỉ (gộp)</span>
            <input
              name="address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              maxLength={500}
              placeholder="123 Nguyễn Văn Cừ, Cần Thơ"
              className={inputClass}
            />
          </label>
        </div>

        {categories.length === 0 ? (
          <p className="mt-3 text-xs text-amber-700">Cần tạo ít nhất một loại trước.</p>
        ) : (
          <p className="mt-3 text-[11px] text-slate-400">
            Chọn phường/xã + đường để tự điền địa chỉ (có thể chỉnh lại).
          </p>
        )}
        <NotificationBanner message={createState.error} tone="error" />
        <ToastNotification message={createState.message} tone="success" title="Địa điểm" />
      </form>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_2px_12px_rgba(15,23,42,0.04)]">
        <div className="space-y-3 border-b border-slate-100 px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-slate-900">
              {places.total} địa điểm
              {places.total > 0 ? (
                <span className="font-normal text-slate-500">
                  {' '}
                  · {from}–{to} · trang {currentPage}/{totalPages}
                </span>
              ) : null}
            </p>
          </div>

          <form
            method="get"
            action="/admin/nearby-places"
            className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(10rem,14rem)_auto_auto]"
          >
            <input type="hidden" name="tab" value="places" />
            <label className="block">
              <span className="sr-only">Từ khóa</span>
              <input
                name="q"
                defaultValue={filters.q}
                placeholder="Tìm tên hoặc địa chỉ…"
                className={inputClass}
              />
            </label>
            <label className="block">
              <span className="sr-only">Loại</span>
              <select
                name="categoryId"
                defaultValue={filters.categoryId ? String(filters.categoryId) : ''}
                className={inputClass}
              >
                <option value="">Tất cả loại</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="submit"
              className="inline-flex h-10 items-center justify-center rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Tra cứu
            </button>
            {filters.q || filters.categoryId ? (
              <Link
                href="/admin/nearby-places?tab=places"
                className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                Xóa lọc
              </Link>
            ) : (
              <span className="hidden sm:block" aria-hidden />
            )}
          </form>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/80 text-left text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
                <th className="px-3 py-2.5">ID</th>
                <th className="px-3 py-2.5">Tên</th>
                <th className="px-3 py-2.5">Loại</th>
                <th className="px-3 py-2.5">Địa chỉ</th>
                <th className="px-3 py-2.5">Tọa độ</th>
                <th className="px-3 py-2.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {places.items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    {filters.q || filters.categoryId
                      ? 'Không có địa điểm khớp bộ lọc.'
                      : 'Chưa có địa điểm nào.'}
                  </td>
                </tr>
              ) : (
                places.items.map((place: NearbyPlace) => {
                  const cat =
                    place.category ??
                    (place.categoryId != null ? categoryMap.get(place.categoryId) : null);
                  return (
                    <tr key={String(place.id)} className="hover:bg-slate-50/80">
                      <td className="whitespace-nowrap px-3 py-3 font-mono text-xs text-slate-400">
                        #{place.id}
                      </td>
                      <td className="max-w-[180px] truncate px-3 py-3 font-medium text-slate-900">
                        {place.name}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-slate-700">
                        <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                          {cat?.name ?? `#${place.categoryId}`}
                        </span>
                      </td>
                      <td className="max-w-[220px] truncate px-3 py-3 text-slate-600">
                        {place.address || '—'}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 font-mono text-[11px] text-slate-500">
                        {place.latitude ?? '—'}, {place.longitude ?? '—'}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right">
                        <form action={deleteNearbyPlaceAction}>
                          <input type="hidden" name="id" value={String(place.id)} />
                          <button
                            type="submit"
                            className="inline-flex h-8 items-center rounded-lg border border-rose-200 bg-white px-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                            onClick={(e) => {
                              if (!window.confirm(`Xóa địa điểm “${place.name}”?`)) {
                                e.preventDefault();
                              }
                            }}
                          >
                            Xóa
                          </button>
                        </form>
                      </td>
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
              Hiển thị {from}–{to} / {places.total}
            </p>
            <div className="flex flex-wrap items-center gap-1">
              <Link
                href={buildPlacesHref({ page: Math.max(1, currentPage - 1) })}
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
                  href={buildPlacesHref({ page: pageNum })}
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
                href={buildPlacesHref({ page: Math.min(totalPages, currentPage + 1) })}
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

export function AdminNearbyPlacesPanel({
  tab,
  categories,
  places,
  filters = { q: '', categoryId: null, page: 1 },
}: {
  tab: 'categories' | 'places' | 'import';
  categories: PlaceCategory[];
  places: NearbyPlacesListResponse;
  filters?: { q: string; categoryId: number | null; page: number };
}) {
  return (
    <section className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Địa điểm lân cận</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Quản lý loại tiện ích, điểm trên bản đồ và import GeoJSON OSM.
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600">
          <strong className="text-slate-900">{categories.length}</strong> loại ·{' '}
          <strong className="text-slate-900">{places.total}</strong> điểm
        </div>
      </header>

      <nav className="inline-flex flex-wrap items-center gap-1 rounded-full border border-slate-200 bg-white p-1 shadow-sm">
        {(
          [
            { key: 'categories', href: '/admin/nearby-places?tab=categories', label: 'Loại địa điểm' },
            { key: 'places', href: '/admin/nearby-places?tab=places', label: 'Địa điểm' },
            { key: 'import', href: '/admin/nearby-places?tab=import', label: 'Import GeoJSON' },
          ] as const
        ).map((item) => (
          <Link
            key={item.key}
            href={item.href}
            className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
              tab === item.key
                ? 'bg-[#115E59] text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {item.label}
          </Link>
        ))}
      </nav>

      {tab === 'categories' ? (
        <CategoriesPanel categories={categories} />
      ) : tab === 'import' ? (
        <AdminNearbyPlacesImportPanel categories={categories} />
      ) : (
        <PlacesPanel categories={categories} places={places} filters={filters} />
      )}
    </section>
  );
}
