import {
  getAdminServiceConfigAction,
  getAdminServicePartnersAction,
  getAdminServicePartnerStatsAction,
  getServiceCategoriesAction,
} from '@/app/actions/service-partners.actions';
import { NotificationBanner } from '@/components/ui/NotificationToast';
import { CAN_THO_WARDS_NEW, CAN_THO_WARDS_NEW_SORTED } from '@/lib/can-tho-admin-units';
import { cn } from '@/lib/cn';
import {
  daysUntil,
  formatDate,
  PARTNER_BILLING_OPTIONS,
  PARTNER_SORT_OPTIONS,
  PARTNER_STATUS_LABEL,
  PARTNER_STATUS_TONE,
  PARTNER_TYPE_OPTIONS,
  wardSummary,
  type AdminServicePartnerRow,
  type AdminServicePartnerStats,
  type PartnerStatus,
  type ServiceCategory,
} from '@/lib/service-partners';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

const BASE = '/admin/service-partners';

const STATUS_TABS: Array<{ value: '' | PartnerStatus; label: string }> = [
  { value: '', label: 'Tất cả' },
  { value: 'PENDING', label: 'Chờ duyệt' },
  { value: 'APPROVED', label: 'Đã duyệt' },
  { value: 'SUSPENDED', label: 'Tạm ngưng' },
  { value: 'REJECTED', label: 'Từ chối' },
];

const TYPE_LABEL = Object.fromEntries(PARTNER_TYPE_OPTIONS.map((o) => [o.value, o.label]));

type Filters = {
  status: string;
  q: string;
  type: string;
  cat: string;
  ward: string;
  billing: string;
  sort: string;
};

type SearchParams = Partial<Record<keyof Filters | 'page', string>>;

const fmt = (n: number) => n.toLocaleString('vi-VN');

/** URL danh sách giữ bộ lọc hiện tại, ghi đè theo `patch` (giá trị rỗng = bỏ) */
function listHref(f: Filters, patch: Partial<Filters> & { page?: number } = {}) {
  const next = { ...f, ...patch };
  const sp = new URLSearchParams();
  for (const k of ['status', 'q', 'type', 'cat', 'ward', 'billing', 'sort'] as const) {
    if (next[k]) sp.set(k, next[k]);
  }
  if (patch.page && patch.page > 1) sp.set('page', String(patch.page));
  const qs = sp.toString();
  return qs ? `${BASE}?${qs}` : BASE;
}

/** Bộ lọc nhanh từ thẻ thống kê — xoá các bộ lọc khác */
const EMPTY: Filters = { status: '', q: '', type: '', cat: '', ward: '', billing: '', sort: '' };

