import type { Metadata } from 'next';
import Link from 'next/link';

import { getPublicBrokerDirectory } from '@/app/actions/personal-profile.actions';
import { siteUrl } from '@/lib/articles';
import { brokerLevelText, brokerProfilePath, BROKER_DIRECTORY_PATH } from '@/lib/broker-profile';
import { wardByCode } from '@/lib/map-seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Môi giới phòng trọ, nhà cho thuê tại Cần Thơ | LANDIFI',
  description:
    'Danh bạ môi giới đã xác thực trên LANDIFI: hồ sơ cá nhân, khu vực hoạt động, kinh nghiệm và tin cho thuê đang đăng tại Cần Thơ.',
  alternates: { canonical: BROKER_DIRECTORY_PATH },
};

function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return ((parts.at(-2)?.[0] ?? '') + (parts.at(-1)?.[0] ?? '')).toUpperCase() || '?';
}

/** Danh bạ môi giới: chỉ hồ sơ đã công khai + đã xác thực + hoàn thiện */
export default async function BrokerDirectoryPage() {
  const brokers = await getPublicBrokerDirectory();
  const base = siteUrl();
  const itemList = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Môi giới phòng trọ, nhà cho thuê tại Cần Thơ',
    itemListElement: brokers.map((b, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: `${base}${brokerProfilePath(b)}`,
      name: b.fullname,
    })),
  };

  return (
    <main className="min-h-screen bg-slate-50/60 pb-14">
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
            <b className="text-white">{brokers.length}</b> môi giới đang công khai hồ sơ
          </p>
        </div>
      </section>

      <div className="mx-auto mt-8 max-w-6xl px-4">
        {brokers.length ? (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {brokers.map((b) => {
              const ward = wardByCode(b.wardId);
              const area = b.serviceArea || ward?.fullName || 'Cần Thơ';
              return (
                <li key={b.publicCode}>
                  <Link
                    href={brokerProfilePath(b)}
                    className="group flex h-full gap-3.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-[0_14px_36px_-12px_rgba(15,23,42,0.25)]"
                  >
                    <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-teal-50 text-lg font-bold text-teal-800">
                      {b.avatarUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={b.avatarUrl} alt={b.fullname} loading="lazy" className="h-full w-full object-cover" />
                      ) : (
                        initials(b.fullname)
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-bold text-slate-900 group-hover:text-teal-700">
                        {b.fullname}
                      </span>
                      <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200">
                        ✓ {brokerLevelText(b.brokerLevel)}
                      </span>
                      {b.headline ? <span className="mt-1.5 line-clamp-2 block text-[13px] text-slate-600">{b.headline}</span> : null}
                      <span className="mt-1.5 block truncate text-[12px] text-slate-500">
                        📍 {area}
                        {b.yearsExperience ? ` · ${b.yearsExperience} năm kinh nghiệm` : ''}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center text-sm text-slate-500">
            Chưa có môi giới công khai hồ sơ.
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
  );
}
