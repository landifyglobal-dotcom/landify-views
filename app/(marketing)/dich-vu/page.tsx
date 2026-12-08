import {
  getServiceCategoriesAction,
  getServicePartnerAction,
  getServicePartnersAction,
} from '@/app/actions/service-partners.actions';
import {
  getSupportContactsAction,
  getSupportContactTypesAction,
} from '@/app/actions/support-contacts.actions';
import { MarketingHeader } from '@/components/layout/MarketingHeader';
import { SiteFooterConnected } from '@/components/layout/SiteFooterConnected';
import { PARTNER_PARAM, ServiceDirectoryResults } from '@/components/service-partners/ServiceDirectoryResults';
import { SupportContactsDirectory } from '@/components/service-partners/SupportContactsDirectory';
import { CAN_THO_WARDS_NEW_SORTED } from '@/lib/can-tho-admin-units';
import { resolveWardParamToCode, wardSlugByCode } from '@/lib/cantho-wards-geo-shared';
import { cn } from '@/lib/cn';
import { getAccessToken } from '@/lib/cookies';
import { wardName } from '@/lib/service-partners';
import { SUPPORT_CATEGORY_VALUE, SUPPORT_TYPE_PARAM } from '@/lib/support-contacts';
import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Dịch vụ hỗ trợ thuê trọ tại Cần Thơ — vận chuyển, sửa chữa, lắp đặt | LANDIFY',
  description:
    'Danh bạ đối tác đã kiểm duyệt: chuyển trọ, sửa chữa điện nước, lắp đặt máy lạnh, internet, vệ sinh phòng… theo từng xã / phường tại TP. Cần Thơ.',
};

const PAGE_SIZE = 12;

type SearchParams = {
  ward?: string;
  cat?: string;
  page?: string;
  [PARTNER_PARAM]?: string;
  [SUPPORT_TYPE_PARAM]?: string;
};

