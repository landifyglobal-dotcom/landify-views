'use client';

import { useState } from 'react';
import { FieldLabel, formHintCls, formInputCls, WithUnit } from '@/components/dashboard/listings/form-styles';
import { DecimalInput } from '@/components/dashboard/listings/DecimalInput';

const nf = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });

/** "3,5" / "3.5" → 3.5; rỗng / không hợp lệ → null */
function parseNum(raw: string): number | null {
  const n = Number(String(raw).trim().replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : null;
}

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

/** Hiển thị số tự tính theo kiểu Việt Nam: 15.51 → "15,51" (DecimalInput nhận cả 2 dấu) */
function toVi(n: number) {
  return String(n).replace('.', ',');
}

function product(l: string, w: string): number | null {
  const a = parseNum(l);
  const b = parseNum(w);
  return a != null && b != null ? round2(a * b) : null;
}

/**
 * Kích thước & diện tích (tin phòng lẻ):
 * - Chiều dài, chiều rộng (m) — không bắt buộc.
 * - Diện tích phòng (m², không bắt buộc) — MẶC ĐỊNH = dài × rộng, người đăng được chỉnh (vd. phòng không vuông).
 *   Tự cập nhật theo dài × rộng cho tới khi sửa tay; xoá trống → tự tính lại.
 * - Diện tích sử dụng (m², BẮT BUỘC) — field `area` dùng cho lọc / hiển thị. Mặc định theo diện tích phòng
 *   cho tới khi sửa tay (có thể lớn hơn khi có gác lửng).
 *
 * Ô số dùng DecimalInput (nhận "3,5" và "3.5"): <input type="number"> ở trình duyệt khác locale coi dấu phẩy là sai
 * định dạng → chặn "Tiếp tục"; step 0.1 cũng chặn giá trị tự tính 2 chữ số lẻ (vd. 15,51).
 */
export function ListingAreaFields({
  initialArea,
  initialLength,
  initialWidth,
  initialRoomArea,
  required,
  disabled = false,
  className = '',
}: {
  initialArea?: number | null;
  initialLength?: number | null;
  initialWidth?: number | null;
  initialRoomArea?: number | null;
  required: boolean;
  disabled?: boolean;
  className?: string;
}) {
  const initL = Number(initialLength) || 0;
  const initW = Number(initialWidth) || 0;
  const initProduct = initL > 0 && initW > 0 ? round2(initL * initW) : null;
  const initRoom = Number(initialRoomArea) > 0 ? Number(initialRoomArea) : initProduct;
  const initUsable = Number(initialArea) > 0 ? Number(initialArea) : null;

  const [length, setLength] = useState(() => (initL > 0 ? toVi(initL) : ''));
  const [width, setWidth] = useState(() => (initW > 0 ? toVi(initW) : ''));
  const [room, setRoom] = useState(() => (initRoom != null ? toVi(initRoom) : ''));
  const [usable, setUsable] = useState(() => (initUsable != null ? toVi(initUsable) : ''));
  // Đã chỉnh tay (khác giá trị tự tính) → không ghi đè
  const [roomTouched, setRoomTouched] = useState(() => initRoom != null && initRoom !== initProduct);
  const [usableTouched, setUsableTouched] = useState(() => initUsable != null && initUsable !== initRoom);

  const computed = product(length, width);
  const roomNum = parseNum(room);
  const usableNum = parseNum(usable);
  const roomEdited = roomTouched && computed != null && roomNum != null && roomNum !== computed;
  const usableBelowRoom = roomNum != null && usableNum != null && usableNum < roomNum;

  /** Diện tích phòng đổi → kéo theo diện tích sử dụng nếu chưa sửa tay */
  const followUsable = (nextRoom: number | null) => {
    if (!usableTouched && nextRoom != null) setUsable(toVi(nextRoom));
  };

  /** Đổi dài / rộng → cập nhật diện tích phòng (nếu chưa sửa tay) → diện tích sử dụng */
  const onDimension = (nextL: string, nextW: string) => {
    if (roomTouched) return;
    const p = product(nextL, nextW);
    if (p != null) {
      setRoom(toVi(p));
      followUsable(p);
    }
  };

  const numInput = (opts: {
    name: 'roomLength' | 'roomWidth' | 'roomArea' | 'area';
    unit: string;
    value: string;
    onChange: (v: string) => void;
    onBlur?: () => void;
    min: number;
    max?: number;
    placeholder: string;
    isRequired?: boolean;
    extraCls?: string;
  }) => (
    <WithUnit unit={opts.unit}>
      {/* Nhận cả "3,5" lẫn "3.5"; gửi giá trị chuẩn hoá qua input hidden cùng name */}
      <DecimalInput
        name={opts.name}
        min={opts.min}
        max={opts.max}
        required={opts.isRequired}
        disabled={disabled}
        value={opts.value}
        onChange={opts.onChange}
        onBlur={opts.onBlur}
        placeholder={opts.placeholder}
        className={`${formInputCls} ${opts.unit === 'm' ? 'pr-7' : 'pr-9'} tabular-nums ${opts.extraCls ?? ''}`}
      />
    </WithUnit>
  );

  return (
    <div className={`rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 ${className}`}>
      <div className="grid grid-cols-2 gap-x-3 gap-y-2.5 lg:grid-cols-4">
        <label className="block min-w-0 space-y-1">
          <FieldLabel>Chiều dài</FieldLabel>
          {numInput({
            name: 'roomLength',
            unit: 'm',
            value: length,
            min: 0.1,
            max: 200,
            placeholder: 'Không bắt buộc',
            onChange: (v) => {
              setLength(v);
              onDimension(v, width);
            },
          })}
        </label>

        <label className="block min-w-0 space-y-1">
          <FieldLabel>Chiều rộng</FieldLabel>
          {numInput({
            name: 'roomWidth',
            unit: 'm',
            value: width,
            min: 0.1,
            max: 200,
            placeholder: 'Không bắt buộc',
            onChange: (v) => {
              setWidth(v);
              onDimension(length, v);
            },
          })}
        </label>

        <label className="block min-w-0 space-y-1">
          <span className="flex items-baseline justify-between gap-1">
            <FieldLabel>Diện tích phòng</FieldLabel>
            {roomEdited ? (
              <button
                type="button"
                onClick={() => {
                  setRoom(toVi(computed!));
                  setRoomTouched(false);
                  followUsable(computed);
                }}
                className="text-[11px] font-semibold text-teal-700 hover:underline"
                title={`Dùng lại dài × rộng = ${nf.format(computed!)} m²`}
              >
                = dài × rộng
              </button>
            ) : null}
          </span>
          {numInput({
            name: 'roomArea',
            unit: 'm²',
            value: room,
            min: 0.1,
            placeholder: computed != null ? nf.format(computed) : 'Dài × rộng',
            extraCls: roomEdited ? 'border-teal-400' : '',
            onChange: (v) => {
              setRoom(v);
              setRoomTouched(v.trim() !== '');
              followUsable(parseNum(v));
            },
            onBlur: () => {
              // Xoá trống → tự tính lại theo dài × rộng
              if (room.trim() === '' && computed != null) {
                setRoom(toVi(computed));
                setRoomTouched(false);
                followUsable(computed);
              }
            },
          })}
        </label>

        <label className="block min-w-0 space-y-1">
          <FieldLabel required>Diện tích sử dụng</FieldLabel>
          {numInput({
            name: 'area',
            unit: 'm²',
            value: usable,
            min: 1,
            placeholder: '22',
            isRequired: required,
            extraCls: usableBelowRoom ? 'border-amber-400' : '',
            onChange: (v) => {
              setUsable(v);
              setUsableTouched(v.trim() !== '');
            },
            onBlur: () => {
              // Xoá trống → lấy theo diện tích phòng
              if (usable.trim() === '' && roomNum != null) {
                setUsable(toVi(roomNum));
                setUsableTouched(false);
              }
            },
          })}
        </label>
      </div>

      <p className={`mt-1.5 ${usableBelowRoom ? 'block text-[11px] text-amber-700' : formHintCls}`}>
        {usableBelowRoom
          ? 'Diện tích sử dụng đang nhỏ hơn diện tích phòng — kiểm tra lại.'
          : roomEdited
            ? `Diện tích phòng đã chỉnh tay (dài × rộng = ${nf.format(computed!)} m²).`
            : 'Diện tích phòng mặc định = dài × rộng, có thể chỉnh. Diện tích sử dụng gồm cả gác lửng (nếu có) và là số hiển thị trên tin.'}
      </p>
    </div>
  );
}
