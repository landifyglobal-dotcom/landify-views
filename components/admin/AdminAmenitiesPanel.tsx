'use client';

import {
  createAmenityGroupAction,
  createAmenityItemAction,
  createAmenitySpecialAction,
  createRentalPairAction,
  createRentalPreferenceAction,
  deleteAmenityGroupAction,
  deleteAmenityItemAction,
  deleteAmenitySpecialAction,
  deleteRentalPairAction,
  deleteRentalPreferenceAction,
  ensureAmenityCatalogAction,
  resetAmenityCatalogAction,
  updateAmenityGroupAction,
  updateAmenityItemAction,
  updateAmenitySpecialAction,
  updateRentalPairAction,
  updateRentalPreferenceAction,
  type AmenityFormState,
} from '@/app/actions/admin-amenities.actions';
import { NotificationBanner, ToastNotification } from '@/components/ui/NotificationToast';
import type {
  AmenityCatalog,
  AmenityCatalogGroup,
  AmenityCatalogItem,
  AmenityRentalPair,
  AmenityRentalPreference,
  AmenitySpecialItem,
} from '@/lib/amenity-catalog';
import { useFormState, useFormStatus } from 'react-dom';
import { useEffect, useMemo, useState, useTransition } from 'react';

const INITIAL: AmenityFormState = { error: null, message: null };

type PanelTab = 'groups' | 'specials' | 'rental';

const inputClass =
  'h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-200';
const inputCompact =
  'h-8 w-full rounded-md border border-slate-300 bg-white px-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-200';

function SubmitBtn({
  children,
  tone = 'primary',
  className = '',
}: {
  children: React.ReactNode;
  tone?: 'primary' | 'ghost' | 'danger' | 'link';
  className?: string;
}) {
  const { pending } = useFormStatus();
  const tones = {
    primary: 'bg-teal-700 text-white hover:bg-teal-800',
    ghost: 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50',
    danger: 'border border-rose-200 bg-white text-rose-700 hover:bg-rose-50',
    link: 'bg-transparent text-slate-500 hover:text-slate-800 hover:underline',
  } as const;
  return (
    <button
      type="submit"
      disabled={pending}
      className={`inline-flex items-center justify-center rounded-md px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50 ${tones[tone]} ${className}`}
    >
      {pending ? '…' : children}
    </button>
  );
}

function StatusDot({ active }: { active: boolean }) {
  return (
    <span
      className={`inline-block h-1.5 w-1.5 shrink-0 rounded-full ${active ? 'bg-emerald-500' : 'bg-slate-300'}`}
      title={active ? 'Đang bật' : 'Đã tắt'}
    />
  );
}

function CreateGroupPanel({ nextOrder, onCreated }: { nextOrder: number; onCreated?: () => void }) {
  const [open, setOpen] = useState(false);
  const [state, action] = useFormState(async (prev: AmenityFormState, fd: FormData) => {
    const next = await createAmenityGroupAction(prev, fd);
    if (next.message) {
      setOpen(false);
      onCreated?.();
    }
    return next;
  }, INITIAL);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full items-center justify-center gap-1 rounded-lg border border-dashed border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:border-teal-500 hover:bg-teal-50/50 hover:text-teal-800"
      >
        + Thêm nhóm
      </button>
    );
  }

  return (
    <form action={action} className="space-y-2 rounded-lg border border-teal-200 bg-teal-50/40 p-3">
      <p className="text-xs font-semibold text-slate-800">Nhóm mới</p>
      <input type="hidden" name="sortOrder" value={nextOrder} />
      <input type="hidden" name="active" value="true" />
      <input name="label" required placeholder="Tên nhóm *" className={inputClass} autoFocus />
      <input name="description" placeholder="Mô tả ngắn (tuỳ chọn)" className={inputClass} />
      <div className="flex gap-2">
        <SubmitBtn>Tạo</SubmitBtn>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="rounded-md px-2.5 py-1.5 text-xs font-semibold text-slate-500 hover:bg-white"
        >
          Huỷ
        </button>
      </div>
      <NotificationBanner message={state.error} tone="error" />
      <ToastNotification message={state.message} tone="success" title="Nhóm" />
    </form>
  );
}