export default async function ServiceDirectoryPage({ searchParams }: { searchParams: SearchParams }) {
  // ?ward= nhận slug ("ninh-kieu") hoặc mã xã/phường — URL luôn dùng slug
  const wardCode = searchParams.ward ? resolveWardParamToCode(searchParams.ward) : null;
  const ward = Math.trunc(Number(wardCode)) || 0;
  const wardSlug = wardCode ? wardSlugByCode(wardCode) ?? wardCode : '';
  // Dịch vụ đặc biệt "Hỗ trợ / Cứu hộ": ?cat=ho-tro (&loai=<id phân loại>)
  const support = searchParams.cat === SUPPORT_CATEGORY_VALUE;
  const supportType = support ? Math.trunc(Number(searchParams[SUPPORT_TYPE_PARAM])) || 0 : 0;
  const cat = support ? 0 : Math.trunc(Number(searchParams.cat)) || 0;
  const page = Math.max(1, Math.trunc(Number(searchParams.page)) || 1);
  const openId = Math.trunc(Number(searchParams[PARTNER_PARAM])) || 0;
  const filtered = ward > 0 || cat > 0 || support;

  const [categories, data, overall, supportTypes, supportData] = await Promise.all([
    getServiceCategoriesAction(),
    support
      ? Promise.resolve({ items: [], total: 0, page: 1, limit: PAGE_SIZE })
      : getServicePartnersAction({ wardId: ward || null, categoryIds: cat ? [cat] : [], page, limit: PAGE_SIZE }),
    filtered ? getServicePartnersAction({ page: 1, limit: 1 }) : Promise.resolve(null),
    support ? getSupportContactTypesAction() : Promise.resolve([]),
    support ? getSupportContactsAction({ wardId: ward || null, typeId: supportType || null }) : Promise.resolve(null),
  ]);
  const totalAll = overall ? overall.total : data.total;
  const pages = Math.max(1, Math.ceil(data.total / data.limit));
  const activeCat = categories.find((c) => c.id === cat) ?? null;
  const isLoggedIn = Boolean(getAccessToken());
  const initialOpen = openId
    ? data.items.find((p) => p.id === openId) ?? (await getServicePartnerAction(openId))
    : null;

  const href = (p: { ward?: string; cat?: number | typeof SUPPORT_CATEGORY_VALUE; page?: number; type?: number }) => {
    const sp = new URLSearchParams();
    const w = p.ward ?? wardSlug;
    const c = p.cat ?? (support ? SUPPORT_CATEGORY_VALUE : cat);
    if (w) sp.set('ward', w);
    if (c) sp.set('cat', String(c));
    const t = p.type ?? supportType;
    if (c === SUPPORT_CATEGORY_VALUE && t) sp.set(SUPPORT_TYPE_PARAM, String(t));
    if ((p.page ?? 1) > 1) sp.set('page', String(p.page));
    const qs = sp.toString();
    return `/dich-vu${qs ? `?${qs}` : ''}`;
  };

  return (
    <>
    <MarketingHeader isLoggedIn={isLoggedIn} currentPath="/dich-vu" />
    <main className="bg-slate-50/60 pb-14">
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#0a2342] via-[#0d2e5c] to-[#123566] text-white">
        <div className="pointer-events-none absolute -right-24 -top-28 h-80 w-80 rounded-full bg-teal-400/20 blur-3xl" aria-hidden />
        <div className="pointer-events-none absolute -bottom-32 left-[-6rem] h-80 w-80 rounded-full bg-yellow-300/10 blur-3xl" aria-hidden />
        <div className="relative mx-auto max-w-6xl px-4 pb-24 pt-10 sm:pt-14">
          <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-teal-100 ring-1 ring-white/15">
            <span className="h-1.5 w-1.5 rounded-full bg-yellow-300" aria-hidden />
            Dịch vụ hỗ trợ thuê trọ · TP. Cần Thơ
          </p>
          <h1 className="mt-4 max-w-3xl text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
            Chuyển trọ, sửa chữa, lắp đặt —{' '}
            <span className="text-yellow-300">đúng người, đúng khu vực</span>
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-200 sm:text-base">
            Danh bạ đối tác đã được LANDIFY kiểm duyệt hồ sơ và giấy tờ hoạt động. Xem khu vực phục vụ trên bản đồ và
            liên hệ trực tiếp.
          </p>
          <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-[13px] text-slate-100">
            {['Hồ sơ & giấy tờ được kiểm duyệt', 'Lọc theo xã / phường bạn ở', 'Liên hệ trực tiếp, không qua trung gian'].map(
              (t) => (
                <li key={t} className="flex items-center gap-2">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-teal-400/25 text-teal-200">
                    <svg viewBox="0 0 20 20" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden>
                      <path d="m5 10.5 3 3 7-7" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                  {t}
                </li>
              ),
            )}
          </ul>
        </div>
      </section>

      <div className="relative z-10 mx-auto -mt-14 max-w-6xl space-y-7 px-4">
        {/* Tìm kiếm */}
        <form
          action="/dich-vu"
          className="grid gap-3 rounded-2xl bg-white p-3 shadow-[0_20px_50px_-20px_rgba(15,23,42,0.35)] ring-1 ring-slate-200 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end sm:p-4"
        >
          <SearchField label="Khu vực" icon="pin">
            <select name="ward" defaultValue={wardSlug} className={SELECT}>
              <option value="">Tất cả xã / phường</option>
              {CAN_THO_WARDS_NEW_SORTED.map((w) => (
                <option key={w.id} value={w.slug}>
                  {w.fullName}
                </option>
              ))}
            </select>
          </SearchField>
          <SearchField label="Tôi cần" icon="tool">
            <select name="cat" defaultValue={support ? SUPPORT_CATEGORY_VALUE : cat || ''} className={SELECT}>
              <option value="">Mọi dịch vụ</option>
              <option value={SUPPORT_CATEGORY_VALUE}>🆘 Hỗ trợ / Cứu hộ</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.icon ? `${c.icon} ` : ''}
                  {c.name}
                </option>
              ))}
            </select>
          </SearchField>
          <button className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-teal-600 px-6 text-sm font-bold text-white shadow-sm transition hover:bg-teal-700">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden>
              <circle cx="11" cy="11" r="6.5" />
              <path d="m16 16 4 4" strokeLinecap="round" />
            </svg>
            Tìm dịch vụ
          </button>
          <p className="text-xs text-slate-500 sm:col-span-3">
            <b className="text-slate-800">{totalAll.toLocaleString('vi-VN')}</b> đối tác đang hoạt động ·{' '}
            <b className="text-slate-800">{categories.length}</b> nhóm dịch vụ
          </p>
        </form>

        {/* Nhóm dịch vụ */}
        <nav aria-label="Nhóm dịch vụ" className="-mx-4 overflow-x-auto px-4 pb-1">
          <div className="flex w-max gap-2">
            <CategoryPill href={href({ cat: 0, page: 1 })} active={!cat && !support} icon="✨">
              Tất cả dịch vụ
            </CategoryPill>
            {/* Dịch vụ đặc biệt: danh bạ công an, cứu hộ, UBND, chữa cháy, công chứng… */}
            <CategoryPill
              href={href({ cat: SUPPORT_CATEGORY_VALUE, page: 1, type: 0 })}
              active={support}
              icon="🆘"
              tone="support"
            >
              Hỗ trợ / Cứu hộ
            </CategoryPill>
            {categories.map((c) => (
              <CategoryPill key={c.id} href={href({ cat: c.id, page: 1 })} active={cat === c.id} icon={c.icon}>
                {c.name}
              </CategoryPill>
            ))}
          </div>
        </nav>

        {support && supportData ? (
          <SupportContactsDirectory
            items={supportData.items}
            types={supportTypes}
            activeTypeId={supportType}
            wardLabel={ward ? wardName(ward) : null}
            typeHref={(t) => href({ cat: SUPPORT_CATEGORY_VALUE, type: t, page: 1 })}
          />
        ) : null}

        {/* Kết quả đối tác (ẩn khi đang xem Hỗ trợ / Cứu hộ) */}
        {!support ? (
          <section className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-slate-900 sm:text-xl">
                  {data.total.toLocaleString('vi-VN')} đối tác
                  {activeCat ? <span className="text-teal-700"> {activeCat.name.toLowerCase()}</span> : null}
                  {ward ? <span className="text-slate-700"> tại {wardName(ward)}</span> : null}
                </h2>
                <p className="text-[13px] text-slate-500">Bấm vào đối tác để xem hồ sơ và bản đồ khu vực hoạt động.</p>
              </div>
              {filtered ? (
                <Link href="/dich-vu" className="text-sm font-semibold text-teal-700 hover:underline">
                  Xoá bộ lọc
                </Link>
              ) : null}
            </div>

            {data.items.length ? (
              <ServiceDirectoryResults
                items={data.items}
                categories={categories}
                initialOpen={initialOpen}
                focusWardId={ward || null}
              />
            ) : (
              <>
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
                  <p className="text-4xl" aria-hidden>
                    🔎
                  </p>
                  <p className="mt-3 font-semibold text-slate-800">Chưa có đối tác phù hợp</p>
                  <p className="mt-1 text-sm text-slate-500">Thử chọn khu vực lân cận hoặc nhóm dịch vụ khác.</p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    {ward ? (
                      <Link
                        href={href({ ward: '', page: 1 })}
                        className="rounded-xl px-4 py-2 text-sm font-semibold text-teal-800 ring-1 ring-teal-200 hover:bg-teal-50"
                      >
                        Xem mọi khu vực
                      </Link>
                    ) : null}
                    {cat ? (
                      <Link
                        href={href({ cat: 0, page: 1 })}
                        className="rounded-xl px-4 py-2 text-sm font-semibold text-teal-800 ring-1 ring-teal-200 hover:bg-teal-50"
                      >
                        Xem mọi dịch vụ
                      </Link>
                    ) : null}
                  </div>
                </div>
                {/* Link chia sẻ tới đối tác ngoài bộ lọc hiện tại vẫn mở được hồ sơ */}
                {initialOpen ? (
                  <ServiceDirectoryResults items={[]} categories={categories} initialOpen={initialOpen} />
                ) : null}
              </>
            )}

            {pages > 1 ? <Pagination page={page} pages={pages} href={(p) => href({ page: p })} /> : null}
          </section>
        ) : null}

        {/* Kêu gọi đối tác */}
        <aside className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-teal-700 to-emerald-600 px-6 py-7 text-white sm:px-8">
          <div className="pointer-events-none absolute -right-10 -top-16 h-48 w-48 rounded-full bg-yellow-300/20 blur-2xl" aria-hidden />
          <div className="relative flex flex-wrap items-center justify-between gap-4">
            <div className="max-w-xl">
              <p className="text-lg font-bold">Bạn làm vận chuyển, sửa chữa, lắp đặt?</p>
              <p className="mt-1 text-sm text-teal-50">
                Đăng ký làm đối tác để được giới thiệu tới người thuê trọ đúng xã / phường bạn phục vụ.
              </p>
            </div>
            <Link
              href="/dashboard/doi-tac-dich-vu"
              className="inline-flex h-11 items-center rounded-xl bg-white px-5 text-sm font-bold text-teal-800 shadow-sm transition hover:bg-yellow-50"
            >
              Đăng ký làm đối tác →
            </Link>
          </div>
        </aside>
      </div>
    </main>
    <SiteFooterConnected note="Danh bạ dịch vụ hỗ trợ thuê trọ tại Cần Thơ." />
    </>
  );
}

