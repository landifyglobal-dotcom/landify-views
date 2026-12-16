'use client';

import {
  searchBroadcastUsersAction,
  type BroadcastAudience,
  type BroadcastUserOption,
} from '@/app/actions/admin-broadcast.actions';
import { cn } from '@/lib/cn';
import { useEffect, useMemo, useState } from 'react';

export const POSTER_ROLE_OPTIONS = [
  { value: 'khach', label: 'Khách' },
  { value: 'chu_nha', label: 'Chủ nhà' },
  { value: 'moi_gioi', label: 'Môi giới' },
  { value: 'dang_thue', label: 'Đang thuê' },
] as const;
export const ACCOUNT_TYPE_OPTIONS = [
  { value: 'PERSONAL', label: 'Cá nhân' },
  { value: 'ORGANIZATION', label: 'Tổ chức' },
] as const;
const REGISTERED_OPTIONS = [
  { value: 0, label: 'Mọi thời điểm' },
  { value: 7, label: '7 ngày qua' },
  { value: 30, label: '30 ngày qua' },
  { value: 90, label: '90 ngày qua' },
  { value: 365, label: '1 năm qua' },
];
const MAX_SPECIFIC = 5000;
type FilterAudience = Extract<BroadcastAudience, { mode: 'filter' }>;
type Province = { id: string; name: string };

/** /api/location-data (địa giới mới) → danh sách tỉnh sắp theo tên */
async function fetchProvinces(): Promise<Province[]> {
  try {
    const res = await fetch('/api/location-data?mode=new&type=province');
    if (!res.ok) return [];
    const json = (await res.json()) as { data?: Array<Record<string, unknown>> };
    return (json?.data ?? [])
      .map((r) => ({ id: String(r.provinceid ?? ''), name: String(r.name ?? '') }))
      .filter((r) => r.id && r.name)
      .sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  } catch {
    return [];
  }
}

const label = (opts: ReadonlyArray<{ value: string; label: string }>, v: string) =>
  opts.find((o) => o.value === v)?.label ?? v;

/** Mô tả ngắn gọn người nhận — dùng ở bước xác nhận & danh sách đợt gửi */
export function describeAudience(
  a: BroadcastAudience | null | undefined,
  provinceNames?: Record<string, string>,
) {
  if (!a || a.mode === 'all') return 'Mọi người dùng đang hoạt động';
  if (a.mode === 'specific') return `${a.accountIds.length.toLocaleString('vi-VN')} người được chọn`;
  const parts: string[] = [];
  if (a.posterRoles?.length) parts.push(a.posterRoles.map((v) => label(POSTER_ROLE_OPTIONS, v)).join(', '));
  if (a.accountTypes?.length) parts.push(`tài khoản ${a.accountTypes.map((v) => label(ACCOUNT_TYPE_OPTIONS, v).toLowerCase()).join(' / ')}`);
  if (a.provinceIds?.length) {
    parts.push(a.provinceIds.map((id) => provinceNames?.[id] ?? `tỉnh ${id}`).join(', '));
  }
  if (a.registeredWithinDays) parts.push(`đăng ký trong ${a.registeredWithinDays} ngày`);
  if (a.hasPushToken) parts.push('đã bật thông báo đẩy');
  return parts.length ? `Lọc: ${parts.join(' · ')}` : 'Mọi người dùng đang hoạt động (chưa chọn điều kiện)';
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'rounded-full border px-2.5 py-1 text-xs font-semibold transition',
        active ? 'border-teal-600 bg-teal-600 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-teal-300',
      )}
    >
      {children}
    </button>
  );
}

