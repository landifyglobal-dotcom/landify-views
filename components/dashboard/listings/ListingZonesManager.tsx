'use client';

import { useEffect, useMemo, useState, useTransition } from 'react';
import {
  addRoomsAction,
  createZoneAction,
  getListingZonesAction,
  getZoneRoomTypesAction,
  removeRoomAction,
  removeZoneAction,
  setRoomsStatusAction,
  updateRoomAction,
  updateZoneAction,
  updateZoneSettingsAction,
  type ListingZonesState,
  type ZoneActionResult,
} from '@/app/actions/listing-zones.actions';
import {
  ROOM_STATUS_META,
  ROOM_STATUS_ORDER,
  zoneLabel,
  type ListingRoomItem,
  type ListingRoomStatus,
  type ListingZoneItem,
} from '@/lib/listing-zones';
import { formatVnd } from '@/lib/sample-room-listings';
import { ListingDepositInput, type DepositChange } from '@/components/dashboard/listings/ListingDepositInput';
import { formatDeposit, parseVnd } from '@/lib/deposit';

type RoomTypeOption = { id: number; name: string };

const inputCls =
  'h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-800 outline-none focus:border-[#0F766E] focus:ring-1 focus:ring-[#0F766E]/30';
const btnCls =
  'inline-flex h-9 items-center justify-center rounded-lg px-3 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50';
const primaryBtn = `${btnCls} bg-[#115E59] text-white hover:brightness-110`;
const ghostBtn = `${btnCls} border border-slate-200 bg-white text-slate-700 hover:bg-slate-50`;
const fieldCls = 'text-xs font-semibold text-slate-600';
/** Các ô nằm chung 1 hàng, hẹp thì tự xuống dòng */
const rowCls = 'flex flex-wrap items-end gap-2';
const dangerBtn = `${btnCls} border border-rose-200 bg-white text-rose-700 hover:bg-rose-50`;

/** Ô tiền có chữ nhưng không đọc được — chặn lưu thay vì âm thầm bỏ trống */
function isBadMoney(value: string) {
  return Boolean(value.trim()) && parseVnd(value) == null;
}

/** Diện tích: nhận cả "20,5" */
function toNum(value: string): number | null {
  const n = Number(String(value).replace(',', '.').replace(/[^\d.]/g, ''));
  return value.trim() && Number.isFinite(n) ? n : null;
}

function formatUpdatedAt(iso: string | null) {
  if (!iso) return null;
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return null;
  return d.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
}

/**
 * Quản lý cơ sở nhiều khu (A, B, C...) và tình trạng từng phòng.
 * - Bấm vào phòng: đổi nhanh Trống ↔ Có người ở.
 * - "Chọn nhiều": chọn nhiều phòng rồi đổi trạng thái một lần; chọn 1 phòng để sửa / xoá.
 */