const SELECT =
  'h-12 w-full appearance-none rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-9 text-sm font-medium text-slate-800 transition hover:border-slate-300 focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20';

function SearchField({ label, icon, children }: { label: string; icon: 'pin' | 'tool'; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block px-1 text-[11px] font-bold uppercase tracking-[0.1em] text-slate-400">{label}</span>
      <span className="relative block">
        <svg
          viewBox="0 0 24 24"
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-teal-600"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden
        >
          {icon === 'pin' ? (
            <>
              <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z" strokeLinejoin="round" />
              <circle cx="12" cy="9.5" r="2.5" />
            </>
          ) : (
            <path
              d="M14.7 6.3a4 4 0 0 0-5.4 5.2L4 16.8V20h3.2l5.3-5.3a4 4 0 0 0 5.2-5.4l-2.6 2.6-2.2-.6-.6-2.2 2.4-2.8Z"
              strokeLinejoin="round"
            />
          )}
        </svg>
        {children}
        <svg
          viewBox="0 0 20 20"
          className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden
        >
          <path d="m6 8 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    </label>
  );
}

function CategoryPill({
  href,
  active,
  icon,
  tone = 'default',
  children,
}: {
  href: string;
  active: boolean;
  icon?: string | null;
  /** support = dịch vụ đặc biệt Hỗ trợ / Cứu hộ (tông đỏ) */
  tone?: 'default' | 'support';
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-semibold transition',
        tone === 'support'
          ? active
            ? 'bg-rose-600 text-white shadow-sm'
            : 'bg-rose-50 text-rose-700 ring-1 ring-rose-200 hover:bg-rose-100'
          : active
            ? 'bg-teal-700 text-white shadow-sm'
            : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-teal-50 hover:text-teal-800 hover:ring-teal-200',
      )}
    >
      {icon ? <span aria-hidden>{icon}</span> : null}
      {children}
    </Link>
  );
}

function Pagination({ page, pages, href }: { page: number; pages: number; href: (p: number) => string }) {
  const nums = [...new Set([1, page - 1, page, page + 1, pages])].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  const btn = 'inline-flex h-9 min-w-9 items-center justify-center rounded-xl px-3 text-sm font-semibold transition';
  return (
    <nav className="flex flex-wrap items-center justify-center gap-1.5 pt-2" aria-label="Phân trang">
      {page > 1 ? (
        <Link href={href(page - 1)} className={cn(btn, 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50')}>
          ←
        </Link>
      ) : null}
      {nums.map((n, i) => (
        <span key={n} className="contents">
          {i > 0 && n - nums[i - 1] > 1 ? <span className="px-1 text-slate-400">…</span> : null}
          <Link
            href={href(n)}
            aria-current={n === page ? 'page' : undefined}
            className={cn(btn, n === page ? 'bg-teal-700 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50')}
          >
            {n}
          </Link>
        </span>
      ))}
      {page < pages ? (
        <Link href={href(page + 1)} className={cn(btn, 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50')}>
          →
        </Link>
      ) : null}
    </nav>
  );
}
