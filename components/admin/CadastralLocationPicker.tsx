'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  fetchLocationOptions,
  type LocationMode,
  type SimpleOption,
} from '@/components/dashboard/import-wizard/api';
import { CADASTRAL_BATCH_MAX } from '@/lib/planning-api';
import type { PlanningBuildLocation } from '@/lib/planning-types';

const field =
  'h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-[#115E59] focus:ring-2 focus:ring-[#115E59]/15 disabled:bg-slate-50 disabled:text-slate-400';

/** Mục chọn: xã/phường. Địa chỉ cũ có thêm quận/huyện chứa nó (build ranh thửa cũ theo quận/huyện). */
export type Unit = { id: string; name: string; groupId?: string; groupName?: string };

const MODES: Array<{ value: LocationMode; label: string; hint: string; unit: string; unitPlural: string }> = [
  { value: 'new', label: 'Sau sáp nhập', hint: 'Địa chỉ mới: tỉnh → xã/phường', unit: 'xã/phường', unitPlural: 'Xã / phường' },
  { value: 'old', label: 'Trước sáp nhập', hint: 'Địa chỉ cũ: tỉnh → quận/huyện → xã/phường', unit: 'xã/phường', unitPlural: 'Xã / phường' },
];

function fold(s: string) {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .toLowerCase();
}

function str(v: unknown) {
  return typeof v === 'string' || typeof v === 'number' ? String(v) : '';
}