function GroupMetaForm({ group }: { group: AmenityCatalogGroup }) {
  const [state, action] = useFormState(updateAmenityGroupAction, INITIAL);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (state.message) setEditing(false);
  }, [state.message]);

  if (!editing) {
    return (
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-4 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <StatusDot active={group.active} />
            <h2 className="truncate text-base font-semibold text-slate-900">{group.label}</h2>
            {!group.active ? (
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-500">
                Tắt
              </span>
            ) : null}
          </div>
          {group.description ? (
            <p className="mt-0.5 text-xs text-slate-500">{group.description}</p>
          ) : (
            <p className="mt-0.5 text-xs text-slate-400">Chưa có mô tả</p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <span className="mr-1 text-[11px] text-slate-400">#{group.sortOrder}</span>
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Sửa nhóm
          </button>
          <form action={deleteAmenityGroupAction}>
            <input type="hidden" name="id" value={group.id} />
            <SubmitBtn tone="danger">Xóa</SubmitBtn>
          </form>
        </div>
        <div className="w-full">
          <NotificationBanner message={state.error} tone="error" />
          <ToastNotification message={state.message} tone="success" title="Nhóm" />
        </div>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-3 border-b border-slate-100 bg-slate-50/60 px-4 py-3">
      <input type="hidden" name="id" value={group.id} />
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="space-y-1 text-xs">
          <span className="font-medium text-slate-600">Tên nhóm</span>
          <input name="label" required defaultValue={group.label} className={inputClass} />
        </label>
        <label className="space-y-1 text-xs">
          <span className="font-medium text-slate-600">Mô tả</span>
          <input name="description" defaultValue={group.description || ''} className={inputClass} />
        </label>
        <label className="space-y-1 text-xs">
          <span className="font-medium text-slate-600">Thứ tự</span>
          <input name="sortOrder" type="number" defaultValue={group.sortOrder} className={inputClass} />
        </label>
        <label className="space-y-1 text-xs">
          <span className="font-medium text-slate-600">Hiển thị</span>
          <select name="active" defaultValue={group.active ? 'true' : 'false'} className={inputClass}>
            <option value="true">Bật trên form đăng tin</option>
            <option value="false">Ẩn khỏi form</option>
          </select>
        </label>
      </div>
      <div className="flex gap-2">
        <SubmitBtn className="!px-3">Lưu</SubmitBtn>
        <button
          type="button"
          onClick={() => setEditing(false)}
          className="rounded-md px-2.5 py-1.5 text-xs font-semibold text-slate-500 hover:bg-white"
        >
          Huỷ
        </button>
      </div>
      <NotificationBanner message={state.error} tone="error" />
      <ToastNotification message={state.message} tone="success" title="Nhóm" />
    </form>
  );
}

function ItemRow({ groupId, item }: { groupId: string; item: AmenityCatalogItem }) {
  const [state, action] = useFormState(updateAmenityItemAction, INITIAL);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (state.message) setEditing(false);
  }, [state.message]);

  if (!editing) {
    return (
      <tr className={`group/row ${item.active ? 'bg-white' : 'bg-slate-50/80'}`}>
        <td className="w-10 px-3 py-2 text-center text-xs tabular-nums text-slate-400">
          {item.sortOrder}
        </td>
        <td className="px-3 py-2">
          <div className="flex items-center gap-2">
            <StatusDot active={item.active} />
            <span className={`text-sm ${item.active ? 'font-medium text-slate-800' : 'text-slate-500'}`}>
              {item.label}
            </span>
          </div>
        </td>
        <td className="hidden px-3 py-2 text-xs text-slate-500 md:table-cell">
          {item.hint || <span className="text-slate-300">—</span>}
        </td>
        <td className="px-3 py-2 text-right">
          <div className="inline-flex gap-1 opacity-100 sm:opacity-0 sm:group-hover/row:opacity-100">
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="rounded px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              Sửa
            </button>
            <form action={deleteAmenityItemAction}>
              <input type="hidden" name="groupId" value={groupId} />
              <input type="hidden" name="id" value={item.id} />
              <SubmitBtn tone="link" className="!px-2 !py-1 !text-rose-600 hover:!text-rose-800">
                Xóa
              </SubmitBtn>
            </form>
          </div>
        </td>
      </tr>
    );
  }

  return (
    <tr className="bg-teal-50/40">
      <td colSpan={4} className="px-3 py-2.5">
        <form action={action} className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="groupId" value={groupId} />
          <input type="hidden" name="id" value={item.id} />
          <label className="min-w-[140px] flex-1 space-y-0.5 text-[11px]">
            <span className="font-medium text-slate-500">Tên</span>
            <input name="label" required defaultValue={item.label} className={inputCompact} autoFocus />
          </label>
          <label className="min-w-[140px] flex-[1.2] space-y-0.5 text-[11px]">
            <span className="font-medium text-slate-500">Gợi ý</span>
            <input name="hint" defaultValue={item.hint || ''} className={inputCompact} />
          </label>
          <label className="w-16 space-y-0.5 text-[11px]">
            <span className="font-medium text-slate-500">TT</span>
            <input name="sortOrder" type="number" defaultValue={item.sortOrder} className={inputCompact} />
          </label>
          <label className="w-[100px] space-y-0.5 text-[11px]">
            <span className="font-medium text-slate-500">Hiển thị</span>
            <select name="active" defaultValue={item.active ? 'true' : 'false'} className={inputCompact}>
              <option value="true">Bật</option>
              <option value="false">Tắt</option>
            </select>
          </label>
          <div className="flex gap-1.5 pb-0.5">
            <SubmitBtn>Lưu</SubmitBtn>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="rounded-md px-2 py-1.5 text-xs font-semibold text-slate-500 hover:bg-white"
            >
              Huỷ
            </button>
          </div>
        </form>
        {state.error ? <p className="mt-1.5 text-xs text-rose-600">{state.error}</p> : null}
        {state.message ? <p className="mt-1.5 text-xs text-emerald-700">{state.message}</p> : null}
      </td>
    </tr>
  );
}

function AddItemRow({ groupId, nextOrder }: { groupId: string; nextOrder: number }) {
  const [state, action] = useFormState(createAmenityItemAction, INITIAL);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (state.message) setOpen(false);
  }, [state.message]);

  if (!open) {
    return (
      <tr>
        <td colSpan={4} className="px-3 py-2">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="text-xs font-semibold text-teal-700 hover:text-teal-900 hover:underline"
          >
            + Thêm thuộc tính
          </button>
        </td>
      </tr>
    );
  }

  return (
    <tr className="bg-slate-50">
      <td colSpan={4} className="px-3 py-2.5">
        <form action={action} className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="groupId" value={groupId} />
          <input type="hidden" name="sortOrder" value={nextOrder} />
          <input type="hidden" name="active" value="true" />
          <label className="min-w-[140px] flex-1 space-y-0.5 text-[11px]">
            <span className="font-medium text-slate-500">Tên *</span>
            <input name="label" required placeholder="VD: Máy lọc không khí" className={inputCompact} autoFocus />
          </label>
          <label className="min-w-[140px] flex-[1.2] space-y-0.5 text-[11px]">
            <span className="font-medium text-slate-500">Gợi ý</span>
            <input name="hint" placeholder="Tuỳ chọn" className={inputCompact} />
          </label>
          <div className="flex gap-1.5 pb-0.5">
            <SubmitBtn>Thêm</SubmitBtn>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-md px-2 py-1.5 text-xs font-semibold text-slate-500 hover:bg-white"
            >
              Huỷ
            </button>
          </div>
        </form>
        <NotificationBanner message={state.error} tone="error" />
        <ToastNotification message={state.message} tone="success" title="Thuộc tính" />
      </td>
    </tr>
  );
}

