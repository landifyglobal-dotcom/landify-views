'use client';

import {
  runOsmGeojsonImportAction,
  type AdminNearbyImportState,
  type PlaceCategory,
} from '@/app/actions/admin-nearby-places.actions';
import { NotificationBanner, ToastNotification } from '@/components/ui/NotificationToast';
import { useFormState, useFormStatus } from 'react-dom';

const INITIAL: AdminNearbyImportState = {
  error: null,
  message: null,
  preview: null,
  result: null,
};

const inputClass =
  'h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-100';

function ActionButtons() {
  const { pending } = useFormStatus();
  return (
    <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-4">
      <button
        type="submit"
        name="intent"
        value="preview"
        disabled={pending}
        className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60"
      >
        {pending ? 'Đang xử lý…' : 'Xem trước'}
      </button>
      <button
        type="submit"
        name="intent"
        value="import"
        disabled={pending}
        className="rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
      >
        {pending ? 'Đang xử lý…' : 'Import vào hệ thống'}
      </button>
    </div>
  );
}

export function AdminNearbyPlacesImportPanel({ categories }: { categories: PlaceCategory[] }) {
  const [state, action] = useFormState(runOsmGeojsonImportAction, INITIAL);

  return (
    <div className="space-y-6">
      <form action={action} className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Import tiện ích từ GeoJSON (OSM)</h2>
          <p className="mt-1 text-sm text-slate-600">
            Upload file export từ Overpass / osmtogeojson.{' '}
            <code className="rounded bg-slate-100 px-1 text-xs">
              POST /admin/nearby-places/import/geojson
            </code>
          </p>
        </div>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-slate-600">File GeoJSON *</span>
          <input
            type="file"
            name="file"
            accept=".geojson,.json,application/geo+json,application/json"
            required
            className="block w-full text-sm text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-teal-50 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-teal-800 hover:file:bg-teal-100"
          />
          <span className="text-xs text-slate-500">Tối đa 50MB · định dạng Point / MultiPoint</span>
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-600">Gán cố định vào loại (tùy chọn)</span>
            <select name="categoryId" defaultValue="" className={inputClass}>
              <option value="">Tự map theo tag OSM</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  #{cat.id} · {cat.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-600">Loại mặc định khi không map được</span>
            <select name="defaultCategoryId" defaultValue="" className={inputClass}>
              <option value="">Không chọn</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  #{cat.id} · {cat.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap gap-5 text-sm text-slate-700">
          <label className="inline-flex items-center gap-2">
            <input
              type="checkbox"
              name="autoCreateCategories"
              defaultChecked
              className="rounded border-slate-300 text-teal-700"
            />
            Tự tạo loại từ tag OSM
          </label>
          <label className="inline-flex items-center gap-2">
            <input
              type="checkbox"
              name="skipWithoutName"
              defaultChecked
              className="rounded border-slate-300 text-teal-700"
            />
            Bỏ qua điểm không có tên
          </label>
        </div>

        <ActionButtons />

        <NotificationBanner message={state.error} tone="error" />
        <ToastNotification message={state.message} tone="success" title="Import tiện ích" />
      </form>

      {state.preview ? (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3">
              <p className="text-xs font-medium text-emerald-700">Có thể import</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-900">
                {state.preview.importableCount.toLocaleString('vi-VN')}
              </p>
            </div>
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3">
              <p className="text-xs font-medium text-amber-700">Bỏ qua</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-amber-900">
                {Number(state.preview.skipped ?? 0).toLocaleString('vi-VN')}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
              <p className="text-xs font-medium text-slate-600">Loại phát hiện</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">
                {(state.preview.categoriesDetected?.length ?? 0).toLocaleString('vi-VN')}
              </p>
            </div>
          </div>

          {(state.preview.categoriesDetected?.length ?? 0) > 0 ? (
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Categories từ OSM</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {state.preview.categoriesDetected.map((name) => (
                  <span
                    key={name}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700"
                  >
                    {name}
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          {(state.preview.samplePlaces?.length ?? 0) > 0 ? (
            <div className="overflow-x-auto">
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                Mẫu địa điểm (tối đa 10)
              </p>
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <tr>
                    <th className="px-3 py-2">Tên</th>
                    <th className="px-3 py-2">Loại</th>
                    <th className="px-3 py-2">Địa chỉ</th>
                    <th className="px-3 py-2">Tọa độ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {state.preview.samplePlaces.map((place, idx) => (
                    <tr key={`${place.name}-${idx}`}>
                      <td className="max-w-[180px] truncate px-3 py-2 font-medium text-slate-900">
                        {place.name}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-slate-700">{place.categoryName}</td>
                      <td className="max-w-[220px] truncate px-3 py-2 text-slate-600">
                        {place.address || '—'}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 font-mono text-[11px] text-slate-500">
                        {place.latitude}, {place.longitude}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          {(state.preview.errors?.length ?? 0) > 0 ? (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
              <p className="font-semibold">Cảnh báo / lỗi parse</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                {state.preview.errors.slice(0, 8).map((err, i) => (
                  <li key={`${err}-${i}`}>{err}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}

      {state.result ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-900">
          <p className="font-semibold">Kết quả import</p>
          <p className="mt-1">
            Đã ghi <strong>{state.result.imported}</strong> địa điểm · bỏ qua{' '}
            <strong>{state.result.skipped}</strong> · tạo mới{' '}
            <strong>{state.result.categoriesCreated}</strong> loại.
          </p>
        </div>
      ) : null}
    </div>
  );
}