export function ListingZonesManager({
  listingId,
  listingImages,
  posterTypeLabel,
  embedded = false,
  onStateChange,
}: {
  listingId: string;
  listingImages: string[];
  posterTypeLabel: string;
  /**
   * Nhúng trong form đăng tin: người dùng đã chọn "Cơ sở nhiều khu" ở bước 1
   * → tự bật chế độ nhiều khu cho bản nháp, ẩn ô bật/tắt.
   */
  embedded?: boolean;
  /** Báo trạng thái (số khu / phòng) cho form cha — vd. chặn gửi tin khi chưa có khu */
  onStateChange?: (state: ListingZonesState) => void;
}) {
  const [state, setState] = useState<ListingZonesState | null>(null);
  const [roomTypes, setRoomTypes] = useState<RoomTypeOption[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [showAddZone, setShowAddZone] = useState(false);
  const [editingZoneId, setEditingZoneId] = useState<string | null>(null);
  const [addingRoomsZoneId, setAddingRoomsZoneId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void Promise.all([getListingZonesAction(listingId), getZoneRoomTypesAction()]).then(
      ([res, types]) => {
        if (cancelled) return;
        setRoomTypes(types);
        if (res.ok) setState(res.state);
        else setError(res.error);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [listingId]);

  const run = (task: () => Promise<ZoneActionResult>, after?: () => void) => {
    setError(null);
    startTransition(async () => {
      const res = await task();
      if (res.ok) {
        setState(res.state);
        setNotice(res.message ?? null);
        if (res.message) window.setTimeout(() => setNotice(null), 2200);
        after?.();
      } else {
        setError(res.error);
      }
    });
  };

  useEffect(() => {
    if (state) onStateChange?.(state);
  }, [state, onStateChange]);

  // Form đăng tin: tự bật nhiều khu cho bản nháp (một lần)
  const [autoEnabled, setAutoEnabled] = useState(false);
  useEffect(() => {
    if (!embedded || autoEnabled || !state) return;
    if (!state.isMultiZone && state.canUseMultiZone) {
      setAutoEnabled(true);
      run(() => updateZoneSettingsAction(listingId, { isMultiZone: true }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [embedded, autoEnabled, state, listingId]);

  const roomsById = useMemo(() => {
    const map = new Map<string, ListingRoomItem>();
    for (const zone of state?.zones ?? []) for (const room of zone.rooms ?? []) map.set(room.id, room);
    return map;
  }, [state]);

  // Bỏ chọn các phòng không còn tồn tại sau khi tải lại
  useEffect(() => {
    setSelected((prev) => {
      const next = new Set([...prev].filter((id) => roomsById.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [roomsById]);

  if (!state) {
    return (
      <section id="khu-phong" className="scroll-mt-20 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">Khu & phòng</h2>
        <p className="mt-2 text-sm text-slate-500">{error ?? 'Đang tải...'}</p>
      </section>
    );
  }

  const onRoomClick = (room: ListingRoomItem) => {
    if (selectMode) {
      setSelected((prev) => {
        const next = new Set(prev);
        if (next.has(room.id)) next.delete(room.id);
        else next.add(room.id);
        return next;
      });
      return;
    }
    // Đổi nhanh: trống ↔ có người ở (đang sửa → trống)
    const next: ListingRoomStatus = room.status === 'vacant' ? 'occupied' : 'vacant';
    run(() => setRoomsStatusAction(listingId, [room.id], next));
  };

  const selectedRooms = [...selected].map((id) => roomsById.get(id)).filter(Boolean) as ListingRoomItem[];
  const singleRoom = selectedRooms.length === 1 ? selectedRooms[0] : null;
  const updatedAt = formatUpdatedAt(state.roomsUpdatedAt);

  return (
    <section id="khu-phong" className="scroll-mt-20 space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">Khu & phòng</h2>
          <p className="mt-1 text-sm text-slate-600">
            Một cơ sở (1 điểm trên bản đồ) chia thành nhiều khu, mỗi khu có giá / loại phòng / ảnh riêng.
          </p>
        </div>
        {state.isMultiZone && state.totalRooms ? (
          <div className="text-right">
            <p className="text-lg font-bold text-[#115E59]">
              {state.vacantRooms ?? 0}/{state.totalRooms} phòng trống
            </p>
            {updatedAt ? <p className="text-xs text-slate-500">Cập nhật {updatedAt}</p> : null}
          </div>
        ) : null}
      </div>

      {!state.canUseMultiZone && !state.isMultiZone ? (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Chế độ nhiều khu chỉ dành cho tin của <b>chủ nhà</b> hoặc <b>môi giới</b> (tin này: {posterTypeLabel}).
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-3 rounded-lg bg-slate-50 px-3 py-2.5">
          {embedded ? (
            <span className="text-sm font-semibold text-slate-800">
              {state.isMultiZone ? 'Cơ sở nhiều khu' : 'Đang bật chế độ nhiều khu…'}
            </span>
          ) : (
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-slate-800">
              <input
                type="checkbox"
                className="h-4 w-4 accent-[#115E59]"
                checked={state.isMultiZone}
                disabled={pending}
                onChange={(e) =>
                  run(() => updateZoneSettingsAction(listingId, { isMultiZone: e.target.checked }))
                }
              />
              Cơ sở nhiều khu
            </label>
          )}
          {state.isMultiZone ? (
            <div className="flex items-center gap-2 text-sm">
              <span className="text-slate-500">Hiển thị mặc định:</span>
              <div className="inline-flex overflow-hidden rounded-lg border border-slate-200 bg-white">
                {(['point', 'zone'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    disabled={pending}
                    onClick={() => run(() => updateZoneSettingsAction(listingId, { displayMode: mode }))}
                    className={`px-3 py-1.5 text-sm font-semibold ${
                      state.displayMode === mode ? 'bg-[#115E59] text-white' : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {mode === 'point' ? 'Theo điểm' : 'Theo khu'}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      )}

      {error ? (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>
      ) : null}
      {notice ? (
        <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{notice}</p>
      ) : null}

      {state.isMultiZone ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={primaryBtn} disabled={pending} onClick={() => setShowAddZone((v) => !v)}>
              {showAddZone ? 'Đóng' : '+ Thêm khu'}
            </button>
            {state.zones.some((z) => (z.rooms?.length ?? 0) > 0) ? (
              <button
                type="button"
                className={selectMode ? primaryBtn : ghostBtn}
                onClick={() => {
                  setSelectMode((v) => !v);
                  setSelected(new Set());
                }}
              >
                {selectMode ? 'Xong chọn' : 'Chọn nhiều phòng'}
              </button>
            ) : null}
            <span className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
              {ROOM_STATUS_ORDER.map((s) => (
                <span key={s} className="inline-flex items-center gap-1">
                  <span className={`h-2.5 w-2.5 rounded-full ${ROOM_STATUS_META[s].dot}`} />
                  {ROOM_STATUS_META[s].label}
                </span>
              ))}
            </span>
          </div>
          <p className="text-xs text-slate-500">
            {selectMode
              ? 'Bấm để chọn phòng, rồi đổi trạng thái hàng loạt. Chọn đúng 1 phòng để sửa hoặc xoá.'
              : 'Bấm vào một phòng để đổi nhanh Trống ↔ Có người ở. Đổi tình trạng phòng không cần duyệt lại tin.'}
          </p>

          {showAddZone ? (
            <ZoneForm
              roomTypes={roomTypes}
              listingImages={listingImages}
              withRoomGenerator
              pending={pending}
              submitLabel="Thêm khu"
              onCancel={() => setShowAddZone(false)}
              onSubmit={(input, generate) =>
                run(() => createZoneAction(listingId, { ...input, generate }), () => setShowAddZone(false))
              }
            />
          ) : null}

          {selectMode && selectedRooms.length > 0 ? (
            <div className="sticky top-2 z-10 space-y-2 rounded-lg border border-[#0F766E]/30 bg-white p-3 shadow-md">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-slate-700">Đã chọn {selectedRooms.length} phòng:</span>
                {ROOM_STATUS_ORDER.map((s) => (
                  <button
                    key={s}
                    type="button"
                    className={ghostBtn}
                    disabled={pending}
                    onClick={() => run(() => setRoomsStatusAction(listingId, [...selected], s))}
                  >
                    <span className={`mr-1.5 h-2.5 w-2.5 rounded-full ${ROOM_STATUS_META[s].dot}`} />
                    {ROOM_STATUS_META[s].label}
                  </button>
                ))}
                <button type="button" className={ghostBtn} onClick={() => setSelected(new Set())}>
                  Bỏ chọn
                </button>
              </div>
              {singleRoom ? (
                <RoomEditor
                  key={singleRoom.id}
                  room={singleRoom}
                  pending={pending}
                  onSave={(input) => run(() => updateRoomAction(listingId, singleRoom.id, input))}
                  onRemove={() => {
                    if (!window.confirm(`Xoá phòng ${singleRoom.code}?`)) return;
                    run(() => removeRoomAction(listingId, singleRoom.id), () => setSelected(new Set()));
                  }}
                />
              ) : null}
            </div>
          ) : null}

          {state.zones.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-300 px-3 py-6 text-center text-sm text-slate-500">
              Chưa có khu nào. Bấm &quot;Thêm khu&quot; để tạo khu A và dãy phòng.
            </p>
          ) : null}

          <div className="space-y-3">
            {state.zones.map((zone) => (
              <div
                key={zone.id}
                className={`rounded-xl border p-3.5 ${zone.isActive ? 'border-slate-200' : 'border-dashed border-slate-300 bg-slate-50 opacity-75'}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {zoneLabel(zone)}
                      {!zone.isActive ? <span className="ml-2 text-xs font-medium text-slate-500">(đang ẩn)</span> : null}
                    </p>
                    <p className="text-sm text-slate-600">
                      {[
                        zone.roomType,
                        zone.price != null ? `${formatVnd(zone.price)}/tháng` : null,
                        zone.area != null ? `${zone.area} m²` : null,
                        zone.deposit != null || zone.depositMonths != null
                          ? `cọc ${formatDeposit(zone, zone.price, formatVnd)}`
                          : null,
                      ]
                        .filter(Boolean)
                        .join(' · ') || 'Chưa nhập giá / loại phòng'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-emerald-50 px-2 py-1 text-xs font-bold text-emerald-700">
                      {zone.vacantRooms}/{zone.totalRooms} trống
                    </span>
                    <button
                      type="button"
                      className={ghostBtn}
                      onClick={() => setEditingZoneId(editingZoneId === zone.id ? null : zone.id)}
                    >
                      Sửa
                    </button>
                    <button
                      type="button"
                      className={ghostBtn}
                      onClick={() => setAddingRoomsZoneId(addingRoomsZoneId === zone.id ? null : zone.id)}
                    >
                      + Phòng
                    </button>
                    <button
                      type="button"
                      className={dangerBtn}
                      disabled={pending}
                      onClick={() => {
                        if (!window.confirm(`Xoá ${zoneLabel(zone)} và ${zone.totalRooms} phòng của khu?`)) return;
                        run(() => removeZoneAction(listingId, zone.id));
                      }}
                    >
                      Xoá
                    </button>
                  </div>
                </div>

                {editingZoneId === zone.id ? (
                  <div className="mt-3">
                    <ZoneForm
                      zone={zone}
                      roomTypes={roomTypes}
                      listingImages={listingImages}
                      pending={pending}
                      submitLabel="Lưu khu"
                      onCancel={() => setEditingZoneId(null)}
                      onSubmit={(input) =>
                        run(() => updateZoneAction(listingId, zone.id, input), () => setEditingZoneId(null))
                      }
                    />
                  </div>
                ) : null}

                {addingRoomsZoneId === zone.id ? (
                  <AddRoomsForm
                    zone={zone}
                    pending={pending}
                    onCancel={() => setAddingRoomsZoneId(null)}
                    onSubmit={(input) =>
                      run(() => addRoomsAction(listingId, zone.id, input), () => setAddingRoomsZoneId(null))
                    }
                  />
                ) : null}

                {(zone.rooms?.length ?? 0) > 0 ? (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {zone.rooms!.map((room) => {
                      const meta = ROOM_STATUS_META[room.status];
                      const isSel = selected.has(room.id);
                      return (
                        <button
                          key={room.id}
                          type="button"
                          disabled={pending && !selectMode}
                          onClick={() => onRoomClick(room)}
                          title={`${room.code} · ${meta.label}${room.price != null ? ` · ${formatVnd(room.price)}` : ''}${room.note ? ` · ${room.note}` : ''}`}
                          className={`min-w-[3.5rem] rounded-lg border px-2 py-1.5 text-xs font-bold transition ${meta.chip} ${
                            isSel ? 'ring-2 ring-[#115E59] ring-offset-1' : 'hover:brightness-95'
                          }`}
                        >
                          {room.code}
                          {room.note ? <span className="ml-0.5 text-[10px]">•</span> : null}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-slate-500">Khu chưa có phòng — bấm &quot;+ Phòng&quot; để tạo nhanh.</p>
                )}
              </div>
            ))}
          </div>
        </>
      ) : null}
    </section>
  );
}

export function ZoneForm({
  zone,
  initialRooms,
  roomTypes,
  listingImages,
  withRoomGenerator = false,
  pending,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  zone?: ListingZoneItem;
  /** Dãy phòng tạo nhanh đã nhập trước đó (sửa khu giữ tạm trên form) */
  initialRooms?: { start: number; count: number; floor?: number };
  roomTypes: RoomTypeOption[];
  listingImages: string[];
  withRoomGenerator?: boolean;
  pending: boolean;
  submitLabel: string;
  onSubmit: (
    input: {
      code?: string;
      name: string | null;
      roomTypeId: number | null;
      price: number | null;
      area: number | null;
      deposit: number | null;
      depositMonths: number | null;
      description: string | null;
      images: string[];
      isActive: boolean;
    },
    generate?: { start: number; count: number; floor?: number },
  ) => void;
  onCancel: () => void;
}) {
  const [code, setCode] = useState(zone?.code ?? '');
  const [name, setName] = useState(zone?.name ?? '');
  const [roomTypeId, setRoomTypeId] = useState<string>(zone?.roomTypeId ? String(zone.roomTypeId) : '');
  const [price, setPrice] = useState(zone?.price != null ? String(zone.price) : '');
  const [area, setArea] = useState(zone?.area != null ? String(zone.area) : '');
  const [deposit, setDeposit] = useState<DepositChange>({
    deposit: zone?.deposit ?? null,
    depositMonths: zone?.depositMonths ?? null,
    error: null,
  });
  const [moneyError, setMoneyError] = useState<string | null>(null);
  const [description, setDescription] = useState(zone?.description ?? '');
  const [images, setImages] = useState<string[]>(zone?.images ?? []);
  const [isActive, setIsActive] = useState(zone?.isActive ?? true);
  const [genStart, setGenStart] = useState(String(initialRooms?.start ?? 101));
  const [genCount, setGenCount] = useState(initialRooms ? String(initialRooms.count) : '');
  const [genFloor, setGenFloor] = useState(initialRooms?.floor != null ? String(initialRooms.floor) : '');

  const submit = () => {
    const problem = isBadMoney(price) ? 'Giá thuê không đọc được, ví dụ: 2tr5 hoặc 2500000.' : deposit.error;
    setMoneyError(problem);
    if (problem) return;
    const count = Number(genCount);
    onSubmit(
      {
        ...(code.trim() ? { code: code.trim().toUpperCase() } : {}),
        name: name.trim() || null,
        roomTypeId: roomTypeId ? Number(roomTypeId) : null,
        price: parseVnd(price),
        area: toNum(area),
        deposit: deposit.deposit,
        depositMonths: deposit.depositMonths,
        description: description.trim() || null,
        images,
        isActive,
      },
      withRoomGenerator && count > 0
        ? {
            start: Number(genStart) || 1,
            count: Math.min(200, Math.trunc(count)),
            ...(genFloor.trim() ? { floor: Number(genFloor) } : {}),
          }
        : undefined,
    );
  };

  return (
    <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
      <div className={rowCls}>
        <label className={`${fieldCls} w-20 sm:w-[6.25rem]`}>
          Mã khu
          <input className={inputCls} value={code} maxLength={10} placeholder="Tự cấp" onChange={(e) => setCode(e.target.value)} />
        </label>
        <label className={`${fieldCls} grow-[2] basis-28 sm:basis-[8.75rem]`}>
          Tên khu
          <input className={inputCls} value={name} maxLength={120} placeholder="Tuỳ chọn" onChange={(e) => setName(e.target.value)} />
        </label>
        <label className={`${fieldCls} grow basis-32 sm:basis-40`}>
          Loại phòng
          <select className={inputCls} value={roomTypeId} onChange={(e) => setRoomTypeId(e.target.value)}>
            <option value="">— Chọn —</option>
            {roomTypes.map((rt) => (
              <option key={rt.id} value={rt.id}>
                {rt.name}
              </option>
            ))}
          </select>
        </label>
        <label className={`${fieldCls} grow basis-28 sm:basis-[8.75rem]`}>
          Giá / tháng (đ)
          <input className={inputCls} value={price} placeholder="VD: 2tr5" onChange={(e) => setPrice(e.target.value)} />
        </label>
        <label className={`${fieldCls} w-20 sm:w-[6.25rem] max-sm:grow`}>
          DT (m²)
          <input className={inputCls} inputMode="decimal" value={area} placeholder="20" onChange={(e) => setArea(e.target.value)} />
        </label>
      </div>

      <div className={rowCls}>
        <div className={`${fieldCls} grow-[2] basis-60 sm:basis-[18.75rem] sm:max-w-md`}>
          <ListingDepositInput
            label="Tiền cọc"
            defaultAmount={zone?.deposit}
            defaultMonths={zone?.depositMonths}
            price={parseVnd(price)}
            className={inputCls}
            onChange={setDeposit}
          />
        </div>
        {withRoomGenerator ? (
          <>
            <label className={`${fieldCls} w-24 sm:w-[7.5rem]`}>
              Số phòng
              <input className={inputCls} inputMode="numeric" value={genCount} placeholder="VD: 10" onChange={(e) => setGenCount(e.target.value)} />
            </label>
            <label className={`${fieldCls} w-24 sm:w-[7.5rem]`}>
              Bắt đầu từ
              <input className={inputCls} inputMode="numeric" value={genStart} onChange={(e) => setGenStart(e.target.value)} />
            </label>
            <label className={`${fieldCls} w-20 sm:w-[6.25rem] max-sm:grow`}>
              Tầng
              <input className={inputCls} inputMode="numeric" value={genFloor} onChange={(e) => setGenFloor(e.target.value)} />
            </label>
          </>
        ) : null}
        <label className={`${fieldCls} grow basis-32`}>
          Mô tả riêng
          <input className={inputCls} value={description} maxLength={5000} placeholder="Tuỳ chọn" onChange={(e) => setDescription(e.target.value)} />
        </label>
        {withRoomGenerator ? null : (
          <label className="inline-flex h-9 items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" className="h-4 w-4 accent-[#115E59]" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
            Hiển thị công khai
          </label>
        )}
      </div>

      {listingImages.length > 0 ? (
        <div>
          <p className="text-xs font-semibold text-slate-600">
            Ảnh của khu <span className="font-normal text-slate-500">(chọn từ ảnh của tin; không chọn → dùng ảnh chung)</span>
          </p>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {listingImages.map((url) => {
              const on = images.includes(url);
              return (
                <button
                  key={url}
                  type="button"
                  onClick={() => setImages((prev) => (on ? prev.filter((u) => u !== url) : [...prev, url]))}
                  className={`relative h-14 w-20 overflow-hidden rounded-md border-2 ${on ? 'border-[#115E59]' : 'border-transparent opacity-70'}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt="" className="h-full w-full object-cover" />
                  {on ? <span className="absolute right-0.5 top-0.5 rounded bg-[#115E59] px-1 text-[10px] font-bold text-white">✓</span> : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {moneyError ? <p className="text-xs font-medium text-rose-600">{moneyError}</p> : null}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={primaryBtn} disabled={pending} onClick={submit}>
          {pending ? 'Đang lưu...' : submitLabel}
        </button>
        <button type="button" className={ghostBtn} onClick={onCancel}>
          Huỷ
        </button>
        <p className="text-xs text-slate-500">
          {withRoomGenerator && Number(genCount) >= 1
            ? `Tạo ${Math.min(200, Math.trunc(Number(genCount)))} phòng, đánh số ${code.trim().toUpperCase()}${
                Number(genStart) || 1
              } → ${code.trim().toUpperCase()}${
                (Number(genStart) || 1) + Math.min(200, Math.trunc(Number(genCount))) - 1
              }${code.trim() ? '' : ' (thêm mã khu phía trước)'}, trạng thái Trống. `
            : ''}
          {listingImages.length === 0 ? 'Ảnh riêng của khu chọn được sau khi tin đã có ảnh.' : ''}
        </p>
      </div>
    </div>
  );
}

function AddRoomsForm({
  zone,
  pending,
  onSubmit,
  onCancel,
}: {
  zone: ListingZoneItem;
  pending: boolean;
  onSubmit: (input: { codes?: string[]; generate?: { prefix: string; start: number; count: number; floor?: number } }) => void;
  onCancel: () => void;
}) {
  const [prefix, setPrefix] = useState(zone.code);
  const [start, setStart] = useState(() => {
    const nums = (zone.rooms ?? []).map((r) => Number(r.code.replace(/^\D+/, ''))).filter(Number.isFinite);
    return String(nums.length ? Math.max(...nums) + 1 : 101);
  });
  const [count, setCount] = useState('');
  const [floor, setFloor] = useState('');
  const [codes, setCodes] = useState('');

  const submit = () => {
    const list = codes
      .split(/[,\s]+/)
      .map((c) => c.trim())
      .filter(Boolean);
    const n = Math.trunc(Number(count));
    onSubmit({
      ...(list.length ? { codes: list } : {}),
      ...(n > 0
        ? {
            generate: {
              prefix: prefix.trim(),
              start: Number(start) || 1,
              count: Math.min(200, n),
              ...(floor.trim() ? { floor: Number(floor) } : {}),
            },
          }
        : {}),
    });
  };

  return (
    <div className={`${rowCls} mt-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3`}>
      <label className={`${fieldCls} w-20 sm:w-[6.25rem]`}>
        Tiền tố
        <input className={inputCls} value={prefix} maxLength={10} onChange={(e) => setPrefix(e.target.value)} />
      </label>
      <label className={`${fieldCls} w-24 sm:w-[7.5rem]`}>
        Bắt đầu từ
        <input className={inputCls} inputMode="numeric" value={start} onChange={(e) => setStart(e.target.value)} />
      </label>
      <label className={`${fieldCls} w-24 sm:w-[7.5rem]`}>
        Số phòng
        <input className={inputCls} inputMode="numeric" value={count} placeholder="VD: 5" onChange={(e) => setCount(e.target.value)} />
      </label>
      <label className={`${fieldCls} w-20 sm:w-[6.25rem]`}>
        Tầng
        <input className={inputCls} inputMode="numeric" value={floor} onChange={(e) => setFloor(e.target.value)} />
      </label>
      <label className={`${fieldCls} grow basis-48`}>
        Hoặc nhập mã phòng
        <input className={inputCls} value={codes} placeholder="A201, A202, A203" onChange={(e) => setCodes(e.target.value)} />
      </label>
      <button type="button" className={primaryBtn} disabled={pending} onClick={submit}>
        Thêm phòng
      </button>
      <button type="button" className={ghostBtn} onClick={onCancel}>
        Huỷ
      </button>
    </div>
  );
}

function RoomEditor({
  room,
  pending,
  onSave,
  onRemove,
}: {
  room: ListingRoomItem;
  pending: boolean;
  onSave: (input: { code: string; floor: number | null; price: number | null; note: string | null }) => void;
  onRemove: () => void;
}) {
  const [code, setCode] = useState(room.code);
  const [floor, setFloor] = useState(room.floor != null ? String(room.floor) : '');
  const [price, setPrice] = useState(room.price != null ? String(room.price) : '');
  const [note, setNote] = useState(room.note ?? '');

  return (
    <div className="grid gap-2 border-t border-slate-100 pt-2 sm:grid-cols-[1fr_0.7fr_1fr_2fr_auto]">
      <label className="text-xs font-semibold text-slate-600">
        Mã phòng
        <input className={inputCls} value={code} maxLength={20} onChange={(e) => setCode(e.target.value)} />
      </label>
      <label className="text-xs font-semibold text-slate-600">
        Tầng
        <input className={inputCls} inputMode="numeric" value={floor} onChange={(e) => setFloor(e.target.value)} />
      </label>
      <label className="text-xs font-semibold text-slate-600">
        Giá riêng (đ)
        <input className={inputCls} inputMode="numeric" value={price} placeholder="Theo giá khu" onChange={(e) => setPrice(e.target.value)} />
      </label>
      <label className="text-xs font-semibold text-slate-600">
        Ghi chú nội bộ (không công khai)
        <input className={inputCls} value={note} maxLength={255} placeholder="VD: hết hạn HĐ 12/2026" onChange={(e) => setNote(e.target.value)} />
      </label>
      <div className="flex items-end gap-2">
        <button
          type="button"
          className={primaryBtn}
          disabled={pending || !code.trim() || isBadMoney(price)}
          onClick={() =>
            onSave({
              code: code.trim().toUpperCase(),
              floor: floor.trim() ? Number(floor) : null,
              price: parseVnd(price),
              note: note.trim() || null,
            })
          }
        >
          Lưu
        </button>
        <button type="button" className={dangerBtn} disabled={pending} onClick={onRemove}>
          Xoá
        </button>
      </div>
    </div>
  );
}