function GroupDetail({ group }: { group: AmenityCatalogGroup }) {
  const items = useMemo(
    () => [...group.items].sort((a, b) => a.sortOrder - b.sortOrder),
    [group.items],
  );
  const activeCount = items.filter((i) => i.active).length;

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <GroupMetaForm group={group} />

      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Thuộc tính</p>
        <p className="text-xs text-slate-500">
          <span className="font-semibold text-slate-700">{activeCount}</span>/{items.length} đang bật
        </p>
      </div>

      <div className="min-h-0 flex-1 overflow-auto">
        <table className="w-full text-left">
          <thead className="sticky top-0 z-10 border-b border-slate-100 bg-slate-50 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="w-10 px-3 py-2">#</th>
              <th className="px-3 py-2">Tên</th>
              <th className="hidden px-3 py-2 md:table-cell">Gợi ý</th>
              <th className="w-24 px-3 py-2 text-right"> </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-sm text-slate-400">
                  Nhóm trống — thêm thuộc tính bên dưới
                </td>
              </tr>
            ) : (
              items.map((item) => <ItemRow key={item.id} groupId={group.id} item={item} />)
            )}
            <AddItemRow groupId={group.id} nextOrder={items.length} />
          </tbody>
        </table>
      </div>
    </div>
  );
}

function SpecialItemRow({ item }: { item: AmenitySpecialItem }) {
  const [state, action] = useFormState(updateAmenitySpecialAction, INITIAL);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (state.message) setEditing(false);
  }, [state.message]);

  if (!editing) {
    return (
      <tr className={`group/row ${item.active ? 'bg-white' : 'bg-slate-50/80'}`}>
        <td className="w-10 px-3 py-2 text-center text-xs tabular-nums text-slate-400">
          {item.sortOrder}
        </td>
        <td className="px-3 py-2">
          <div className="flex items-center gap-2">
            <StatusDot active={item.active} />
            <span className={`text-sm ${item.active ? 'font-medium text-slate-800' : 'text-slate-500'}`}>
              {item.label}
            </span>
          </div>
        </td>
        <td className="hidden px-3 py-2 text-xs text-slate-500 md:table-cell">
          {item.hint || <span className="text-slate-300">—</span>}
        </td>
        <td className="px-3 py-2 text-center text-xs tabular-nums font-medium text-amber-700">
          {item.mapPriority}
        </td>
        <td className="px-3 py-2">
          {item.role === 'newly_built' ? (
            <span className="inline-flex rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
              Trọ mới xây
            </span>
          ) : (
            <span className="text-xs text-slate-400">Thường</span>
          )}
        </td>
        <td className="px-3 py-2">
          <span
            className={`text-xs font-medium ${item.active ? 'text-emerald-700' : 'text-slate-400'}`}
          >
            {item.active ? 'Bật' : 'Tắt'}
          </span>
        </td>
        <td className="px-3 py-2 text-right">
          <div className="inline-flex gap-1 opacity-100 sm:opacity-0 sm:group-hover/row:opacity-100">
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="rounded px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              Sửa
            </button>
            <form action={deleteAmenitySpecialAction}>
              <input type="hidden" name="id" value={item.id} />
              <SubmitBtn tone="link" className="!px-2 !py-1 !text-rose-600 hover:!text-rose-800">
                Xóa
              </SubmitBtn>
            </form>
          </div>
        </td>
      </tr>
    );
  }

  return (
    <tr className="bg-amber-50/50">
      <td colSpan={7} className="px-3 py-2.5">
        <form action={action} className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="id" value={item.id} />
          <label className="min-w-[120px] flex-1 space-y-0.5 text-[11px]">
            <span className="font-medium text-slate-500">Tên</span>
            <input name="label" required defaultValue={item.label} className={inputCompact} autoFocus />
          </label>
          <label className="min-w-[120px] flex-[1.2] space-y-0.5 text-[11px]">
            <span className="font-medium text-slate-500">Gợi ý</span>
            <input name="hint" defaultValue={item.hint || ''} className={inputCompact} />
          </label>
          <label className="w-20 space-y-0.5 text-[11px]">
            <span className="font-medium text-slate-500">Ưu tiên</span>
            <input
              name="mapPriority"
              type="number"
              min={0}
              defaultValue={item.mapPriority}
              className={inputCompact}
            />
          </label>
          <label className="w-14 space-y-0.5 text-[11px]">
            <span className="font-medium text-slate-500">TT</span>
            <input name="sortOrder" type="number" defaultValue={item.sortOrder} className={inputCompact} />
          </label>
          <label className="w-[120px] space-y-0.5 text-[11px]">
            <span className="font-medium text-slate-500">Vai trò</span>
            <select name="role" defaultValue={item.role} className={inputCompact}>
              <option value="none">Thường</option>
              <option value="newly_built">Trọ mới xây</option>
            </select>
          </label>
          <label className="w-[90px] space-y-0.5 text-[11px]">
            <span className="font-medium text-slate-500">Hiển thị</span>
            <select name="active" defaultValue={item.active ? 'true' : 'false'} className={inputCompact}>
              <option value="true">Bật</option>
              <option value="false">Tắt</option>
            </select>
          </label>
          <div className="flex gap-1.5 pb-0.5">
            <SubmitBtn>Lưu</SubmitBtn>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="rounded-md px-2 py-1.5 text-xs font-semibold text-slate-500 hover:bg-white"
            >
              Huỷ
            </button>
          </div>
        </form>
        {state.error ? <p className="mt-1.5 text-xs text-rose-600">{state.error}</p> : null}
        {state.message ? <p className="mt-1.5 text-xs text-emerald-700">{state.message}</p> : null}
      </td>
    </tr>
  );
}