export default async function AdminServicePartnersPage({ searchParams }: { searchParams: SearchParams }) {
  const f: Filters = {
    status: STATUS_TABS.some((t) => t.value === searchParams.status) ? searchParams.status ?? '' : '',
    q: (searchParams.q || '').trim(),
    type: PARTNER_TYPE_OPTIONS.some((o) => o.value === searchParams.type) ? searchParams.type ?? '' : '',
    cat: Number(searchParams.cat) > 0 ? String(Math.trunc(Number(searchParams.cat))) : '',
    ward: Number(searchParams.ward) > 0 ? String(Math.trunc(Number(searchParams.ward))) : '',
    billing: PARTNER_BILLING_OPTIONS.some((o) => o.value === searchParams.billing) ? searchParams.billing ?? '' : '',
    sort: PARTNER_SORT_OPTIONS.some((o) => o.value === searchParams.sort) ? searchParams.sort ?? '' : '',
  };
  const page = Math.max(1, Number(searchParams.page) || 1);

  const [data, { stats, error: statsError }, config] = await Promise.all([
    getAdminServicePartnersAction({
      status: f.status,
      q: f.q,
      partnerType: f.type,
      categoryId: f.cat,
      wardId: f.ward,
      billing: f.billing,
      sort: f.sort,
      page,
    }),
    getAdminServicePartnerStatsAction(),
    getAdminServiceConfigAction(),
  ]);
  // Cấu hình loại dịch vụ chỉ dành cho ADMIN — MANAGER dùng danh sách công khai (loại đang bật)
  const categories = config.categories.length ? config.categories : await getServiceCategoriesAction();
  const pages = Math.max(1, Math.ceil(data.total / data.limit));
  const extraFilters = [f.q, f.type, f.cat, f.ward, f.billing].filter(Boolean).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Đối tác dịch vụ</h1>
          <p className="text-sm text-slate-600">
            Duyệt hồ sơ, theo dõi đối tác đang được giới thiệu cho người tìm trọ, hạn gói duy trì và miễn phí.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/dich-vu"
            target="_blank"
            className="rounded-lg bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
          >
            Trang công khai ↗
          </Link>
          <Link
            href="/admin/service-partner-config"
            className="rounded-lg bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
          >
            Loại dịch vụ & gói duy trì →
          </Link>
        </div>
      </div>

      {stats ? (
        <StatsOverview stats={stats} categories={categories} />
      ) : (
        <NotificationBanner tone="error" message={statsError || 'Không tải được thống kê đối tác.'} />
      )}

      {/* Trạng thái hồ sơ */}
      <nav className="flex flex-wrap gap-1" aria-label="Trạng thái hồ sơ">
        {STATUS_TABS.map((t) => {
          const count = !stats ? null : t.value ? stats.byStatus[t.value] : stats.total;
          const active = f.status === t.value;
          return (
            <Link
              key={t.value || 'all'}
              href={listHref(f, { status: t.value })}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold',
                active ? 'bg-teal-700 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50',
              )}
            >
              {t.label}
              {count != null ? (
                <span
                  className={cn(
                    'rounded-full px-1.5 text-[11px] tabular-nums',
                    active
                      ? 'bg-white/20'
                      : t.value === 'PENDING' && count > 0
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-slate-100 text-slate-600',
                  )}
                >
                  {fmt(count)}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      {/* Bộ lọc */}
      <form action={BASE} className="grid gap-2 rounded-xl border border-slate-200 bg-white p-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_repeat(5,minmax(0,1fr))_auto]">
        {f.status ? <input type="hidden" name="status" value={f.status} /> : null}
        <input
          name="q"
          defaultValue={f.q}
          placeholder="Tên, SĐT, email, MST, ID tài khoản"
          aria-label="Tìm kiếm"
          className={FIELD}
        />
        <select name="type" defaultValue={f.type} aria-label="Loại hình" className={FIELD}>
          <option value="">Mọi loại hình</option>
          {PARTNER_TYPE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <select name="cat" defaultValue={f.cat} aria-label="Dịch vụ" className={FIELD}>
          <option value="">Mọi dịch vụ</option>
          {categories.map((c) => (
            <option key={c.id} value={String(c.id)}>
              {c.icon ? `${c.icon} ` : ''}
              {c.name}
              {c.isActive ? '' : ' (đang tắt)'}
            </option>
          ))}
        </select>
        <select name="ward" defaultValue={f.ward} aria-label="Xã / phường" className={FIELD}>
          <option value="">Mọi xã / phường</option>
          {CAN_THO_WARDS_NEW_SORTED.map((w) => (
            <option key={w.id} value={w.id}>
              {w.fullName}
            </option>
          ))}
        </select>
        <select name="billing" defaultValue={f.billing} aria-label="Hiển thị & phí" className={FIELD}>
          <option value="">Mọi tình trạng phí</option>
          {PARTNER_BILLING_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <select name="sort" defaultValue={f.sort || 'updated'} aria-label="Sắp xếp" className={FIELD}>
          {PARTNER_SORT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <div className="flex gap-2">
          <button className="h-9 flex-1 rounded-lg bg-slate-800 px-4 text-sm font-semibold text-white hover:bg-slate-700">
            Lọc
          </button>
          {extraFilters > 0 ? (
            <Link
              href={listHref({ ...EMPTY, status: f.status, sort: f.sort })}
              className="inline-flex h-9 items-center rounded-lg px-3 text-sm font-semibold text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
            >
              Xoá lọc
            </Link>
          ) : null}
        </div>
      </form>

      <NotificationBanner tone="error" message={data.error} />

      <PartnersTable items={data.items} categories={categories} />

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="text-slate-500">
          {fmt(data.total)} hồ sơ{pages > 1 ? ` · Trang ${page}/${pages}` : ''}
        </span>
        {pages > 1 ? (
          <div className="flex gap-2">
            {page > 1 ? (
              <Link href={listHref(f, { page: page - 1 })} className="rounded-lg px-3 py-1 ring-1 ring-slate-200 hover:bg-slate-50">
                ← Trước
              </Link>
            ) : null}
            {page < pages ? (
              <Link href={listHref(f, { page: page + 1 })} className="rounded-lg px-3 py-1 ring-1 ring-slate-200 hover:bg-slate-50">
                Sau →
              </Link>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

const FIELD =
  'h-9 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-800 focus:border-teal-600 focus:outline-none';

// ---------------- Tổng quan ----------------

type Tone = 'slate' | 'emerald' | 'amber' | 'rose' | 'sky' | 'indigo';
const TONE_TEXT: Record<Tone, string> = {
  slate: 'text-slate-900',
  emerald: 'text-emerald-700',
  amber: 'text-amber-700',
  rose: 'text-rose-700',
  sky: 'text-sky-700',
  indigo: 'text-indigo-700',
};

function StatCard({ label, value, sub, tone, href }: { label: string; value: number; sub: string; tone: Tone; href: string }) {
  const highlight = value > 0 && (tone === 'amber' || tone === 'rose');
  return (
    <Link
      href={href}
      className={cn(
        'rounded-xl border bg-white px-3.5 py-3 shadow-sm transition hover:border-teal-300 hover:shadow',
        highlight ? (tone === 'amber' ? 'border-amber-300' : 'border-rose-300') : 'border-slate-200',
      )}
    >
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className={cn('mt-0.5 text-2xl font-bold tabular-nums', TONE_TEXT[tone])}>{fmt(value)}</p>
      <p className="truncate text-[11px] text-slate-500">{sub}</p>
    </Link>
  );
}

function StatsOverview({ stats, categories }: { stats: AdminServicePartnerStats; categories: ServiceCategory[] }) {
  const byCat = new Map(stats.categories.map((c) => [c.id, c]));
  const totalWards = CAN_THO_WARDS_NEW.length;
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
        <StatCard
          label="Chờ duyệt"
          value={stats.byStatus.PENDING}
          sub="Hồ sơ mới / sửa thông tin"
          tone="amber"
          href={listHref({ ...EMPTY, status: 'PENDING' })}
        />
        <StatCard
          label="Đang hiển thị"
          value={stats.visible}
          sub={`Trên ${fmt(stats.byStatus.APPROVED)} đối tác đã duyệt`}
          tone="emerald"
          href={listHref({ ...EMPTY, billing: 'visible' })}
        />
        <StatCard
          label="Còn hạn gói"
          value={stats.paid}
          sub="Đã mua gói duy trì"
          tone="sky"
          href={listHref({ ...EMPTY, billing: 'paid', sort: 'expiry' })}
        />
        <StatCard
          label="Miễn phí"
          value={stats.free}
          sub="Admin cấp miễn phí"
          tone="indigo"
          href={listHref({ ...EMPTY, billing: 'free' })}
        />
        <StatCard
          label={`Sắp hết hạn (≤ ${stats.expiringDays} ngày)`}
          value={stats.expiring}
          sub="Gói / miễn phí sắp hết"
          tone="rose"
          href={listHref({ ...EMPTY, billing: 'expiring', sort: 'expiry' })}
        />
        <StatCard
          label="Đã duyệt nhưng ẩn"
          value={stats.hidden}
          sub="Chưa mua gói hoặc đã hết hạn"
          tone="slate"
          href={listHref({ ...EMPTY, billing: 'hidden' })}
        />
      </div>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <h2 className="border-b border-slate-100 px-3.5 py-2 text-sm font-semibold text-slate-800">
            Độ phủ theo loại dịch vụ
          </h2>
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="text-left text-[11px] uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-3.5 py-1.5">Dịch vụ</th>
                  <th className="px-3 py-1.5 text-right">Đang hiển thị</th>
                  <th className="px-3 py-1.5 text-right">Đã duyệt</th>
                  <th className="px-3 py-1.5 text-right">Chờ duyệt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {categories.map((c) => {
                  const s = byCat.get(c.id) ?? { approved: 0, pending: 0, visible: 0 };
                  return (
                    <tr key={c.id} className="hover:bg-slate-50">
                      <td className="px-3.5 py-1.5">
                        <Link href={listHref({ ...EMPTY, cat: String(c.id) })} className="font-medium text-slate-800 hover:text-teal-700">
                          {c.icon ? `${c.icon} ` : ''}
                          {c.name}
                        </Link>
                        {!c.isActive ? (
                          <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                            Đang tắt
                          </span>
                        ) : null}
                      </td>
                      <td className="px-3 py-1.5 text-right tabular-nums">
                        {s.visible > 0 ? (
                          <span className="font-semibold text-emerald-700">{fmt(s.visible)}</span>
                        ) : c.isActive ? (
                          <span className="text-[12px] font-semibold text-rose-600">Chưa có</span>
                        ) : (
                          <span className="text-slate-400">0</span>
                        )}
                      </td>
                      <td className="px-3 py-1.5 text-right tabular-nums text-slate-700">{fmt(s.approved)}</td>
                      <td className="px-3 py-1.5 text-right tabular-nums">
                        {s.pending > 0 ? (
                          <span className="font-semibold text-amber-700">{fmt(s.pending)}</span>
                        ) : (
                          <span className="text-slate-400">0</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white px-3.5 py-2">
          <h2 className="pb-1 text-sm font-semibold text-slate-800">Tổng quan</h2>
          <dl className="text-sm">
            <OverviewRow label="Tổng hồ sơ" value={fmt(stats.total)} />
            <OverviewRow label="Đăng ký mới (30 ngày)" value={fmt(stats.new30)} />
            <OverviewRow
              label="Xã / phường có đối tác"
              value={`${fmt(stats.coveredWards)} / ${fmt(totalWards)}`}
              hint="Có ít nhất 1 đối tác đang hiển thị"
            />
            <OverviewRow label="Tạm ngưng" value={fmt(stats.byStatus.SUSPENDED)} />
            <OverviewRow label="Từ chối" value={fmt(stats.byStatus.REJECTED)} />
            <OverviewRow
              label="Thu từ gói (30 ngày)"
              value={`${fmt(stats.revenue.land30)} LAND`}
              hint={`${fmt(stats.revenue.orders30)} lượt mua / gia hạn`}
            />
            <OverviewRow label="Tổng thu từ gói" value={`${fmt(stats.revenue.landTotal)} LAND`} />
          </dl>
        </section>
      </div>
    </div>
  );
}

function OverviewRow({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-slate-100 py-1.5 last:border-b-0">
      <dt className="min-w-0 text-slate-600">
        {label}
        {hint ? <span className="block text-[11px] text-slate-400">{hint}</span> : null}
      </dt>
      <dd className="shrink-0 font-semibold tabular-nums text-slate-900">{value}</dd>
    </div>
  );
}

// ---------------- Danh sách ----------------

/** Hạn hiển thị: gói duy trì + miễn phí, tô màu khi sắp hết / đã hết */
function BillingCell({ r }: { r: AdminServicePartnerRow }) {
  const paidDays = daysUntil(r.paidUntil);
  const freeDays = r.isFree ? daysUntil(r.freeUntil) : null;
  const freeActive = r.isFree && (freeDays == null || freeDays > 0);
  const tone = (d: number | null) =>
    d == null ? 'text-slate-700' : d <= 0 ? 'text-slate-400 line-through' : d <= 7 ? 'font-semibold text-rose-600' : 'text-slate-700';
  const left = (d: number | null) => (d != null && d > 0 && d <= 7 ? ` · còn ${d} ngày` : '');
  return (
    <div className="space-y-0.5 text-xs">
      {r.paidUntil ? (
        <div className={tone(paidDays)}>
          Gói đến {formatDate(r.paidUntil)}
          {left(paidDays)}
        </div>
      ) : null}
      {r.isFree ? (
        <div className={freeActive ? cn('text-indigo-700', tone(freeDays)) : 'text-slate-400 line-through'}>
          Miễn phí {(r.freeCategoryIds ?? []).length}/{(r.categoryIds ?? []).length} DV
          {r.freeUntil ? ` đến ${formatDate(r.freeUntil)}` : ' (vô thời hạn)'}
          {left(freeDays)}
        </div>
      ) : null}
      {!r.paidUntil && !r.isFree ? <div className="text-slate-400">Chưa mua gói</div> : null}
    </div>
  );
}

function CategoryChips({ r, categories }: { r: AdminServicePartnerRow; categories: ServiceCategory[] }) {
  const ids = r.categoryIds ?? [];
  if (!ids.length) return <span className="text-xs text-slate-400">—</span>;
  const free = new Set(r.freeCategoryIds ?? []);
  const shown = ids.slice(0, 3);
  return (
    <div className="flex max-w-[15rem] flex-wrap gap-1">
      {shown.map((id) => {
        const c = categories.find((x) => x.id === id);
        return (
          <span
            key={id}
            title={free.has(id) ? 'Được miễn phí hiển thị' : undefined}
            className={cn(
              'max-w-[9rem] truncate rounded-md px-1.5 py-0.5 text-[11px] font-medium',
              r.isFree && free.has(id) ? 'bg-indigo-50 text-indigo-700' : 'bg-slate-100 text-slate-700',
            )}
          >
            {c ? `${c.icon ? `${c.icon} ` : ''}${c.name}` : `#${id}`}
          </span>
        );
      })}
      {ids.length > shown.length ? (
        <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-500">+{ids.length - shown.length}</span>
      ) : null}
    </div>
  );
}

function PartnersTable({ items, categories }: { items: AdminServicePartnerRow[]; categories: ServiceCategory[] }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
      <table className="min-w-full text-sm">
        <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-3 py-2">#</th>
            <th className="px-3 py-2">Đối tác</th>
            <th className="px-3 py-2">Dịch vụ</th>
            <th className="px-3 py-2">Khu vực</th>
            <th className="px-3 py-2">Tài khoản</th>
            <th className="px-3 py-2">Trạng thái</th>
            <th className="px-3 py-2">Hạn hiển thị</th>
            <th className="px-3 py-2">Cập nhật</th>
            <th className="px-3 py-2" />
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {items.length === 0 ? (
            <tr>
              <td colSpan={9} className="px-3 py-8 text-center text-slate-500">
                Không có hồ sơ phù hợp.
              </td>
            </tr>
          ) : (
            items.map((r) => (
              <tr key={r.id} className="align-top hover:bg-slate-50">
                <td className="px-3 py-2 tabular-nums text-slate-500">{r.id}</td>
                <td className="px-3 py-2">
                  <Link href={`${BASE}/${r.id}`} className="font-medium text-slate-900 hover:text-teal-700">
                    {r.businessName}
                  </Link>
                  <div className="text-xs text-slate-500">
                    {TYPE_LABEL[r.partnerType] ?? r.partnerType} · {r.phone}
                  </div>
                </td>
                <td className="px-3 py-2">
                  <CategoryChips r={r} categories={categories} />
                </td>
                <td className="px-3 py-2 text-xs" title={r.wardIds?.length ? wardSummary(r.wardIds, 60) : undefined}>
                  <div className="font-medium text-slate-700">{r.wardCount} xã / phường</div>
                  {r.wardIds?.length ? (
                    <div className="max-w-[12rem] truncate text-slate-500">{wardSummary(r.wardIds, 2)}</div>
                  ) : null}
                </td>
                <td className="px-3 py-2 text-xs">
                  <div className="text-slate-700">{r.accountName || `#${r.accountId}`}</div>
                  <div className="text-slate-500">{r.accountEmail}</div>
                </td>
                <td className="px-3 py-2">
                  <span
                    className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${PARTNER_STATUS_TONE[r.status] ?? ''}`}
                  >
                    {PARTNER_STATUS_LABEL[r.status] ?? r.status}
                  </span>
                  {r.status === 'APPROVED' ? (
                    <div className={cn('mt-1 text-[11px] font-semibold', r.visible ? 'text-teal-700' : 'text-slate-400')}>
                      {r.visible ? 'Đang hiển thị' : 'Đang ẩn'}
                    </div>
                  ) : null}
                </td>
                <td className="px-3 py-2">
                  <BillingCell r={r} />
                </td>
                <td className="whitespace-nowrap px-3 py-2 text-xs text-slate-500">{formatDate(r.updatedAt, true)}</td>
                <td className="px-3 py-2 text-right">
                  <Link href={`${BASE}/${r.id}`} className="whitespace-nowrap font-semibold text-teal-700 hover:underline">
                    {r.status === 'PENDING' ? 'Duyệt →' : 'Quản lý →'}
                  </Link>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
