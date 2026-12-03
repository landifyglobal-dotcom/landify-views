'use client';

import {
  deleteServicePackageAction,
  saveServicePackageAction,
  setServicePackageActiveAction,
} from '@/app/actions/admin-billing.actions';
import { NotificationBanner, ToastNotification } from '@/components/ui/NotificationToast';
import {
  formatDuration,
  formatLand,
  LANDLORD_PACKAGE_DAYS,
  PACKAGE_GROUP_HINTS,
  PACKAGE_GROUP_LABELS,
  PACKAGE_GROUPS,
  toPackageInput,
  type PackageGroup,
  type ServicePackage,
  type ServicePackageInput,
} from '@/lib/billing';
import { cn } from '@/lib/cn';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState, useTransition } from 'react';

const inputClass =
  'h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-100 disabled:bg-slate-50';

/** Gói chủ nhà theo yêu cầu: 3 – 5 – 10 tin, phí duy trì hằng tháng */
const LANDLORD_PRESETS = [3, 5, 10];

function emptyInput(group: PackageGroup): ServicePackageInput {
  return group === 'CHU_NHA'
    ? { name: '', targetRole: 'CHU_NHA', maxListings: 3, durationDays: LANDLORD_PACKAGE_DAYS, priceLand: 0, isActive: true }
    : { name: '', targetRole: 'MOI_GIOI', maxListings: 20, durationDays: 30, priceLand: 0, isActive: true };
}

