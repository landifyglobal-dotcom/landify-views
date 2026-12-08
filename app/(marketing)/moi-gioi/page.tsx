import type { Metadata } from 'next';
import Link from 'next/link';

import { getPublicBrokerDirectory } from '@/app/actions/personal-profile.actions';
import { BrokerCard } from '@/components/listings/BrokerCard';
import { MarketingHeader } from '@/components/layout/MarketingHeader';
import { SiteFooterConnected } from '@/components/layout/SiteFooterConnected';
import { siteUrl } from '@/lib/articles';
import { getAccessToken } from '@/lib/cookies';
import {
  brokerAreaOptions,
  brokerCoversWard,
  brokerProfilePath,
  BROKER_AREA_PARAM,
  BROKER_DIRECTORY_PATH,
} from '@/lib/broker-profile';
import { CAN_THO_WARDS_NEW } from '@/lib/can-tho-admin-units';

export const dynamic = 'force-dynamic';

const baseMetadata: Metadata = {
  title: 'Môi giới phòng trọ, nhà cho thuê tại Cần Thơ | LANDIFI',
  description:
    'Danh bạ môi giới đã xác thực trên LANDIFI: hồ sơ cá nhân, khu vực hoạt động, kinh nghiệm và tin cho thuê đang đăng tại Cần Thơ.',
  alternates: { canonical: BROKER_DIRECTORY_PATH },
};

type PageProps = { searchParams: Record<string, string | string[] | undefined> };

function selectedWard(searchParams: PageProps['searchParams']) {
  const raw = searchParams[BROKER_AREA_PARAM];
  const slug = (Array.isArray(raw) ? raw[0] : raw)?.trim();
  return slug ? (CAN_THO_WARDS_NEW.find((w) => w.slug === slug) ?? null) : null;
}

/** Trang đã lọc theo khu vực là biến thể của danh bạ — không lập chỉ mục riêng */
export function generateMetadata({ searchParams }: PageProps): Metadata {
  const ward = selectedWard(searchParams);
  if (!ward) return baseMetadata;
  return {
    ...baseMetadata,
    title: `Môi giới hoạt động tại ${ward.fullName} | LANDIFI`,
    robots: { index: false, follow: true },
  };
}

/** Danh bạ môi giới: chỉ hồ sơ đã công khai + đã xác thực + hoàn thiện */
export default async function BrokerDirectoryPage({ searchParams }: PageProps) {
  const allBrokers = await getPublicBrokerDirectory();
  const areaOptions = brokerAreaOptions(allBrokers);
  const ward = selectedWard(searchParams);
  // Giữ thứ tự ưu tiên của backend (điểm uy tín → cấp môi giới), chỉ lọc bớt
  const brokers = ward ? allBrokers.filter((b) => brokerCoversWard(b, ward)) : allBrokers;
  const isLoggedIn = Boolean(getAccessToken());
  const base = siteUrl();
  const itemList = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Môi giới phòng trọ, nhà cho thuê tại Cần Thơ',
    itemListElement: allBrokers.map((b, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: `${base}${brokerProfilePath(b)}`,
      name: b.fullname,
    })),
  };

  return (
    <>
    <MarketingHeader isLoggedIn={isLoggedIn} currentPath={BROKER_DIRECTORY_PATH} />
    <main className="min-h-[60vh] bg-slate-50/60 pb-14">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemList).replace(/</g, '\\u003c') }}
      />
      <section className="relative overflow-hidden bg-gradient-to-br from-[#0a2342] via-[#0d2e5c] to-[#123566] text-white">
        <div className="pointer-events-none absolute -top-28 -right-24 h-80 w-80 rounded-full bg-teal-400/20 blur-3xl" aria-hidden />
        <div className="relative mx-auto max-w-6xl px-4 pt-10 pb-12 sm:pt-14">
          <nav aria-label="Breadcrumb" className="text-xs text-teal-100/80">
            <Link href="/" className="hover:underline">
              Trang chủ
            </Link>{' '}
            › <span className="text-white">Môi giới</span>
          </nav>
          <h1 className="mt-3 max-w-3xl text-3xl leading-tight font-extrabold tracking-tight sm:text-4xl">
            Môi giới phòng trọ, nhà cho thuê tại <span className="text-yellow-300">Cần Thơ</span>
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-200 sm:text-base">
            Môi giới đã xác thực danh tính trên LANDIFI. Xem hồ sơ, khu vực hoạt động, kinh nghiệm và các tin cho thuê đang
            đăng trước khi liên hệ.
          </p>
          <p className="mt-4 text-sm text-teal-100">
            <b className="text-white">{brokers.length}</b>
            {ward ? ` môi giới hoạt động tại ${ward.fullName}` : ' môi giới đang công khai hồ sơ'}
            {ward ? <span className="text-teal-100/70"> (trong tổng {allBrokers.length})</span> : null}
          </p>
        </div>
      </section>

      <div className="mx-auto mt-8 max-w-6xl px-4">
        {areaOptions.length > 0 ? (
          <nav
            aria-label="Lọc môi giới theo khu vực hoạt động"
            className="mb-6 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4"
          >
            <p className="mb-2 text-[11px] font-bold tracking-[0.14em] text-slate-400 uppercase">Khu vực hoạt động</p>
            <div className="flex flex-wrap gap-2">
              {[
                { key: 'all', label: 'Tất cả', count: allBrokers.length, href: BROKER_DIRECTORY_PATH, active: !ward },
                ...areaOptions.map((o) => ({
                  key: o.ward.id,
                  label: o.ward.name,
                  count: o.count,
                  href: `${BROKER_DIRECTORY_PATH}?${BROKER_AREA_PARAM}=${o.ward.slug}`,
                  active: ward?.id === o.ward.id,
                })),
              ].map((chip) => (
                <Link
                  key={chip.key}
                  href={chip.href}
                  scroll={false}
                  aria-current={chip.active ? 'true' : undefined}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-semibold transition ${
                    chip.active
                      ? 'border-[#115E59] bg-[#115E59] text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-teal-300 hover:bg-teal-50'
                  }`}
                >
                  {chip.label}
                  <span
                    className={`rounded-full px-1.5 text-[11px] tabular-nums ${chip.active ? 'bg-white/20' : 'bg-slate-100 text-slate-500'}`}
                  >
                    {chip.count}
                  </span>
                </Link>
              ))}
            </div>
          </nav>
        ) : null}

        {brokers.length ? (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {brokers.map((b) => (
              <li key={b.publicCode}>
                <BrokerCard broker={b} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center text-sm text-slate-500">
            {ward ? `Chưa có môi giới công khai hồ sơ hoạt động tại ${ward.fullName}.` : 'Chưa có môi giới công khai hồ sơ.'}
          </p>
        )}

        <aside className="mt-10 rounded-3xl bg-gradient-to-r from-teal-700 to-emerald-600 px-6 py-6 text-white sm:px-8">
          <p className="text-lg font-bold">Bạn là môi giới?</p>
          <p className="mt-1 text-sm text-teal-50">
            Xác thực môi giới và hoàn thiện hồ sơ cá nhân để xuất hiện tại đây và trên Google khi khách tìm tên bạn.
          </p>
          <Link
            href="/dashboard/settings?tab=public-profile"
            className="mt-4 inline-flex h-10 items-center rounded-xl bg-white px-4 text-sm font-bold text-teal-800 hover:bg-yellow-50"
          >
            Tạo hồ sơ môi giới →
          </Link>
        </aside>
      </div>
    </main>
    <SiteFooterConnected note="Danh bạ môi giới phòng trọ, nhà cho thuê tại Cần Thơ." />
    </>
  );
}