function AddSpecialItemRow({ nextOrder }: { nextOrder: number }) {
  const [state, action] = useFormState(createAmenitySpecialAction, INITIAL);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (state.message) setOpen(false);
  }, [state.message]);

  if (!open) {
    return (
      <tr>
        <td colSpan={7} className="px-3 py-2">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="text-xs font-semibold text-amber-700 hover:text-amber-900 hover:underline"
          >
            + Thêm đặc biệt
          </button>
        </td>
      </tr>
    );
  }

  return (
    <tr className="bg-amber-50/40">
      <td colSpan={7} className="px-3 py-2.5">
        <form action={action} className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="sortOrder" value={nextOrder} />
          <input type="hidden" name="active" value="true" />
          <label className="min-w-[120px] flex-1 space-y-0.5 text-[11px]">
            <span className="font-medium text-slate-500">Tên *</span>
            <input name="label" required placeholder="VD: Ở ghép" className={inputCompact} autoFocus />
          </label>
          <label className="min-w-[120px] flex-[1.2] space-y-0.5 text-[11px]">
            <span className="font-medium text-slate-500">Gợi ý</span>
            <input name="hint" placeholder="Tuỳ chọn" className={inputCompact} />
          </label>
          <label className="w-20 space-y-0.5 text-[11px]">
            <span className="font-medium text-slate-500">Ưu tiên</span>
            <input name="mapPriority" type="number" min={0} defaultValue={40} className={inputCompact} />
          </label>
          <label className="w-[120px] space-y-0.5 text-[11px]">
            <span className="font-medium text-slate-500">Vai trò</span>
            <select name="role" defaultValue="none" className={inputCompact}>
              <option value="none">Thường</option>
              <option value="newly_built">Trọ mới xây</option>
            </select>
          </label>
          <div className="flex gap-1.5 pb-0.5">
            <SubmitBtn>Thêm</SubmitBtn>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-md px-2 py-1.5 text-xs font-semibold text-slate-500 hover:bg-white"
            >
              Huỷ
            </button>
          </div>
        </form>
        <NotificationBanner message={state.error} tone="error" />
        <ToastNotification message={state.message} tone="success" title="Đặc biệt" />
      </td>
    </tr>
  );
}

function SpecialsPanel({ specials }: { specials: AmenitySpecialItem[] }) {
  const items = useMemo(
    () => [...specials].sort((a, b) => a.sortOrder - b.sortOrder),
    [specials],
  );
  const activeCount = items.filter((i) => i.active).length;

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-amber-200/80 bg-white shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-amber-100 bg-amber-50/40 px-4 py-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900">Tiện ích đặc biệt</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Chip amber trên form đăng tin · điểm ưu tiên maps · tối đa một mục “Trọ mới xây”
          </p>
        </div>
        <p className="text-xs text-slate-500">
          <span className="font-semibold text-slate-700">{activeCount}</span>/{items.length} đang bật
        </p>
      </div>

      <div className="min-h-0 flex-1 overflow-auto">
        <table className="w-full text-left">
          <thead className="sticky top-0 z-10 border-b border-slate-100 bg-slate-50 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="w-10 px-3 py-2">#</th>
              <th className="px-3 py-2">Tên</th>
              <th className="hidden px-3 py-2 md:table-cell">Gợi ý</th>
              <th className="w-24 px-3 py-2 text-center">Ưu tiên maps</th>
              <th className="w-28 px-3 py-2">Vai trò</th>
              <th className="w-20 px-3 py-2">Trạng thái</th>
              <th className="w-24 px-3 py-2 text-right"> </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-sm text-slate-400">
                  Chưa có tiện ích đặc biệt — thêm bên dưới
                </td>
              </tr>
            ) : (
              items.map((item) => <SpecialItemRow key={item.id} item={item} />)
            )}
            <AddSpecialItemRow nextOrder={items.length} />
          </tbody>
        </table>
      </div>
    </div>
  );
}

