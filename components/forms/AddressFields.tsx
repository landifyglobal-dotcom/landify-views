'use client';

import { cn } from '@/lib/cn';
import { useEffect, useState } from 'react';

export type AddressValue = {
  /** Tỉnh/thành — địa giới mới 2 cấp (location-data/new) */
  provinceId: string;
  /** Phường/xã — địa giới mới 2 cấp */
  wardId: string;
  addressDetail: string;
};

type Option = { id: string; name: string };

const defaultInputClass =
  'h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-100 disabled:cursor-not-allowed disabled:bg-slate-100';
const defaultLabelClass = 'mb-1 block text-xs font-semibold text-slate-700';

/** /api/location-data → [{ id, name }] (địa giới mới), sắp theo tên */
async function fetchLocations(type: 'province' | 'ward', parentId = ''): Promise<Option[]> {
  const qs = new URLSearchParams({ mode: 'new', type });
  if (parentId) qs.set('parentId', parentId);
  try {
    const res = await fetch(`/api/location-data?${qs.toString()}`);
    if (!res.ok) return [];
    const json = (await res.json()) as { data?: Array<Record<string, unknown>> };
    const rows = Array.isArray(json?.data) ? json.data : [];
    return rows
      .map((r) =>
        type === 'province'
          ? { id: String(r.provinceid ?? ''), name: String(r.name ?? '') }
          : { id: String(r.wardid ?? ''), name: String(r.fullname ?? r.name ?? '') },
      )
      .filter((r) => r.id && r.name)
      .sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  } catch {
    return [];
  }
}

function SelectChevron() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

/**
 * Địa chỉ 2 cấp: Tỉnh/Thành phố → Phường/Xã (không còn Quận/Huyện) + địa chỉ chi tiết.
 * Component điều khiển (controlled): giá trị nằm ở cha, đổi tỉnh thì xoá phường.
 */
export function AddressFields({
  value,
  onChange,
  required = false,
  idPrefix = 'address',
  inputClass = defaultInputClass,
  labelClass = defaultLabelClass,
  onNamesChange,
  detailLabel = 'Địa chỉ chi tiết',
  detailPlaceholder = 'Nhập địa chỉ chi tiết (số nhà, đường, hẻm…)',
  detailHint,
}: {
  value: AddressValue;
  onChange: (next: AddressValue) => void;
  required?: boolean;
  idPrefix?: string;
  inputClass?: string;
  labelClass?: string;
  /** Tên tỉnh / phường đang chọn (vd. để xem trước khu vực) */
  onNamesChange?: (names: { province: string | null; ward: string | null }) => void;
  /** Tuỳ biến ô địa chỉ chi tiết (mặc định: "Địa chỉ chi tiết") */
  detailLabel?: string;
  detailPlaceholder?: string;
  detailHint?: string;
}) {
  const [provinces, setProvinces] = useState<Option[]>([]);
  const [wards, setWards] = useState<Option[]>([]);
  const [loadingWards, setLoadingWards] = useState(false);

  useEffect(() => {
    let alive = true;
    void fetchLocations('province').then((rows) => {
      if (alive) setProvinces(rows);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!value.provinceId) {
      setWards([]);
      return;
    }
    let alive = true;
    setLoadingWards(true);
    void fetchLocations('ward', value.provinceId)
      .then((rows) => {
        if (alive) setWards(rows);
      })
      .finally(() => {
        if (alive) setLoadingWards(false);
      });
    return () => {
      alive = false;
    };
  }, [value.provinceId]);

  const provinceName = provinces.find((p) => p.id === value.provinceId)?.name ?? null;
  const wardName = wards.find((w) => w.id === value.wardId)?.name ?? null;
  useEffect(() => {
    onNamesChange?.({ province: provinceName, ward: wardName });
  }, [provinceName, wardName, onNamesChange]);

  const req = required ? <span className="text-rose-600"> *</span> : null;

  return (
    <div className="grid gap-x-4 gap-y-3 md:grid-cols-2">
      <div>
        <label htmlFor={`${idPrefix}-province`} className={labelClass}>
          Tỉnh/Thành phố{req}
        </label>
        <div className="relative">
          <select
            id={`${idPrefix}-province`}
            required={required}
            value={value.provinceId}
            onChange={(e) => onChange({ ...value, provinceId: e.target.value, wardId: '' })}
            className={cn(inputClass, 'appearance-none pr-9', !value.provinceId && 'text-slate-400')}
          >
            <option value="">{provinces.length ? 'Chọn tỉnh/thành phố' : 'Đang tải…'}</option>
            {provinces.map((p) => (
              <option key={p.id} value={p.id} className="text-slate-900">
                {p.name}
              </option>
            ))}
          </select>
          <SelectChevron />
        </div>
      </div>

      <div>
        <label htmlFor={`${idPrefix}-ward`} className={labelClass}>
          Phường/Xã{req}
        </label>
        <div className="relative">
          <select
            id={`${idPrefix}-ward`}
            required={required || Boolean(value.provinceId)}
            disabled={!value.provinceId || loadingWards}
            value={value.wardId}
            onChange={(e) => onChange({ ...value, wardId: e.target.value })}
            className={cn(inputClass, 'appearance-none pr-9', !value.wardId && 'text-slate-400')}
          >
            <option value="">
              {!value.provinceId ? 'Chọn tỉnh/thành phố trước' : loadingWards ? 'Đang tải…' : 'Chọn phường/xã'}
            </option>
            {wards.map((w) => (
              <option key={w.id} value={w.id} className="text-slate-900">
                {w.name}
              </option>
            ))}
          </select>
          <SelectChevron />
        </div>
      </div>

      <div className="md:col-span-2">
        <label htmlFor={`${idPrefix}-detail`} className={labelClass}>
          {detailLabel}
        </label>
        <input
          id={`${idPrefix}-detail`}
          value={value.addressDetail}
          maxLength={255}
          onChange={(e) => onChange({ ...value, addressDetail: e.target.value })}
          placeholder={detailPlaceholder}
          className={inputClass}
        />
        {detailHint ? <span className="mt-1 block text-[11px] text-slate-500">{detailHint}</span> : null}
      </div>
    </div>
  );
}