export function AdminServicePackagesPanel({
  items,
  forbidden,
  loadError,
  freeLandlord,
  freeBroker,
  landVndRate,
}: {
  items: ServicePackage[];
  forbidden: boolean;
  loadError: string | null;
  freeLandlord: number;
  freeBroker: number;
  landVndRate: number;
}) {
  const router = useRouter();
  const [group, setGroup] = useState<PackageGroup>('CHU_NHA');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draft, setDraft] = useState<ServicePackageInput>(() => emptyInput('CHU_NHA'));
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const disabled = forbidden || pending;

  const rows = useMemo(() => items.filter((p) => p.targetRole === group), [items, group]);
  const counts = useMemo(
    () => ({
      CHU_NHA: items.filter((p) => p.targetRole === 'CHU_NHA').length,
      MOI_GIOI: items.filter((p) => p.targetRole === 'MOI_GIOI').length,
    }),
    [items],
  );
  const isLandlord = draft.targetRole === 'CHU_NHA';
  const free = group === 'CHU_NHA' ? freeLandlord : freeBroker;

  const set = <K extends keyof ServicePackageInput>(key: K, value: ServicePackageInput[K]) =>
    setDraft((prev) => ({ ...prev, [key]: value }));

  const switchGroup = (next: PackageGroup) => {
    setGroup(next);
    setEditingId(null);
    setDraft(emptyInput(next));
    setError(null);
  };

  const edit = (p: ServicePackage) => {
    setEditingId(p.id);
    setDraft(toPackageInput(p));
    setError(null);
  };

  const applyLandlordPreset = (n: number) => {
    setEditingId(null);
    setDraft({
      ...emptyInput('CHU_NHA'),
      name: `Chủ nhà ${n} tin`,
      maxListings: n,
    });
    setError(null);
  };

  const run = (fn: () => Promise<{ error: string | null; message: string | null }>, after?: () => void) => {
    setError(null);
    startTransition(async () => {
      const result = await fn();
      if (result.error) {
        setError(result.error);
        return;
      }
      setToast(result.message);
      after?.();
      router.refresh();
    });
  };

  const save = () =>
    run(
      () => saveServicePackageAction(editingId, draft),
      () => {
        setEditingId(null);
        setDraft(emptyInput(group));
      },
    );

  const pricePerListing =
    draft.maxListings > 0 && draft.priceLand > 0
      ? Math.round(draft.priceLand / draft.maxListings)
      : null;

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Gói cước dịch vụ</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Phân loại theo vai trò người đăng · người dùng mua bằng LAND ở trang Thanh toán
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600">
          1 LAND = <strong className="text-slate-900">{landVndRate.toLocaleString('vi-VN')} ₫</strong>{' '}
          ·{' '}
          <Link href="/admin/settings" className="font-semibold text-teal-700 hover:underline">
            Sửa tỷ giá / tin miễn phí
          </Link>
        </div>
      </header>

      {forbidden ? (
        <NotificationBanner tone="error" message="Chỉ tài khoản ADMIN được quản lý gói cước." />
      ) : (
        <NotificationBanner tone="error" message={error || loadError} />
      )}
      <ToastNotification message={toast} tone="success" title="Gói cước" />

      <div className="flex flex-wrap gap-2">
        {PACKAGE_GROUPS.map((g) => (
          <button
            key={g}
            type="button"
            onClick={() => switchGroup(g)}
            className={cn(
              'rounded-lg border px-4 py-2 text-sm font-semibold transition',
              g === group
                ? 'border-teal-700 bg-teal-700 text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50',
            )}
          >
            {PACKAGE_GROUP_LABELS[g]}{' '}
            <span className={cn('ml-1 text-xs', g === group ? 'text-white/80' : 'text-slate-400')}>
              {counts[g]}
            </span>
          </button>
        ))}
      </div>
      <p className="text-sm text-slate-600">{PACKAGE_GROUP_HINTS[group]}</p>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Gói</th>
                <th className="px-4 py-2.5 text-right">Số tin</th>
                <th className="px-4 py-2.5 text-right">Thời hạn</th>
                <th className="px-4 py-2.5 text-right">Giá</th>
                <th className="px-4 py-2.5">Trạng thái</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr className="bg-emerald-50/40">
                <td className="px-4 py-2.5 font-medium text-slate-700">Miễn phí (mặc định)</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{free}</td>
                <td className="px-4 py-2.5 text-right text-slate-600">
                  {group === 'CHU_NHA' ? 'Không thời hạn' : '—'}
                </td>
                <td className="px-4 py-2.5 text-right text-slate-600">0</td>
                <td className="px-4 py-2.5 text-xs text-slate-500">Tự áp khi chưa có gói</td>
                <td className="px-4 py-2.5" />
              </tr>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    Chưa có gói {PACKAGE_GROUP_LABELS[group]}.
                  </td>
                </tr>
              ) : (
                rows.map((p) => (
                  <tr key={p.id} className={cn(editingId === p.id && 'bg-teal-50')}>
                    <td className="px-4 py-2.5 font-semibold text-slate-900">{p.name}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{p.maxListings}</td>
                    <td className="px-4 py-2.5 text-right text-slate-600">
                      {p.targetRole === 'CHU_NHA' ? 'Mỗi tháng' : formatDuration(p.durationDays)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-slate-900">
                      {formatLand(p.priceLand)}
                    </td>
                    <td className="px-4 py-2.5">
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => run(() => setServicePackageActiveAction(p.id, !p.isActive))}
                        className={cn(
                          'rounded-full px-2 py-0.5 text-[11px] font-semibold disabled:opacity-50',
                          p.isActive
                            ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            : 'bg-slate-100 text-slate-500 hover:bg-slate-200',
                        )}
                        title={p.isActive ? 'Bấm để ngừng bán' : 'Bấm để mở bán'}
                      >
                        {p.isActive ? '● Đang bán' : '○ Ngừng bán'}
                      </button>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right">
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => edit(p)}
                        className="rounded-lg px-2 py-1 text-xs font-semibold text-teal-700 hover:bg-teal-50 disabled:opacity-50"
                      >
                        Sửa
                      </button>
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => {
                          if (!confirm(`Xoá gói “${p.name}”? Gói đã có người mua thì chỉ tắt được.`)) return;
                          run(() => deleteServicePackageAction(p.id), () => {
                            if (editingId === p.id) {
                              setEditingId(null);
                              setDraft(emptyInput(group));
                            }
                          });
                        }}
                        className="rounded-lg px-2 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                      >
                        Xoá
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </section>

        <form
          className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">
              {editingId ? 'Sửa gói' : `Thêm gói ${PACKAGE_GROUP_LABELS[draft.targetRole]}`}
            </h2>
            {editingId ? (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setDraft(emptyInput(group));
                }}
                className="text-xs font-semibold text-slate-500 hover:underline"
              >
                + Thêm mới
              </button>
            ) : null}
          </div>

          {!editingId && group === 'CHU_NHA' ? (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-slate-500">Tạo nhanh:</span>
              {LANDLORD_PRESETS.map((n) => (
                <button
                  key={n}
                  type="button"
                  disabled={disabled}
                  onClick={() => applyLandlordPreset(n)}
                  className="rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 font-semibold text-teal-800 hover:bg-teal-100 disabled:opacity-50"
                >
                  {n} tin
                </button>
              ))}
            </div>
          ) : null}

          <label className="block space-y-1.5 text-sm">
            <span className="font-medium text-slate-700">Tên gói *</span>
            <input
              value={draft.name}
              required
              maxLength={120}
              disabled={disabled}
              onChange={(e) => set('name', e.target.value)}
              placeholder={isLandlord ? 'Chủ nhà 5 tin' : 'Môi giới 30 ngày'}
              className={inputClass}
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-slate-700">Số tin tối đa *</span>
              <input
                type="number"
                min={1}
                max={10000}
                required
                value={draft.maxListings || ''}
                disabled={disabled}
                onChange={(e) => set('maxListings', Math.trunc(Number(e.target.value) || 0))}
                className={inputClass}
              />
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-slate-700">
                {isLandlord ? 'Chu kỳ phí' : 'Số ngày hoạt động *'}
              </span>
              {isLandlord ? (
                <input value="30 ngày (hằng tháng)" disabled className={inputClass} />
              ) : (
                <input
                  type="number"
                  min={1}
                  max={3650}
                  required
                  value={draft.durationDays || ''}
                  disabled={disabled}
                  onChange={(e) => set('durationDays', Math.trunc(Number(e.target.value) || 0))}
                  className={inputClass}
                />
              )}
            </label>
          </div>

          <label className="block space-y-1.5 text-sm">
            <span className="font-medium text-slate-700">
              {isLandlord ? 'Phí duy trì / tháng (LAND) *' : 'Giá (LAND) *'}
            </span>
            <input
              type="number"
              min={1}
              required
              value={draft.priceLand || ''}
              disabled={disabled}
              onChange={(e) => set('priceLand', Math.trunc(Number(e.target.value) || 0))}
              className={inputClass}
            />
            {draft.priceLand > 0 ? (
              <span className="block text-xs text-slate-500">
                ≈ {(draft.priceLand * landVndRate).toLocaleString('vi-VN')} ₫
                {pricePerListing != null ? ` · ${pricePerListing.toLocaleString('vi-VN')} LAND / tin` : ''}
              </span>
            ) : null}
          </label>

          <label className="inline-flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={draft.isActive}
              disabled={disabled}
              onChange={(e) => set('isActive', e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
            />
            Đang bán (người dùng thấy và mua được)
          </label>

          {editingId ? (
            <p className="text-xs text-slate-500">
              Đổi giá / số tin chỉ áp cho lượt mua sau; người đã mua giữ điều kiện lúc mua.
            </p>
          ) : null}

          <button
            type="submit"
            disabled={disabled}
            className="w-full rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {pending ? 'Đang lưu…' : editingId ? 'Lưu thay đổi' : 'Tạo gói'}
          </button>
        </form>
      </div>
    </div>
  );
}
