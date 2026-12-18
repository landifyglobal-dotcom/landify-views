"use client";

import { useEffect, useState } from "react";
import {
  fetchLocationOptions,
  type LocationMode,
  type SimpleOption,
} from "@/components/dashboard/import-wizard/api";
import { Field, fieldCls } from "@/components/admin/planning-articles/form-ui";
import { WardMultiSelect } from "@/components/admin/planning-articles/WardMultiSelect";
import {
  ARTICLE_NEW_PROVINCE_ID,
  ARTICLE_OLD_PROVINCES,
} from "@/lib/planning-articles";

/** Địa chỉ bài viết: ssn=false → tỉnh · quận/huyện · xã/phường CŨ; ssn=true → tỉnh · xã/phường MỚI */
export type AddressValue = {
  ssn: boolean;
  provinceId: string;
  districtId: string;
  wardIds: string[];
};

const msg = (e: unknown) =>
  e instanceof Error ? e.message : "Không tải được danh sách.";

/** Tải 1 danh sách theo điều kiện; trả [] khi chưa đủ điều kiện (vd. chưa chọn tỉnh) */
export function useOptions(
  mode: LocationMode,
  type: "province" | "district" | "ward",
  parentId: string | null,
) {
  const [rows, setRows] = useState<SimpleOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setRows([]);
    setError(null);
    if (parentId === "") {
      setLoading(false);
      return;
    }
    let alive = true;
    setLoading(true);
    fetchLocationOptions(mode, type, parentId ?? undefined)
      .then((r) => alive && setRows(r))
      .catch((e: unknown) => alive && setError(msg(e)))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [mode, type, parentId]);

  return { rows, loading, error };
}

export function Select({
  value,
  onChange,
  rows,
  placeholder,
  disabled,
  loading,
  className = fieldCls,
}: {
  value: string;
  onChange: (v: string) => void;
  rows: SimpleOption[];
  placeholder: string;
  disabled?: boolean;
  loading?: boolean;
  className?: string;
}) {
  // id đã lưu nhưng danh sách chưa tải xong / không còn: vẫn giữ để không mất giá trị khi sửa
  const known = !value || rows.some((r) => r.id === value);
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled || loading}
      className={className}
    >
      <option value="">{loading ? "Đang tải…" : placeholder}</option>
      {!known && !loading ? <option value={value}>{value}</option> : null}
      {rows.map((r) => (
        <option key={r.id} value={r.id}>
          {r.name}
        </option>
      ))}
    </select>
  );
}

/**
 * Chọn địa chỉ (công tắc cũ / mới) + gửi chuỗi hiển thị "Xã, Quận, Tỉnh" qua onText mỗi khi đổi.
 * Công tắc tắt = địa chỉ cũ (có quận/huyện), bật = địa chỉ mới (tỉnh → xã/phường).
 */
export function ArticleAddressFields({
  value,
  onChange,
  onText,
  disabled,
}: {
  value: AddressValue;
  onChange: (v: AddressValue) => void;
  onText: (text: string) => void;
  disabled?: boolean;
}) {
  const mode: LocationMode = value.ssn ? "new" : "old";
  // chỉ nhận: địa chỉ cũ = Cần Thơ / Hậu Giang / Sóc Trăng · địa chỉ mới = TP. Cần Thơ
  const allProvinces = useOptions(mode, "province", null);
  const provinces = {
    ...allProvinces,
    rows: allProvinces.rows.filter((r) =>
      value.ssn
        ? r.id === ARTICLE_NEW_PROVINCE_ID
        : r.id in ARTICLE_OLD_PROVINCES,
    ),
  };
  const districts = useOptions(
    "old",
    "district",
    !value.ssn && value.provinceId ? value.provinceId : "",
  );
  const wards = useOptions(
    mode,
    "ward",
    value.ssn ? value.provinceId : value.districtId,
  );

  // chuỗi địa chỉ hiển thị theo tên đã chọn: "Xã A, Xã B, Xã C và N xã/phường khác, Quận, Tỉnh"
  useEffect(() => {
    const name = (rows: SimpleOption[], id: string) =>
      id ? (rows.find((r) => r.id === id)?.name ?? "") : "";
    const wardNames = value.wardIds
      .map((id) => name(wards.rows, id))
      .filter(Boolean);
    const wardText =
      wardNames.length > 3
        ? `${wardNames.slice(0, 3).join(", ")} và ${wardNames.length - 3} xã/phường khác`
        : wardNames.join(", ");
    const parts = [
      wardText,
      value.ssn ? "" : name(districts.rows, value.districtId),
      name(provinces.rows, value.provinceId),
    ].filter(Boolean);
    // chưa tải xong danh sách thì giữ nguyên chuỗi cũ (tránh xoá chuỗi đã lưu khi mở form sửa)
    if (parts.length) onText(parts.join(", "));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, provinces.rows, districts.rows, wards.rows]);

  const error = provinces.error ?? districts.error ?? wards.error;
  const set = (patch: Partial<AddressValue>) =>
    onChange({ ...value, ...patch });

  return (
    <div className="space-y-1.5">
      <p className="flex items-center gap-2 text-xs text-slate-500">
        <span
          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${value.ssn ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"}`}
        >
          {value.ssn ? "Địa chỉ mới" : "Địa chỉ cũ"}
        </span>
        <span>
          {value.ssn ? "tỉnh → xã/phường" : "tỉnh → quận/huyện → xã/phường"} ·
          loại địa chỉ theo tập tin Tầng 1
        </span>
      </p>
      <div className="grid items-end gap-3 sm:grid-cols-3">
        <Field label={value.ssn ? "Thành phố" : "Tỉnh/Thành phố"} required>
          <Select
            value={value.provinceId}
            onChange={(provinceId) =>
              set({ provinceId, districtId: "", wardIds: [] })
            }
            rows={provinces.rows}
            placeholder="Tỉnh/Thành phố"
            disabled={disabled}
            loading={provinces.loading}
          />
        </Field>
        {value.ssn ? (
          <WardMultiSelect
            label="Xã/Phường"
            className="sm:col-span-2"
            rows={wards.rows}
            value={value.wardIds}
            onChange={(wardIds) => set({ wardIds })}
            disabled={disabled || !value.provinceId}
            loading={wards.loading}
          />
        ) : (
          <>
            <Field label="Quận/Huyện">
              <Select
                value={value.districtId}
                onChange={(districtId) => set({ districtId, wardIds: [] })}
                rows={districts.rows}
                placeholder="Tất cả quận/huyện"
                disabled={disabled || !value.provinceId}
                loading={districts.loading}
              />
            </Field>
            <WardMultiSelect
              label="Xã/Phường"
              rows={wards.rows}
              value={value.wardIds}
              onChange={(wardIds) => set({ wardIds })}
              disabled={disabled || !value.districtId}
              loading={wards.loading}
            />
          </>
        )}
      </div>
      {error ? <p className="text-xs text-rose-700">{error}</p> : null}
    </div>
  );
}