function RentalPairRow({ item }: { item: AmenityRentalPair }) {
  const [state, action] = useFormState(updateRentalPairAction, INITIAL);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (state.message) setEditing(false);
  }, [state.message]);

  if (!editing) {
    return (
      <tr className={`group/row ${item.active ? 'bg-white' : 'bg-slate-50/80'}`}>
        <td className="w-10 px-3 py-2 text-center text-xs tabular-nums text-slate-400">
          {item.sortOrder}
        </td>
        <td className="px-3 py-2">
          <div className="flex items-center gap-2">
            <StatusDot active={item.active} />
            <span className={`text-sm ${item.active ? 'font-medium text-slate-800' : 'text-slate-500'}`}>
              {item.label}
            </span>
          </div>
        </td>
        <td className="px-3 py-2 text-xs text-slate-600">{item.allowLabel}</td>
        <td className="px-3 py-2 text-xs text-slate-600">{item.denyLabel}</td>
        <td className="hidden max-w-[140px] truncate px-3 py-2 text-xs text-slate-500 lg:table-cell">
          {item.allow}
        </td>
        <td className="hidden max-w-[140px] truncate px-3 py-2 text-xs text-slate-500 lg:table-cell">
          {item.deny}
        </td>
        <td className="px-3 py-2 text-center text-xs tabular-nums text-slate-400">{item.sortOrder}</td>
        <td className="px-3 py-2">
          <span
            className={`text-xs font-medium ${item.active ? 'text-emerald-700' : 'text-slate-400'}`}
          >
            {item.active ? 'Bật' : 'Tắt'}
          </span>
        </td>
        <td className="px-3 py-2 text-right">
          <div className="inline-flex gap-1 opacity-100 sm:opacity-0 sm:group-hover/row:opacity-100">
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="rounded px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              Sửa
            </button>
            <form action={deleteRentalPairAction}>
              <input type="hidden" name="id" value={item.id} />
              <SubmitBtn tone="link" className="!px-2 !py-1 !text-rose-600 hover:!text-rose-800">
                Xóa
              </SubmitBtn>
            </form>
          </div>
        </td>
      </tr>
    );
  }

  return (
    <tr className="bg-teal-50/50">
      <td colSpan={9} className="px-3 py-2.5">
        <form action={action} className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="id" value={item.id} />
          <label className="min-w-[120px] flex-1 space-y-0.5 text-[11px]">
            <span className="font-medium text-slate-500">Tên điều kiện</span>
            <input name="label" required defaultValue={item.label} className={inputCompact} autoFocus />
          </label>
          <label className="w-24 space-y-0.5 text-[11px]">
            <span className="font-medium text-slate-500">Nhãn Có</span>
            <input name="allowLabel" defaultValue={item.allowLabel} className={inputCompact} />
          </label>
          <label className="w-24 space-y-0.5 text-[11px]">
            <span className="font-medium text-slate-500">Nhãn Không</span>
            <input name="denyLabel" defaultValue={item.denyLabel} className={inputCompact} />
          </label>
          <label className="min-w-[100px] flex-1 space-y-0.5 text-[11px]">
            <span className="font-medium text-slate-500">Giá trị Có</span>
            <input name="allow" defaultValue={item.allow} className={inputCompact} />
          </label>
          <label className="min-w-[100px] flex-1 space-y-0.5 text-[11px]">
            <span className="font-medium text-slate-500">Giá trị Không</span>
            <input name="deny" defaultValue={item.deny} className={inputCompact} />
          </label>
          <label className="w-14 space-y-0.5 text-[11px]">
            <span className="font-medium text-slate-500">TT</span>
            <input name="sortOrder" type="number" defaultValue={item.sortOrder} className={inputCompact} />
          </label>
          <label className="w-[90px] space-y-0.5 text-[11px]">
            <span className="font-medium text-slate-500">Hiển thị</span>
            <select name="active" defaultValue={item.active ? 'true' : 'false'} className={inputCompact}>
              <option value="true">Bật</option>
              <option value="false">Tắt</option>
            </select>
          </label>
          <div className="flex gap-1.5 pb-0.5">
            <SubmitBtn>Lưu</SubmitBtn>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="rounded-md px-2 py-1.5 text-xs font-semibold text-slate-500 hover:bg-white"
            >
              Huỷ
            </button>
          </div>
        </form>
        {state.error ? <p className="mt-1.5 text-xs text-rose-600">{state.error}</p> : null}
        {state.message ? <p className="mt-1.5 text-xs text-emerald-700">{state.message}</p> : null}
      </td>
    </tr>
  );
}

function AddRentalPairRow({ nextOrder }: { nextOrder: number }) {
  const [state, action] = useFormState(createRentalPairAction, INITIAL);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (state.message) setOpen(false);
  }, [state.message]);

  if (!open) {
    return (
      <tr>
        <td colSpan={9} className="px-3 py-2">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="text-xs font-semibold text-teal-700 hover:text-teal-900 hover:underline"
          >
            + Thêm cặp Có/Không
          </button>
        </td>
      </tr>
    );
  }

  return (
    <tr className="bg-teal-50/40">
      <td colSpan={9} className="px-3 py-2.5">
        <form action={action} className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="sortOrder" value={nextOrder} />
          <input type="hidden" name="active" value="true" />
          <label className="min-w-[120px] flex-1 space-y-0.5 text-[11px]">
            <span className="font-medium text-slate-500">Tên điều kiện *</span>
            <input name="label" required placeholder="VD: Nuôi thú cưng" className={inputCompact} autoFocus />
          </label>
          <label className="w-24 space-y-0.5 text-[11px]">
            <span className="font-medium text-slate-500">Nhãn Có</span>
            <input name="allowLabel" defaultValue="Có" className={inputCompact} />
          </label>
          <label className="w-24 space-y-0.5 text-[11px]">
            <span className="font-medium text-slate-500">Nhãn Không</span>
            <input name="denyLabel" defaultValue="Không" className={inputCompact} />
          </label>
          <label className="min-w-[100px] flex-1 space-y-0.5 text-[11px]">
            <span className="font-medium text-slate-500">Giá trị Có</span>
            <input name="allow" placeholder="Tuỳ chọn" className={inputCompact} />
          </label>
          <label className="min-w-[100px] flex-1 space-y-0.5 text-[11px]">
            <span className="font-medium text-slate-500">Giá trị Không</span>
            <input name="deny" placeholder="Tuỳ chọn" className={inputCompact} />
          </label>
          <div className="flex gap-1.5 pb-0.5">
            <SubmitBtn>Thêm</SubmitBtn>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-md px-2 py-1.5 text-xs font-semibold text-slate-500 hover:bg-white"
            >
              Huỷ
            </button>
          </div>
        </form>
        <NotificationBanner message={state.error} tone="error" />
        <ToastNotification message={state.message} tone="success" title="Cặp Có/Không" />
      </td>
    </tr>
  );
}

