"use client";

import { useEffect, useRef, useState } from "react";
import {
  Select,
  useOptions,
} from "@/components/admin/planning-articles/ArticleAddressFields";
import {
  EMPTY_MAP_FILE_FILTERS,
  MAP_FILE_STATUS_OPTIONS,
  MAP_FILE_TYPES,
  hasMapFileFilters,
  type MapFileFilters,
} from "@/lib/planning-files";

const ctl =
  "h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-[13px] text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#115E59] focus:ring-2 focus:ring-[#115E59]/15 disabled:bg-slate-50 disabled:text-slate-400";

const ADDR: Array<{
  value: MapFileFilters["addr"];
  label: string;
  title: string;
}> = [
  { value: "all", label: "Tất cả", title: "Không lọc theo địa chỉ" },
  {
    value: "old",
    label: "Địa chỉ cũ",
    title: "Trước sáp nhập: tỉnh → quận/huyện → xã/phường",
  },
  {
    value: "new",
    label: "Địa chỉ mới",
    title: "Sau sáp nhập: tỉnh → xã/phường",
  },
];

/** Hàng chọn tỉnh / quận-huyện / xã-phường — chỉ mount khi đã chọn địa chỉ cũ hoặc mới */
function AddressSelects({
  value,
  onChange,
}: {
  value: MapFileFilters;
  onChange: (v: MapFileFilters) => void;
}) {
  const old = value.addr === "old";
  const mode = old ? "old" : "new";
  const provinces = useOptions(mode, "province", null);
  const districts = useOptions(
    "old",
    "district",
    old && value.provinceId ? value.provinceId : "",
  );
  const wards = useOptions(
    mode,
    "ward",
    old ? value.districtId : value.provinceId,
  );
  const err = provinces.error ?? districts.error ?? wards.error;
  const w = "min-w-[9.5rem] flex-1 sm:max-w-[14rem]";

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className={w}>
        <Select
          value={value.provinceId}
          onChange={(provinceId) =>
            onChange({ ...value, provinceId, districtId: "", wardId: "" })
          }
          rows={provinces.rows}
          placeholder="Tất cả tỉnh/thành"
          loading={provinces.loading}
          className={`${ctl} w-full`}
        />
      </div>
      {old ? (
        <div className={w}>
          <Select
            value={value.districtId}
            onChange={(districtId) =>
              onChange({ ...value, districtId, wardId: "" })
            }
            rows={districts.rows}
            placeholder="Tất cả quận/huyện"
            disabled={!value.provinceId}
            loading={districts.loading}
            className={`${ctl} w-full`}
          />
        </div>
      ) : null}
      <div className={w}>
        <Select
          value={value.wardId}
          onChange={(wardId) => onChange({ ...value, wardId })}
          rows={wards.rows}
          placeholder="Tất cả xã/phường"
          disabled={old ? !value.districtId : !value.provinceId}
          loading={wards.loading}
          className={`${ctl} w-full`}
        />
      </div>
      {err ? <span className="text-xs text-rose-700">{err}</span> : null}
    </div>
  );
}

/** Bộ lọc gọn cho danh sách file: 1 hàng (tìm, loại, trạng thái, năm, địa chỉ cũ/mới) + hàng chọn địa bàn khi cần. */
export function MapFileFiltersBar({
  value,
  onChange,
  total,
}: {
  value: MapFileFilters;
  onChange: (v: MapFileFilters) => void;
  total: number | null;
}) {
  // ô tìm kiếm: gõ tự do, áp dụng sau 350ms
  const [q, setQ] = useState(value.q);
  const latest = useRef(value);
  latest.current = value;
  useEffect(() => {
    const t = window.setTimeout(() => {
      if (q.trim() !== latest.current.q.trim())
        onChange({ ...latest.current, q: q.trim() });
    }, 350);
    return () => window.clearTimeout(t);
    // chỉ phản ứng với nội dung ô tìm
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);
  useEffect(() => setQ(value.q), [value.q]);

  const set = (patch: Partial<MapFileFilters>) =>
    onChange({ ...value, ...patch });
  const active = hasMapFileFilters(value) || q.trim() !== "";

  return (
    <div className="mb-3 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[12rem] flex-1 sm:max-w-xs">
          <svg
            viewBox="0 0 24 24"
            width="15"
            height="15"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Tiêu đề hoặc mã"
            aria-label="Tìm theo tiêu đề hoặc mã"
            className={`${ctl} w-full pl-8`}
          />
        </div>
        <select
          value={value.type}
          onChange={(e) => set({ type: e.target.value })}
          className={`${ctl} w-28`}
          aria-label="Lọc loại file"
        >
          <option value="">Mọi loại</option>
          {MAP_FILE_TYPES.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <select
          value={value.status}
          onChange={(e) => set({ status: e.target.value })}
          className={`${ctl} w-36`}
          aria-label="Lọc trạng thái"
        >
          <option value="">Mọi trạng thái</option>
          {MAP_FILE_STATUS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <input
          value={value.year}
          onChange={(e) =>
            set({ year: e.target.value.replace(/\D/g, "").slice(0, 4) })
          }
          inputMode="numeric"
          placeholder="Năm"
          aria-label="Lọc theo năm"
          className={`${ctl} w-[4.5rem]`}
        />

        <div
          role="radiogroup"
          aria-label="Lọc theo địa chỉ"
          className="inline-flex h-9 items-center rounded-lg bg-slate-100 p-0.5"
        >
          {ADDR.map((o) => (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={value.addr === o.value}
              title={o.title}
              onClick={() =>
                set({
                  addr: o.value,
                  provinceId: "",
                  districtId: "",
                  wardId: "",
                })
              }
              className={`h-8 rounded-md px-2.5 text-xs font-semibold whitespace-nowrap transition ${
                value.addr === o.value
                  ? "bg-white text-[#115E59] shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>

        {active ? (
          <button
            type="button"
            onClick={() => {
              setQ("");
              onChange(EMPTY_MAP_FILE_FILTERS);
            }}
            className="rounded-md px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-rose-600"
          >
            ✕ Xoá lọc
          </button>
        ) : null}
        {total != null ? (
          <span className="ml-auto text-xs text-slate-500">
            {total.toLocaleString("vi-VN")} file
          </span>
        ) : null}
      </div>

      {value.addr !== "all" ? (
        <AddressSelects key={value.addr} value={value} onChange={onChange} />
      ) : null}
    </div>
  );
}
