'use client';

import { useEffect, useState } from 'react';
import { getZoneRoomTypesAction } from '@/app/actions/listing-zones.actions';
import { ZoneForm } from '@/components/dashboard/listings/ListingZonesManager';
import { formatDeposit } from '@/lib/deposit';
import { MAX_ZONES_PER_LISTING, zoneLabel, type ZoneDraft } from '@/lib/listing-zones';
import { formatVnd } from '@/lib/sample-room-listings';

type RoomTypeOption = { id: number; name: string };

const btnCls = 'inline-flex h-9 items-center justify-center rounded-lg px-3 text-sm font-semibold transition';
const primaryBtn = `${btnCls} bg-[#115E59] text-white hover:brightness-110`;
const ghostBtn = `${btnCls} border border-slate-200 bg-white text-slate-700 hover:bg-slate-50`;
const dangerBtn = `${btnCls} border border-rose-200 bg-white text-rose-700 hover:bg-rose-50`;

function nextZoneCode(zones: ZoneDraft[]) {
  const used = new Set(zones.map((z) => z.code));
  return Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i)).find((c) => !used.has(c));
}

/** Kiểm tra theo giới hạn của API — lỗi phải hiện ngay, vì lúc lưu khi rời trang không còn chỗ sửa. */
function validateZone(zone: ZoneDraft, others: ZoneDraft[]): string | null {
  if (!/^[A-Z0-9]{1,10}$/.test(zone.code)) return 'Mã khu chỉ gồm chữ và số, tối đa 10 ký tự.';
  if (others.some((z) => z.code === zone.code)) return `Khu ${zone.code} đã tồn tại.`;
  if (zone.area != null && !(zone.area >= 0 && zone.area <= 9999)) return 'Diện tích phải từ 0 đến 9999 m².';
  const rooms = zone.generate;
  if (rooms) {
    if (!Number.isInteger(rooms.count)) return 'Số phòng tạo nhanh phải là số nguyên.';
    if (!Number.isInteger(rooms.start) || rooms.start < 0 || rooms.start > 99999) {
      return 'Số bắt đầu phải là số nguyên từ 0 đến 99999.';
    }
    if (rooms.floor != null && (!Number.isInteger(rooms.floor) || rooms.floor < -5 || rooms.floor > 200)) {
      return 'Tầng phải là số nguyên từ -5 đến 200.';
    }
  }
  return null;
}

/**
 * Khu & phòng của tin CHƯA lưu: chỉ giữ trên form (không gọi API ghi nào),
 * được tạo cùng lúc với tin khi gửi / lưu nháp / rời trang.
 */
export function ListingZonesDraftEditor({
  zones,
  onChange,
  listingImages,
}: {
  zones: ZoneDraft[];
  onChange: (zones: ZoneDraft[]) => void;
  listingImages: string[];
}) {
  const [roomTypes, setRoomTypes] = useState<RoomTypeOption[]>([]);
  /** 'new' = đang thêm khu; mã khu = đang sửa khu đó */
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void getZoneRoomTypesAction().then((types) => {
      if (!cancelled) setRoomTypes(types);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const open = (target: string | null) => {
    setError(null);
    setEditing(target);
  };

  const renderForm = (current?: ZoneDraft) => {
    const others = zones.filter((z) => z !== current);
    return (
      <ZoneForm
        key={current?.code ?? 'new'}
        zone={
          current
            ? { ...current, id: current.code, roomType: null, sortOrder: 0, totalRooms: 0, vacantRooms: 0 }
            : undefined
        }
        initialRooms={current?.generate}
        roomTypes={roomTypes}
        listingImages={listingImages}
        withRoomGenerator
        pending={false}
        submitLabel={current ? 'Lưu khu' : 'Thêm khu'}
        onCancel={() => open(null)}
        onSubmit={(input, generate) => {
          const zone: ZoneDraft = {
            ...input,
            code: input.code ?? current?.code ?? nextZoneCode(others) ?? '',
            ...(generate ? { generate } : {}),
          };
          const problem = validateZone(zone, others);
          if (problem) {
            setError(problem);
            return;
          }
          onChange(current ? zones.map((z) => (z === current ? zone : z)) : [...zones, zone]);
          open(null);
        }}
      />
    );
  };

  return (
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div>
        <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">Khu & phòng</h2>
        <p className="mt-1 text-sm text-slate-600">
          Mỗi khu có giá / loại phòng riêng. Khu được giữ trên form và lưu cùng tin khi bạn gửi tin hoặc rời
          trang. Đổi tình trạng từng phòng dùng được sau khi tin đã lưu.
        </p>
      </div>

      <button
        type="button"
        className={primaryBtn}
        disabled={zones.length >= MAX_ZONES_PER_LISTING}
        onClick={() => open(editing === 'new' ? null : 'new')}
      >
        {editing === 'new' ? 'Đóng' : '+ Thêm khu'}
      </button>

      {error ? (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>
      ) : null}

      {editing === 'new' ? renderForm() : null}

      {zones.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-300 px-3 py-6 text-center text-sm text-slate-500">
          Chưa có khu nào. Bấm &quot;Thêm khu&quot; để tạo khu A và dãy phòng.
        </p>
      ) : null}

      <div className="space-y-3">
        {zones.map((zone) => (
          <div key={zone.code} className="rounded-xl border border-slate-200 p-3.5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-semibold text-slate-900">{zoneLabel(zone)}</p>
                <p className="text-sm text-slate-600">
                  {[
                    roomTypes.find((rt) => rt.id === zone.roomTypeId)?.name,
                    zone.price != null ? `${formatVnd(zone.price)}/tháng` : null,
                    zone.area != null ? `${zone.area} m²` : null,
                    zone.deposit != null || zone.depositMonths != null
                      ? `cọc ${formatDeposit(zone, zone.price, formatVnd)}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(' · ') || 'Chưa nhập giá / loại phòng'}
                </p>
                <p className="text-xs text-slate-500">
                  {zone.generate
                    ? `${zone.generate.count} phòng: ${zone.code}${zone.generate.start} → ${zone.code}${
                        zone.generate.start + zone.generate.count - 1
                      }`
                    : 'Chưa có phòng'}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  className={ghostBtn}
                  onClick={() => open(editing === zone.code ? null : zone.code)}
                >
                  Sửa
                </button>
                <button
                  type="button"
                  className={dangerBtn}
                  onClick={() => {
                    if (!window.confirm(`Xoá ${zoneLabel(zone)}?`)) return;
                    open(null);
                    onChange(zones.filter((z) => z !== zone));
                  }}
                >
                  Xoá
                </button>
              </div>
            </div>
            {editing === zone.code ? <div className="mt-3">{renderForm(zone)}</div> : null}
          </div>
        ))}
      </div>
    </section>
  );
}