function RentalPreferenceRow({ item }: { item: AmenityRentalPreference }) {
  const [state, action] = useFormState(updateRentalPreferenceAction, INITIAL);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (state.message) setEditing(false);
  }, [state.message]);

  if (!editing) {
    return (
      <tr className={`group/row ${item.active ? 'bg-white' : 'bg-slate-50/80'}`}>
        <td className="w-10 px-3 py-2 text-center text-xs tabular-nums text-slate-400">
          {item.sortOrder}
        </td>
        <td className="px-3 py-2">
          <div className="flex items-center gap-2">
            <StatusDot active={item.active} />
            <span className={`text-sm ${item.active ? 'font-medium text-slate-800' : 'text-slate-500'}`}>
              {item.label}
            </span>
          </div>
        </td>
        <td className="px-3 py-2 text-xs text-slate-500">
          {item.exclusiveGroup || <span className="text-slate-300">—</span>}
        </td>
        <td className="px-3 py-2 text-center text-xs tabular-nums text-slate-400">{item.sortOrder}</td>
        <td className="px-3 py-2">
          <span
            className={`text-xs font-medium ${item.active ? 'text-emerald-700' : 'text-slate-400'}`}
          >
            {item.active ? 'Bật' : 'Tắt'}
          </span>
        </td>
        <td className="px-3 py-2 text-right">
          <div className="inline-flex gap-1 opacity-100 sm:opacity-0 sm:group-hover/row:opacity-100">
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="rounded px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              Sửa
            </button>
            <form action={deleteRentalPreferenceAction}>
              <input type="hidden" name="id" value={item.id} />
              <SubmitBtn tone="link" className="!px-2 !py-1 !text-rose-600 hover:!text-rose-800">
                Xóa
              </SubmitBtn>
            </form>
          </div>
        </td>
      </tr>
    );
  }

  return (
    <tr className="bg-teal-50/50">
      <td colSpan={6} className="px-3 py-2.5">
        <form action={action} className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="id" value={item.id} />
          <label className="min-w-[140px] flex-1 space-y-0.5 text-[11px]">
            <span className="font-medium text-slate-500">Tên</span>
            <input name="label" required defaultValue={item.label} className={inputCompact} autoFocus />
          </label>
          <label className="min-w-[120px] flex-1 space-y-0.5 text-[11px]">
            <span className="font-medium text-slate-500">Nhóm loại trừ</span>
            <input
              name="exclusiveGroup"
              defaultValue={item.exclusiveGroup || ''}
              placeholder="vd: gender, zone"
              className={inputCompact}
            />
          </label>
          <label className="w-14 space-y-0.5 text-[11px]">
            <span className="font-medium text-slate-500">TT</span>
            <input name="sortOrder" type="number" defaultValue={item.sortOrder} className={inputCompact} />
          </label>
          <label className="w-[90px] space-y-0.5 text-[11px]">
            <span className="font-medium text-slate-500">Hiển thị</span>
            <select name="active" defaultValue={item.active ? 'true' : 'false'} className={inputCompact}>
              <option value="true">Bật</option>
              <option value="false">Tắt</option>
            </select>
          </label>
          <div className="flex gap-1.5 pb-0.5">
            <SubmitBtn>Lưu</SubmitBtn>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="rounded-md px-2 py-1.5 text-xs font-semibold text-slate-500 hover:bg-white"
            >
              Huỷ
            </button>
          </div>
        </form>
        {state.error ? <p className="mt-1.5 text-xs text-rose-600">{state.error}</p> : null}
        {state.message ? <p className="mt-1.5 text-xs text-emerald-700">{state.message}</p> : null}
      </td>
    </tr>
  );
}

function AddRentalPreferenceRow({ nextOrder }: { nextOrder: number }) {
  const [state, action] = useFormState(createRentalPreferenceAction, INITIAL);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (state.message) setOpen(false);
  }, [state.message]);

  if (!open) {
    return (
      <tr>
        <td colSpan={6} className="px-3 py-2">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="text-xs font-semibold text-teal-700 hover:text-teal-900 hover:underline"
          >
            + Thêm ưu tiên đối tượng
          </button>
        </td>
      </tr>
    );
  }

  return (
    <tr className="bg-teal-50/40">
      <td colSpan={6} className="px-3 py-2.5">
        <form action={action} className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="sortOrder" value={nextOrder} />
          <input type="hidden" name="active" value="true" />
          <label className="min-w-[140px] flex-1 space-y-0.5 text-[11px]">
            <span className="font-medium text-slate-500">Tên *</span>
            <input name="label" required placeholder="VD: Nam" className={inputCompact} autoFocus />
          </label>
          <label className="min-w-[120px] flex-1 space-y-0.5 text-[11px]">
            <span className="font-medium text-slate-500">Nhóm loại trừ</span>
            <input name="exclusiveGroup" placeholder="vd: gender, zone" className={inputCompact} />
          </label>
          <div className="flex gap-1.5 pb-0.5">
            <SubmitBtn>Thêm</SubmitBtn>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-md px-2 py-1.5 text-xs font-semibold text-slate-500 hover:bg-white"
            >
              Huỷ
            </button>
          </div>
        </form>
        <NotificationBanner message={state.error} tone="error" />
        <ToastNotification message={state.message} tone="success" title="Ưu tiên" />
      </td>
    </tr>
  );
}

