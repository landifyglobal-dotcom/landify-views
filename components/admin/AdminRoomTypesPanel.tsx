'use client';

import {
  createRoomTypeAction,
  deleteRoomTypeAction,
  updateRoomTypeAction,
  type NestRoomType,
  type RoomTypeFormState,
} from '@/app/actions/admin-room-types.actions';
import { NotificationBanner, ToastNotification } from '@/components/ui/NotificationToast';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, useTransition } from 'react';

const INITIAL: RoomTypeFormState = { error: null, message: null };

const inputClass =
  'h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-100';

export function AdminRoomTypesPanel({ roomTypes }: { roomTypes: NestRoomType[] }) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<number | null>(roomTypes[0]?.id ?? null);
  const [createState, setCreateState] = useState<RoomTypeFormState>(INITIAL);
  const [editState, setEditState] = useState<RoomTypeFormState>(INITIAL);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!roomTypes.some((item) => item.id === selectedId)) {
      setSelectedId(roomTypes[0]?.id ?? null);
    }
  }, [roomTypes, selectedId]);

  const selected = useMemo(
    () => roomTypes.find((item) => item.id === selectedId) ?? null,
    [roomTypes, selectedId],
  );
  const activeCount = roomTypes.filter((item) => item.isActive).length;

  const refresh = () => router.refresh();

  return (
    <div className="flex h-full min-h-[calc(100vh-7rem)] flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Loại phòng</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Catalog dùng trong form đăng tin · đồng bộ API Nest
          </p>
        </div>
        <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600">
          <span>
            <strong className="text-slate-900">{roomTypes.length}</strong> loại
          </span>
          <span className="text-slate-300">|</span>
          <span>
            <strong className="text-slate-900">{activeCount}</strong> đang bật
          </span>
        </div>
      </header>

      <NotificationBanner message={createState.error || editState.error} tone="error" />
      <ToastNotification
        message={createState.message || editState.message}
        tone="success"
        title="Loại phòng"
      />

      <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-3 py-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Danh sách
          </div>
          <ul className="min-h-0 flex-1 overflow-y-auto p-2">
            {roomTypes.length === 0 ? (
              <li className="px-2 py-6 text-center text-sm text-slate-500">Chưa có loại phòng.</li>
            ) : (
              roomTypes.map((item) => {
                const active = item.id === selectedId;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(item.id);
                        setEditState(INITIAL);
                      }}
                      className={[
                        'flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-left text-sm transition',
                        active
                          ? 'bg-teal-700 text-white'
                          : 'text-slate-700 hover:bg-slate-50',
                      ].join(' ')}
                    >
                      <span className="truncate font-medium">{item.name}</span>
                      <span
                        className={[
                          'shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold',
                          active
                            ? item.isActive
                              ? 'bg-white/20 text-white'
                              : 'bg-white/10 text-white/80'
                            : item.isActive
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-500',
                        ].join(' ')}
                      >
                        {item.isActive ? 'Bật' : 'Tắt'}
                      </span>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </aside>

        <div className="space-y-4">
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-sm font-semibold text-slate-900">Thêm loại phòng</h2>
            <form
              className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr_auto_auto]"
              action={(formData) => {
                startTransition(async () => {
                  setCreateState(await createRoomTypeAction(INITIAL, formData));
                  refresh();
                });
              }}
            >
              <input
                name="name"
                required
                placeholder="Tên loại (vd: Studio)"
                className={inputClass}
              />
              <input
                name="description"
                placeholder="Mô tả ngắn (tuỳ chọn)"
                className={inputClass}
              />
              <label className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm text-slate-700">
                <input name="isActive" type="checkbox" defaultChecked value="true" />
                Bật
              </label>
              <button
                type="submit"
                disabled={pending}
                className="h-10 rounded-lg bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                {pending ? '…' : 'Thêm'}
              </button>
            </form>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-sm font-semibold text-slate-900">Chi tiết / chỉnh sửa</h2>
            {!selected ? (
              <p className="mt-3 text-sm text-slate-500">Chọn một loại phòng bên trái.</p>
            ) : (
              <form
                key={selected.id}
                className="mt-3 space-y-3"
                action={(formData) => {
                  startTransition(async () => {
                    setEditState(await updateRoomTypeAction(INITIAL, formData));
                    refresh();
                  });
                }}
              >
                <input type="hidden" name="id" value={selected.id} />
                <label className="block space-y-1.5 text-sm">
                  <span className="font-medium text-slate-700">Tên loại phòng</span>
                  <input
                    name="name"
                    required
                    defaultValue={selected.name}
                    className={inputClass}
                  />
                </label>
                <label className="block space-y-1.5 text-sm">
                  <span className="font-medium text-slate-700">Mô tả</span>
                  <input
                    name="description"
                    defaultValue={selected.description ?? ''}
                    className={inputClass}
                  />
                </label>
                <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                  <input
                    name="isActive"
                    type="checkbox"
                    value="true"
                    defaultChecked={selected.isActive}
                  />
                  Đang bật (hiển thị trên form đăng tin)
                </label>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={pending}
                    className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    {pending ? '…' : 'Lưu thay đổi'}
                  </button>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => {
                      if (
                        !confirm(
                          `Xóa loại phòng “${selected.name}”? Chỉ xóa được khi chưa có tin đăng gắn loại này.`,
                        )
                      ) {
                        return;
                      }
                      const fd = new FormData();
                      fd.set('id', String(selected.id));
                      startTransition(async () => {
                        setEditState(await deleteRoomTypeAction(fd));
                        refresh();
                      });
                    }}
                    className="rounded-lg border border-rose-300 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                  >
                    Xóa
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