function Row({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5 sm:grid-cols-[150px_minmax(0,1fr)] sm:items-start">
      <span className="pt-1 text-xs font-semibold text-slate-600">{title}</span>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}

/**
 * Chọn người nhận thông báo hệ thống: Tất cả · Theo nhóm (bộ lọc) · Chọn người cụ thể.
 * `onProvinceNames` trả bảng tên tỉnh để mô tả người nhận ở bước xác nhận.
 */
export function BroadcastAudiencePicker({
  value,
  onChange,
  onProvinceNames,
}: {
  value: BroadcastAudience;
  onChange: (next: BroadcastAudience) => void;
  onProvinceNames?: (names: Record<string, string>) => void;
}) {
  const [provinces, setProvinces] = useState<Province[]>([]);
  const [keyword, setKeyword] = useState('');
  const [results, setResults] = useState<BroadcastUserOption[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  /** Thông tin hiển thị cho các người đã chọn (id → nhãn) */
  const [picked, setPicked] = useState<Record<number, BroadcastUserOption>>({});
  const [pasteText, setPasteText] = useState('');

  const filter: FilterAudience = value.mode === 'filter' ? value : { mode: 'filter' };
  const accountIds = value.mode === 'specific' ? value.accountIds : [];

  // Danh sách tỉnh (địa giới mới) cho bộ lọc
  useEffect(() => {
    if (value.mode !== 'filter' || provinces.length) return;
    void fetchProvinces().then((rows) => {
      setProvinces(rows);
      onProvinceNames?.(Object.fromEntries(rows.map((r) => [r.id, r.name])));
    });
  }, [value.mode, provinces.length, onProvinceNames]);

  const provinceId = filter.provinceIds?.[0] ?? '';

  // Tìm người dùng (debounce 350ms)
  useEffect(() => {
    if (value.mode !== 'specific') return;
    const q = keyword.trim();
    if (q.length < 2) {
      setResults([]);
      setSearchError(null);
      return;
    }
    setSearching(true);
    const t = window.setTimeout(() => {
      void searchBroadcastUsersAction(q).then((r) => {
        setSearching(false);
        setResults(r.items);
        setSearchError(r.error);
      });
    }, 350);
    return () => window.clearTimeout(t);
  }, [keyword, value.mode]);

  const setFilter = (patch: Partial<FilterAudience>) => {
    const next: FilterAudience = { ...filter, ...patch, mode: 'filter' };
    // Bỏ các khoá rỗng cho gọn
    (Object.keys(next) as Array<keyof FilterAudience>).forEach((k) => {
      const v = next[k];
      if (v === undefined || (Array.isArray(v) && v.length === 0) || v === false || v === 0) delete next[k];
    });
    onChange(next);
  };
  const toggleIn = (list: string[] | undefined, v: string) =>
    list?.includes(v) ? list.filter((x) => x !== v) : [...(list ?? []), v];

  const addIds = (ids: number[], info?: BroadcastUserOption[]) => {
    const next = [...new Set([...accountIds, ...ids])].slice(0, MAX_SPECIFIC);
    if (info?.length) setPicked((prev) => ({ ...prev, ...Object.fromEntries(info.map((u) => [u.id, u])) }));
    onChange({ mode: 'specific', accountIds: next });
  };
  const removeId = (id: number) => onChange({ mode: 'specific', accountIds: accountIds.filter((x) => x !== id) });

  const pastedIds = useMemo(
    () =>
      [...new Set(pasteText.split(/[\s,;]+/).map((x) => Math.trunc(Number(x.replace(/^#/, '')))))].filter(
        (n) => Number.isSafeInteger(n) && n > 0,
      ),
    [pasteText],
  );

  const modes = [
    { id: 'all', label: 'Tất cả người dùng', hint: 'Mọi tài khoản đang hoạt động' },
    { id: 'filter', label: 'Theo nhóm', hint: 'Vai trò, loại tài khoản, tỉnh…' },
    { id: 'specific', label: 'Chọn người cụ thể', hint: 'Tìm & chọn từng tài khoản' },
  ] as const;

  return (
    <fieldset className="space-y-3">
      <legend className="mb-1 text-xs font-semibold text-slate-700">Người nhận</legend>
      <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Chế độ chọn người nhận">
        {modes.map((m) => (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={value.mode === m.id}
            onClick={() =>
              onChange(
                m.id === 'all'
                  ? { mode: 'all' }
                  : m.id === 'filter'
                    ? value.mode === 'filter'
                      ? value
                      : { mode: 'filter' }
                    : value.mode === 'specific'
                      ? value
                      : { mode: 'specific', accountIds: [] },
              )
            }
            className={cn(
              'rounded-lg border p-2.5 text-left text-sm transition',
              value.mode === m.id ? 'border-teal-600 bg-teal-50/70' : 'border-slate-200 hover:border-teal-300',
            )}
          >
            <span className="block font-semibold text-slate-800">{m.label}</span>
            <span className="block text-[11px] text-slate-500">{m.hint}</span>
          </button>
        ))}
      </div>

      {value.mode === 'filter' ? (
        <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
          <Row title="Vai trò đăng tin">
            {POSTER_ROLE_OPTIONS.map((o) => (
              <Chip
                key={o.value}
                active={!!filter.posterRoles?.includes(o.value)}
                onClick={() => setFilter({ posterRoles: toggleIn(filter.posterRoles, o.value) })}
              >
                {o.label}
              </Chip>
            ))}
          </Row>
          <Row title="Loại tài khoản">
            {ACCOUNT_TYPE_OPTIONS.map((o) => (
              <Chip
                key={o.value}
                active={!!filter.accountTypes?.includes(o.value)}
                onClick={() => setFilter({ accountTypes: toggleIn(filter.accountTypes, o.value) })}
              >
                {o.label}
              </Chip>
            ))}
          </Row>
          <Row title="Đăng ký">
            {REGISTERED_OPTIONS.map((o) => (
              <Chip
                key={o.value}
                active={(filter.registeredWithinDays ?? 0) === o.value}
                onClick={() => setFilter({ registeredWithinDays: o.value || undefined })}
              >
                {o.label}
              </Chip>
            ))}
          </Row>
          <Row title="Tỉnh / thành phố">
            <select
              value={provinceId}
              onChange={(e) => setFilter({ provinceIds: e.target.value ? [e.target.value] : undefined })}
              className="h-8 min-w-[200px] rounded-lg border border-slate-300 bg-white px-2 text-xs"
            >
              <option value="">Tất cả tỉnh / thành</option>
              {provinces.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </Row>
          <Row title="Thiết bị">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={!!filter.hasPushToken}
                onChange={(e) => setFilter({ hasPushToken: e.target.checked || undefined })}
                className="accent-teal-700"
              />
              Chỉ người đã bật thông báo đẩy
            </label>
          </Row>
          <p className="text-[11px] text-slate-500">Các điều kiện kết hợp với nhau (AND). Không chọn = không lọc theo mục đó.</p>
        </div>
      ) : null}

      {value.mode === 'specific' ? (
        <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
          <div className="relative">
            <input
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Tìm theo tên, email, số điện thoại…"
              className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-100"
            />
            {keyword.trim().length >= 2 ? (
              <div className="absolute inset-x-0 top-10 z-10 max-h-56 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg">
                {searching ? (
                  <p className="px-3 py-2 text-xs text-slate-500">Đang tìm…</p>
                ) : searchError ? (
                  <p className="px-3 py-2 text-xs text-rose-700">{searchError}</p>
                ) : results.length === 0 ? (
                  <p className="px-3 py-2 text-xs text-slate-500">Không tìm thấy tài khoản.</p>
                ) : (
                  results.map((u) => {
                    const added = accountIds.includes(u.id);
                    return (
                      <button
                        key={u.id}
                        type="button"
                        disabled={added || !u.isActive}
                        onClick={() => addIds([u.id], [u])}
                        className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs hover:bg-teal-50 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold text-slate-800">
                            {u.fullname || `#${u.id}`} <span className="font-normal text-slate-400">#{u.id}</span>
                          </span>
                          <span className="block truncate text-slate-500">{[u.email, u.phone].filter(Boolean).join(' · ')}</span>
                        </span>
                        <span className="shrink-0 font-semibold text-teal-700">
                          {added ? 'Đã chọn' : !u.isActive ? 'Ngưng hoạt động' : '+ Chọn'}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            ) : null}
          </div>

          <details className="text-xs text-slate-600">
            <summary className="cursor-pointer font-semibold text-slate-700">Dán nhiều ID tài khoản</summary>
            <textarea
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              rows={2}
              placeholder="VD: 12, 15, #20 — cách nhau bởi dấu phẩy, khoảng trắng hoặc xuống dòng"
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs"
            />
            <button
              type="button"
              disabled={pastedIds.length === 0}
              onClick={() => {
                addIds(pastedIds);
                setPasteText('');
              }}
              className="mt-1 rounded-lg border border-teal-600 px-3 py-1 font-semibold text-teal-700 hover:bg-teal-50 disabled:opacity-40"
            >
              Thêm {pastedIds.length || ''} ID
            </button>
          </details>

          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700">Đã chọn {accountIds.length.toLocaleString('vi-VN')} người</span>
              {accountIds.length ? (
                <button
                  type="button"
                  onClick={() => onChange({ mode: 'specific', accountIds: [] })}
                  className="font-semibold text-rose-600 hover:underline"
                >
                  Bỏ chọn tất cả
                </button>
              ) : null}
            </div>
            {accountIds.length ? (
              <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
                {accountIds.map((id) => {
                  const u = picked[id];
                  return (
                    <span
                      key={id}
                      className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white py-0.5 pl-2.5 pr-1 text-xs text-slate-700"
                      title={u ? [u.email, u.phone].filter(Boolean).join(' · ') : undefined}
                    >
                      {u?.fullname || `#${id}`}
                      <button
                        type="button"
                        onClick={() => removeId(id)}
                        aria-label={`Bỏ ${u?.fullname || `#${id}`}`}
                        className="rounded-full px-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        ✕
                      </button>
                    </span>
                  );
                })}
              </div>
            ) : (
              <p className="text-[11px] text-slate-500">Tìm và bấm “+ Chọn”, hoặc dán danh sách ID. Tối đa {MAX_SPECIFIC.toLocaleString('vi-VN')} người.</p>
            )}
          </div>
          <p className="text-[11px] text-slate-500">Chỉ gửi cho tài khoản đang hoạt động — ID không tồn tại / bị khoá sẽ được bỏ qua.</p>
        </div>
      ) : null}
    </fieldset>
  );
}