function RentalConditionsPanel({
  pairs,
  preferences,
}: {
  pairs: AmenityRentalPair[];
  preferences: AmenityRentalPreference[];
}) {
  const sortedPairs = useMemo(
    () => [...pairs].sort((a, b) => a.sortOrder - b.sortOrder),
    [pairs],
  );
  const sortedPrefs = useMemo(
    () => [...preferences].sort((a, b) => a.sortOrder - b.sortOrder),
    [preferences],
  );
  const activePairs = sortedPairs.filter((p) => p.active).length;
  const activePrefs = sortedPrefs.filter((p) => p.active).length;

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-teal-200/80 bg-white shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-teal-100 bg-teal-50/40 px-4 py-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900">Điều kiện thuê</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Cặp Có/Không và ưu tiên đối tượng trên form đăng tin
          </p>
        </div>
        <p className="text-xs text-slate-500">
          <span className="font-semibold text-slate-700">{activePairs}</span>/{sortedPairs.length} cặp ·{' '}
          <span className="font-semibold text-slate-700">{activePrefs}</span>/{sortedPrefs.length} ưu tiên
        </p>
      </div>

      <div className="min-h-0 flex-1 overflow-auto">
        {/* A) Cặp Có/Không */}
        <div className="border-b border-slate-100">
          <div className="flex items-center justify-between px-4 py-2.5">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Cặp Có/Không
            </p>
          </div>
          <table className="w-full text-left">
            <thead className="sticky top-0 z-10 border-b border-slate-100 bg-slate-50 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="w-10 px-3 py-2">#</th>
                <th className="px-3 py-2">Tên điều kiện</th>
                <th className="px-3 py-2">Nhãn Có</th>
                <th className="px-3 py-2">Nhãn Không</th>
                <th className="hidden px-3 py-2 lg:table-cell">Giá trị Có</th>
                <th className="hidden px-3 py-2 lg:table-cell">Giá trị Không</th>
                <th className="w-12 px-3 py-2 text-center">TT</th>
                <th className="w-16 px-3 py-2">Bật</th>
                <th className="w-24 px-3 py-2 text-right"> </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedPairs.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-sm text-slate-400">
                    Chưa có cặp Có/Không — thêm bên dưới
                  </td>
                </tr>
              ) : (
                sortedPairs.map((item) => <RentalPairRow key={item.id} item={item} />)
              )}
              <AddRentalPairRow nextOrder={sortedPairs.length} />
            </tbody>
          </table>
        </div>

        {/* B) Ưu tiên đối tượng */}
        <div>
          <div className="flex flex-col gap-0.5 px-4 py-2.5">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Ưu tiên đối tượng
            </p>
            <p className="text-[11px] text-slate-400">
              cùng exclusiveGroup (vd: gender, zone) thì chọn một cái bỏ cái kia trên form đăng tin
            </p>
          </div>
          <table className="w-full text-left">
            <thead className="sticky top-0 z-10 border-b border-slate-100 bg-slate-50 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="w-10 px-3 py-2">#</th>
                <th className="px-3 py-2">Tên</th>
                <th className="px-3 py-2">Nhóm loại trừ</th>
                <th className="w-12 px-3 py-2 text-center">TT</th>
                <th className="w-16 px-3 py-2">Bật</th>
                <th className="w-24 px-3 py-2 text-right"> </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedPrefs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-400">
                    Chưa có ưu tiên đối tượng — thêm bên dưới
                  </td>
                </tr>
              ) : (
                sortedPrefs.map((item) => <RentalPreferenceRow key={item.id} item={item} />)
              )}
              <AddRentalPreferenceRow nextOrder={sortedPrefs.length} />
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function AdminAmenitiesPanel({ catalog }: { catalog: AmenityCatalog }) {
  const groups = useMemo(
    () => [...catalog.groups].sort((a, b) => a.sortOrder - b.sortOrder),
    [catalog.groups],
  );
  const specials = catalog.specials ?? [];
  const rentalPairs = catalog.rentalPairs ?? [];
  const rentalPreferences = catalog.rentalPreferences ?? [];

  const [tab, setTab] = useState<PanelTab>('groups');
  const [selectedId, setSelectedId] = useState<string | null>(groups[0]?.id ?? null);
  const [resetPending, startReset] = useTransition();
  const [resetMsg, setResetMsg] = useState<AmenityFormState>(INITIAL);

  useEffect(() => {
    if (!groups.some((g) => g.id === selectedId)) {
      setSelectedId(groups[0]?.id ?? null);
    }
  }, [groups, selectedId]);

  const selected = groups.find((g) => g.id === selectedId) ?? null;
  const totalItems = groups.reduce((sum, g) => sum + g.items.length, 0);
  const activeGroups = groups.filter((g) => g.active).length;
  const activeSpecials = specials.filter((s) => s.active).length;

  return (
    <div className="flex h-full min-h-[calc(100vh-7rem)] flex-col gap-4">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Tiện ích trọ</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Catalog form đăng tin · cập nhật{' '}
            {catalog.updatedAt
              ? new Date(catalog.updatedAt).toLocaleString('vi-VN', {
                  day: '2-digit',
                  month: '2-digit',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : '—'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600">
            {tab === 'groups' ? (
              <>
                <span>
                  <strong className="text-slate-900">{groups.length}</strong> nhóm
                </span>
                <span className="text-slate-300">|</span>
                <span>
                  <strong className="text-slate-900">{activeGroups}</strong> bật
                </span>
                <span className="text-slate-300">|</span>
                <span>
                  <strong className="text-slate-900">{totalItems}</strong> thuộc tính
                </span>
              </>
            ) : tab === 'specials' ? (
              <>
                <span>
                  <strong className="text-slate-900">{specials.length}</strong> đặc biệt
                </span>
                <span className="text-slate-300">|</span>
                <span>
                  <strong className="text-slate-900">{activeSpecials}</strong> bật
                </span>
              </>
            ) : (
              <>
                <span>
                  <strong className="text-slate-900">{rentalPairs.length}</strong> cặp
                </span>
                <span className="text-slate-300">·</span>
                <span>
                  <strong className="text-slate-900">{rentalPreferences.length}</strong> ưu tiên
                </span>
              </>
            )}
            <span className="text-slate-300">|</span>
            <span className="text-slate-400">
              {tab === 'groups' ? (
                <>
                  <strong className="text-amber-700">{specials.length}</strong> đặc biệt
                  <span className="mx-1.5 text-slate-300">·</span>
                  <strong className="text-teal-700">{rentalPairs.length}</strong> điều kiện
                </>
              ) : tab === 'specials' ? (
                <>
                  <strong className="text-slate-700">{groups.length}</strong> nhóm
                  <span className="mx-1.5 text-slate-300">·</span>
                  <strong className="text-teal-700">{rentalPairs.length}</strong> điều kiện
                </>
              ) : (
                <>
                  <strong className="text-slate-700">{groups.length}</strong> nhóm
                  <span className="mx-1.5 text-slate-300">·</span>
                  <strong className="text-amber-700">{specials.length}</strong> đặc biệt
                </>
              )}
            </span>
          </div>
          <button
            type="button"
            disabled={resetPending}
            onClick={() => {
              startReset(async () => {
                setResetMsg(await ensureAmenityCatalogAction());
              });
            }}
            className="rounded-md border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
          >
            {resetPending ? '…' : 'Đồng bộ DB'}
          </button>
          <button
            type="button"
            disabled={resetPending}
            onClick={() => {
              if (!confirm('Khôi phục catalog mặc định? Thay đổi hiện tại sẽ bị ghi đè.')) return;
              startReset(async () => {
                setResetMsg(await resetAmenityCatalogAction());
              });
            }}
            className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
          >
            {resetPending ? '…' : 'Mặc định'}
          </button>
        </div>
      </header>

      <NotificationBanner message={resetMsg.error} tone="error" />
      <ToastNotification message={resetMsg.message} tone="success" title="Catalog" />

      {/* Tab switcher */}
      <div className="flex gap-1 rounded-lg border border-slate-200 bg-slate-100/80 p-1 self-start">
        <button
          type="button"
          onClick={() => setTab('groups')}
          className={[
            'rounded-md px-3 py-1.5 text-xs font-semibold transition',
            tab === 'groups'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-500 hover:text-slate-800',
          ].join(' ')}
        >
          Nhóm tiện ích
        </button>
        <button
          type="button"
          onClick={() => setTab('specials')}
          className={[
            'rounded-md px-3 py-1.5 text-xs font-semibold transition',
            tab === 'specials'
              ? 'bg-amber-500 text-white shadow-sm'
              : 'text-slate-500 hover:text-amber-800',
          ].join(' ')}
        >
          Đặc biệt
        </button>
        <button
          type="button"
          onClick={() => setTab('rental')}
          className={[
            'rounded-md px-3 py-1.5 text-xs font-semibold transition',
            tab === 'rental'
              ? 'bg-teal-600 text-white shadow-sm'
              : 'text-slate-500 hover:text-teal-800',
          ].join(' ')}
        >
          Điều kiện thuê
        </button>
      </div>

      {tab === 'groups' ? (
        /* Master–detail */
        <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
          <aside className="flex flex-col gap-2">
            <p className="px-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Nhóm
            </p>
            <nav className="flex flex-col gap-0.5 overflow-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-sm">
              {groups.length === 0 ? (
                <p className="px-2 py-6 text-center text-xs text-slate-400">Chưa có nhóm</p>
              ) : (
                groups.map((g) => {
                  const active = g.id === selectedId;
                  const onCount = g.items.filter((i) => i.active).length;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setSelectedId(g.id)}
                      className={[
                        'flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left transition',
                        active
                          ? 'bg-teal-700 text-white shadow-sm'
                          : 'text-slate-700 hover:bg-slate-50',
                      ].join(' ')}
                    >
                      <StatusDot active={g.active} />
                      <span className="min-w-0 flex-1 truncate text-sm font-medium">{g.label}</span>
                      <span
                        className={`tabular-nums text-[11px] ${active ? 'text-teal-100' : 'text-slate-400'}`}
                      >
                        {onCount}/{g.items.length}
                      </span>
                    </button>
                  );
                })
              )}
            </nav>
            <CreateGroupPanel nextOrder={groups.length} />
          </aside>

          <main className="min-h-0 min-w-0">
            {selected ? (
              <GroupDetail key={selected.id} group={selected} />
            ) : (
              <div className="flex h-full min-h-[320px] items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white text-sm text-slate-400">
                Chọn hoặc tạo nhóm để quản lý thuộc tính
              </div>
            )}
          </main>
        </div>
      ) : tab === 'specials' ? (
        <div className="min-h-0 flex-1">
          <SpecialsPanel specials={specials} />
        </div>
      ) : (
        <div className="min-h-0 flex-1">
          <RentalConditionsPanel pairs={rentalPairs} preferences={rentalPreferences} />
        </div>
      )}
    </div>
  );
}