/** Xã/phường theo tỉnh. Mới: danh sách phẳng. Cũ: mọi xã/phường của tỉnh kèm quận/huyện chứa nó. */
async function loadUnits(mode: LocationMode, provinceId: string): Promise<Unit[]> {
  if (mode === 'new') {
    const rows: SimpleOption[] = await fetchLocationOptions('new', 'ward', provinceId);
    return rows.map((r) => ({ id: r.id, name: r.name }));
  }
  const qs = new URLSearchParams({ mode: 'old', type: 'ward', by: 'province', parentId: provinceId });
  const res = await fetch(`/api/location-data?${qs.toString()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`Không tải được dữ liệu địa bàn (${res.status}).`);
  const json = (await res.json()) as { data?: unknown };
  const rows = Array.isArray(json.data) ? (json.data as Array<Record<string, unknown>>) : [];
  return rows
    .map((r) => ({
      id: str(r.wardid),
      name: str(r.fullname) || str(r.name),
      groupId: str(r.districtid),
      groupName: str(r.districtname),
    }))
    .filter((u) => u.id && u.name && u.groupId);
}

/**
 * Trạng thái chọn vị trí build: trước / sau sáp nhập → tỉnh → nhiều xã/phường.
 * Địa chỉ mới build theo xã/phường, địa chỉ cũ build theo quận/huyện chứa các xã/phường đã chọn.
 */
export function useLocationPicker() {
  const [mode, setMode] = useState<LocationMode>('new');
  const [provinces, setProvinces] = useState<SimpleOption[]>([]);
  const [provincesError, setProvincesError] = useState<string | null>(null);
  const [provinceId, setProvinceId] = useState('');

  const [units, setUnits] = useState<Unit[]>([]);
  const [unitsLoading, setUnitsLoading] = useState(false);
  const [unitsError, setUnitsError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());

  // Mỗi nguồn dữ liệu 1 bộ đếm riêng: bỏ kết quả của lần gọi cũ mà không ảnh hưởng nguồn kia
  const provinceReq = useRef(0);
  const unitReq = useRef(0);

  // Tỉnh/thành theo chế độ cũ / mới
  useEffect(() => {
    const id = ++provinceReq.current;
    setProvinces([]);
    setProvinceId('');
    setProvincesError(null);
    fetchLocationOptions(mode, 'province')
      .then((rows) => {
        if (id === provinceReq.current) setProvinces(rows);
      })
      .catch((e: unknown) => {
        if (id === provinceReq.current) {
          setProvincesError(e instanceof Error ? e.message : 'Không tải được danh sách tỉnh.');
        }
      });
  }, [mode]);

  // Xã/phường (mới) hoặc quận/huyện (cũ) theo tỉnh
  useEffect(() => {
    setUnits([]);
    setSelected(new Set());
    setQuery('');
    setUnitsError(null);
    const id = ++unitReq.current;
    if (!provinceId) {
      setUnitsLoading(false);
      return;
    }
    setUnitsLoading(true);
    loadUnits(mode, provinceId)
      .then((rows) => {
        if (id === unitReq.current) setUnits(rows);
      })
      .catch((e: unknown) => {
        if (id === unitReq.current) setUnitsError(e instanceof Error ? e.message : 'Không tải được danh sách.');
      })
      .finally(() => {
        if (id === unitReq.current) setUnitsLoading(false);
      });
  }, [mode, provinceId]);

  const visible = useMemo(() => {
    const q = fold(query.trim());
    return q ? units.filter((u) => fold(u.name).includes(q)) : units;
  }, [units, query]);

  // Địa chỉ mới: tối đa 300 xã/phường. Địa chỉ cũ: giới hạn tính theo số quận/huyện (luôn nhỏ) nên không chặn.
  const capped = mode === 'new';
  const atCap = capped && selected.size >= CADASTRAL_BATCH_MAX;

  /** Địa chỉ cũ: xã/phường đang hiển thị nhóm theo quận/huyện */
  const groups = useMemo(() => {
    if (mode !== 'old') return [];
    const map = new Map<string, { id: string; name: string; items: Unit[] }>();
    for (const u of visible) {
      const g = map.get(u.groupId ?? '') ?? { id: u.groupId ?? '', name: u.groupName ?? '', items: [] };
      g.items.push(u);
      map.set(g.id, g);
    }
    return Array.from(map.values());
  }, [mode, visible]);

  /** Quận/huyện (cũ) chứa các xã/phường đã chọn — đơn vị thực sự được build */
  const districtIds = useMemo(() => {
    if (mode !== 'old') return [] as string[];
    const ids = new Set<string>();
    for (const u of units) if (selected.has(u.id) && u.groupId) ids.add(u.groupId);
    return Array.from(ids);
  }, [mode, units, selected]);

  /** Vị trí gắn với lần upload (kèm tên) — lưu ở dịch vụ để xem trạng thái build / build ngay sau này */
  const buildLocs = useMemo((): PlanningBuildLocation[] => {
    if (!provinceId) return [];
    if (mode === 'new') {
      return units
        .filter((u) => selected.has(u.id))
        .map((u) => ({ ssn: true as const, provinceNewId: provinceId, wardNewId: u.id, label: u.name }));
    }
    const byDistrict = new Map<string, string>();
    for (const u of units) if (selected.has(u.id) && u.groupId) byDistrict.set(u.groupId, u.groupName ?? '');
    return Array.from(byDistrict, ([districtId, name]) => ({
      ssn: false as const,
      provinceId,
      districtId,
      ...(name ? { label: name } : {}),
    }));
  }, [mode, provinceId, units, selected]);

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else if (!capped || next.size < CADASTRAL_BATCH_MAX) next.add(id);
      return next;
    });
  };

  const selectMany = (items: Unit[], on: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev);
      for (const u of items) {
        if (!on) next.delete(u.id);
        else if (!capped || next.size < CADASTRAL_BATCH_MAX) next.add(u.id);
      }
      return next;
    });
  };

  const selectVisible = () => selectMany(visible, true);

  const meta = MODES.find((m) => m.value === mode)!;

  /** Địa chỉ cũ: mọi xã/phường đã chọn → ward_id (build_locations cũ chỉ giữ quận/huyện) */
  const oldWardIds = mode === 'old' ? Array.from(selected) : [];

  return {
    mode, setMode, meta,
    provinces, provincesError, provinceId, setProvinceId,
    units, unitsLoading, unitsError,
    query, setQuery, selected, setSelected,
    visible, groups, districtIds, buildLocs, atCap, oldWardIds,
    toggle, selectMany, selectVisible,
  };
}

export type LocationPicker = ReturnType<typeof useLocationPicker>;

/** Công tắc trước / sau sáp nhập + tỉnh + danh sách xã/phường (nhiều lựa chọn) */
export function LocationPickerFields({ picker, disabled: busy }: { picker: LocationPicker; disabled: boolean }) {
  const {
    mode, setMode, meta, provinces, provincesError, provinceId, setProvinceId,
    units, unitsLoading, unitsError, query, setQuery, selected, setSelected,
    visible, groups, districtIds, atCap, toggle, selectMany, selectVisible,
  } = picker;
  const isNew = mode === 'new';
  const linkBtn =
    'rounded-md px-1.5 py-0.5 text-xs font-semibold text-[#115E59] hover:bg-teal-50 disabled:cursor-not-allowed disabled:text-slate-400 disabled:hover:bg-transparent';
  const checkbox = 'h-4 w-4 shrink-0 rounded border-slate-300 accent-[#115E59]';

  return (
    <div className="space-y-3">
      {/* Hàng 1: công tắc trước / sau sáp nhập + tỉnh */}
      <div className="grid gap-3 sm:grid-cols-[auto_1fr] sm:items-end">
        <div className="space-y-1.5">
          <span className="block text-xs font-semibold text-slate-600">Địa chỉ</span>
          <div className="flex h-9 items-center gap-2" title={meta.hint}>
            <button
              type="button"
              disabled={busy}
              onClick={() => setMode('old')}
              className={`text-sm transition disabled:cursor-not-allowed ${
                !isNew ? 'font-semibold text-slate-900' : 'text-slate-400 hover:text-slate-600'
              }`}
            >
              Trước sáp nhập
            </button>
            <button
              type="button"
              role="switch"
              aria-checked={isNew}
              aria-label="Bật: địa chỉ sau sáp nhập · Tắt: địa chỉ trước sáp nhập"
              disabled={busy}
              onClick={() => setMode(isNew ? 'old' : 'new')}
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#115E59]/40 disabled:cursor-not-allowed disabled:opacity-60 ${
                isNew ? 'bg-[#115E59]' : 'bg-slate-300'
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                  isNew ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setMode('new')}
              className={`text-sm transition disabled:cursor-not-allowed ${
                isNew ? 'font-semibold text-slate-900' : 'text-slate-400 hover:text-slate-600'
              }`}
            >
              Sau sáp nhập
            </button>
          </div>
        </div>

        <label className="block space-y-1.5">
          <span className="text-xs font-semibold text-slate-600">Tỉnh / thành phố</span>
          <select
            value={provinceId}
            disabled={busy || provinces.length === 0}
            onChange={(e) => setProvinceId(e.target.value)}
            className={field}
          >
            <option value="">{provinces.length === 0 && !provincesError ? 'Đang tải…' : '— Chọn tỉnh / thành —'}</option>
            {provinces.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {provincesError ? (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{provincesError}</p>
      ) : null}

      {/* Hàng 2: xã/phường */}
      {provinceId ? (
        <div>
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-600">
              {meta.unitPlural} · {selected.size.toLocaleString('vi-VN')} đã chọn
              {units.length ? ` / ${units.length.toLocaleString('vi-VN')}` : ''}
              {!isNew && districtIds.length > 0 ? ` · ${districtIds.length} quận/huyện` : ''}
            </span>
            <div className="flex items-center gap-1">
              <button type="button" disabled={busy || visible.length === 0} onClick={selectVisible} className={linkBtn}>
                {query.trim() ? 'Chọn mục đang lọc' : 'Chọn tất cả'}
              </button>
              <button type="button" disabled={busy || selected.size === 0} onClick={() => setSelected(new Set())} className={linkBtn}>
                Bỏ chọn
              </button>
            </div>
          </div>

          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Tìm ${meta.unit}…`}
            disabled={unitsLoading || units.length === 0}
            className={field}
          />

          <div className="mt-1.5 max-h-36 overflow-y-auto rounded-lg border border-slate-200">
            {unitsLoading ? (
              <p className="px-3 py-4 text-center text-sm text-slate-500">Đang tải…</p>
            ) : unitsError ? (
              <p className="px-3 py-4 text-center text-sm text-amber-800">{unitsError}</p>
            ) : visible.length === 0 ? (
              <p className="px-3 py-4 text-center text-sm text-slate-500">
                {units.length === 0 ? `Không có ${meta.unit} nào.` : 'Không khớp từ khóa.'}
              </p>
            ) : mode === 'old' ? (
              <div>
                {groups.map((g) => {
                  const total = units.filter((u) => u.groupId === g.id).length;
                  const sel = g.items.filter((u) => selected.has(u.id)).length;
                  const all = sel === g.items.length;
                  return (
                    <section key={g.id} className="border-b border-slate-100 last:border-0">
                      <label className="sticky top-0 z-10 flex cursor-pointer items-center gap-2 bg-slate-50 px-2.5 py-1.5 text-sm font-semibold text-slate-800">
                        <input
                          type="checkbox"
                          checked={all}
                          ref={(el) => {
                            if (el) el.indeterminate = sel > 0 && !all;
                          }}
                          disabled={busy}
                          onChange={() => selectMany(g.items, !all)}
                          className={checkbox}
                        />
                        <span className="min-w-0 flex-1 truncate">{g.name}</span>
                        <span className="text-xs font-medium text-slate-500 tabular-nums">
                          {sel}/{total}
                        </span>
                      </label>
                      <ul className="grid sm:grid-cols-2">
                        {g.items.map((u) => (
                          <li key={u.id}>
                            <label
                              className={`flex cursor-pointer items-center gap-2 py-1.5 pr-2.5 pl-7 text-sm transition hover:bg-slate-50 ${
                                selected.has(u.id) ? 'bg-teal-50/60' : ''
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={selected.has(u.id)}
                                disabled={busy}
                                onChange={() => toggle(u.id)}
                                className={checkbox}
                              />
                              <span className="min-w-0 truncate text-slate-800" title={u.name}>
                                {u.name}
                              </span>
                            </label>
                          </li>
                        ))}
                      </ul>
                    </section>
                  );
                })}
              </div>
            ) : (
              <ul className="grid sm:grid-cols-2">
                {visible.map((u) => {
                  const checked = selected.has(u.id);
                  const full = !checked && atCap;
                  return (
                    <li key={u.id}>
                      <label
                        className={`flex cursor-pointer items-center gap-2 px-2.5 py-1.5 text-sm transition hover:bg-slate-50 ${
                          checked ? 'bg-teal-50/60' : ''
                        } ${full ? 'cursor-not-allowed opacity-50' : ''}`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={busy || full}
                          onChange={() => toggle(u.id)}
                          className={checkbox}
                        />
                        <span className="min-w-0 truncate text-slate-800" title={u.name}>
                          {u.name}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <p className="mt-1 text-[11px] leading-4 text-slate-400">
            {isNew
              ? `Tối đa ${CADASTRAL_BATCH_MAX} xã/phường mỗi lần.`
              : 'Địa chỉ cũ build theo quận/huyện: chọn xã/phường nào thì cả quận/huyện chứa nó được build lại.'}
          </p>
        </div>
      ) : null}
    </div>
  );
}
