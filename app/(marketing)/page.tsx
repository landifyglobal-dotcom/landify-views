import { filterTopicGlyph, Glyph } from '@/components/icons/FilterIcons';
import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { SiteFooterConnected } from '@/components/layout/SiteFooterConnected';
import { NavDropdown } from '@/components/layout/NavDropdown';
import { HeroWardsCountMap } from '@/components/marketing/HeroWardsCountMap';
import { PostListingButton } from '@/components/marketing/PostListingButton';
import { getAmenityFilterGroupsForPublic } from '@/app/actions/admin-amenities.actions';
import { getPublicBrokerDirectory } from '@/app/actions/personal-profile.actions';
import { BrokerCard } from '@/components/listings/BrokerCard';
import { BROKER_DIRECTORY_PATH } from '@/lib/broker-profile';
import { getAccessToken } from '@/lib/cookies';
import { MARKETING_NAV_LINKS as NAV_LINKS } from '@/lib/marketing-nav';
import './home-landing.css';
import { BRAND_LOGO, BRAND_LOGO_SIZE, BRAND_NAME } from '@/lib/brand';

const GOALS = [
  {
    title: 'Quy tụ thông tin',
    body: 'Gom tin phòng trọ đang phân tán về một nền tảng thống nhất cho Cần Thơ.',
    accent: 'blue' as const,
  },
  {
    title: 'Trực quan trên bản đồ',
    body: 'Nhìn vị trí phòng và môi trường xung quanh trên bản đồ số thay vì chỉ đọc địa chỉ chữ.',
    accent: 'amber' as const,
  },
  {
    title: 'Lọc & so sánh nhanh',
    body: 'Lọc theo giá, diện tích, loại phòng, tiện nghi, an ninh, tin đặc biệt và chi phí đi kèm.',
    accent: 'mint' as const,
  },
  {
    title: 'Tin đáng tin cậy',
    body: 'Kiểm duyệt trước khi đăng, báo cáo tin xấu, phân biệt chủ nhà / ở ghép / môi giới đã xác minh.',
    accent: 'blue' as const,
  },
] as const;

const MAP_FEATURES = [
  {
    title: 'Tìm kiếm theo vùng chọn',
    body: 'Khoanh vùng trực tiếp trên bản đồ hoặc ghim một điểm và chọn bán kính — chỉ hiện phòng trọ nằm trong khu vực bạn quan tâm.',
    accent: 'measure' as const,
    href: '/maps',
  },
  {
    title: 'Tin đăng phòng trọ',
    body: 'Xem tin cho thuê ghim đúng vị trí trên bản đồ, đính kèm ảnh và chi phí đi kèm — lọc giá, diện tích, tiện nghi.',
    accent: 'listings' as const,
    href: '/tin-dang-tro',
  },
  {
    title: 'Tiện ích lân cận',
    body: 'Xem trường học, chợ, siêu thị, bệnh viện trong bán kính 1–5 km quanh phòng trọ để so sánh vị trí nhanh.',
    accent: 'nearby' as const,
    href: '/maps',
  },
] as const;

const FILTERS = [
  'Khoảng giá',
  'Diện tích',
  'Loại phòng',
  'Khu vực',
  'Tiện nghi',
  'An ninh',
  'Tin đặc biệt',
  'Đặt cọc',
  'Điện / nước',
  'Phí dịch vụ',
] as const;

const FILTER_SUMMARY_FALLBACK =
  'Đặt cọc, điện, nước, phí dịch vụ, an ninh và tin đặc biệt được tách thành trường riêng để lọc và so sánh trực tiếp — không còn ẩn trong mô tả.';

const TRUST = [
  {
    title: 'Kiểm duyệt & báo cáo',
    body: 'Mọi tin phải qua quản trị viên trước khi công khai. Người dùng có thể báo cáo tin sai hoặc dấu hiệu lừa đảo.',
    accent: 'mint' as const,
  },
  {
    title: 'Ba nhóm người đăng',
    body: 'Chủ nhà, người thuê tìm ở ghép/sang nhượng, và môi giới đã xác minh danh tính — gắn nhãn rõ ràng trên tin.',
    accent: 'amber' as const,
  },
  {
    title: 'Hiệu lực 30 ngày',
    body: 'Tin hết hạn nếu không gia hạn. Loại bỏ tin cũ, bảo đảm những tin còn hiển thị đang thực sự được sử dụng.',
    accent: 'blue' as const,
  },
] as const;

const STEPS = [
  {
    n: '01',
    title: 'Mở bản đồ',
    body: 'Vào trang Bản đồ hoặc Tin đăng. Zoom đến khu vực gần trường hoặc nơi làm việc tại Cần Thơ.',
  },
  {
    n: '02',
    title: 'Chọn bộ lọc',
    body: 'Lọc bán kính, giá, diện tích, loại phòng, tiện nghi, an ninh và tin đặc biệt theo nhu cầu.',
  },
  {
    n: '03',
    title: 'Nhận kết quả',
    body: 'Xem vị trí trên bản đồ, so sánh tin, tiện ích xung quanh và liên hệ nguồn tin đã gắn nhãn.',
  },
] as const;

function SectionHeading({
  label,
  title,
  subtitle,
}: {
  label: string;
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className="text-xs font-bold tracking-[0.18em] text-slate-400 uppercase">{label}</p>
      <h2 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] text-[var(--home-ink)] sm:text-3xl">
        {title}
      </h2>
      {subtitle ? (
        <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-500 sm:text-[15px]">
          {subtitle}
        </p>
      ) : null}
    </div>
  );
}

function AccentIcon({
  accent,
  children,
}: {
  accent: 'blue' | 'amber' | 'mint';
  children: ReactNode;
}) {
  const wrap =
    accent === 'amber'
      ? 'bg-amber-100 text-amber-700'
      : accent === 'mint'
        ? 'bg-emerald-100 text-emerald-700'
        : 'bg-teal-100 text-[var(--home-blue)]';
  return (
    <span className={`inline-flex h-9 w-9 items-center justify-center rounded-lg ${wrap}`}>
      {children}
    </span>
  );
}

function GoalIcon({ index }: { index: number }) {
  const common = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.75,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className: 'h-4 w-4',
    'aria-hidden': true,
  };
  if (index === 0) {
    return (
      <svg {...common}>
        <path d="M4 7h16M4 12h10M4 17h13" />
        <circle cx="18.5" cy="12" r="1.5" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (index === 1) {
    return (
      <svg {...common}>
        <path d="M12 21s7-5.2 7-11a7 7 0 1 0-14 0c0 5.8 7 11 7 11Z" />
        <circle cx="12" cy="10" r="2.25" />
      </svg>
    );
  }
  if (index === 2) {
    return (
      <svg {...common}>
        <path d="M4 6h16l-6 7.2V19l-4 2v-7.8L4 6Z" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M12 3 5 6v5.5c0 4.4 2.9 7.6 7 8.5 4.1-.9 7-4.1 7-8.5V6l-7-3Z" />
      <path d="m9.2 12.2 1.9 1.9 3.8-4" />
    </svg>
  );
}

function TrustIcon({ index }: { index: number }) {
  const common = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className: 'h-4 w-4',
    'aria-hidden': true,
  };
  if (index === 0) {
    return (
      <svg {...common}>
        <path d="M12 3 5 6v5.5c0 4.4 2.9 7.6 7 8.5 4.1-.9 7-4.1 7-8.5V6l-7-3Z" />
        <path d="m9.2 12.2 1.9 1.9 3.8-4" />
      </svg>
    );
  }
  if (index === 1) {
    return (
      <svg {...common}>
        <circle cx="9" cy="8" r="2.5" />
        <circle cx="16" cy="9" r="2" />
        <path d="M4 18c.8-2.4 2.7-3.8 5-3.8s4.2 1.4 5 3.8" />
        <path d="M13.5 14.5c1.1-.7 2.4-1 3.7-1 1.7 0 3.1.7 4 2" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v4l2.5 1.5" />
    </svg>
  );
}

function ToolCardIllustration({ accent }: { accent: 'measure' | 'listings' | 'nearby' }) {
  if (accent === 'measure') {
    return (
      <svg viewBox="0 0 280 150" className="h-full w-full" aria-hidden>
        <defs>
          <linearGradient id="tool-map-a" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#d9ebf8" />
            <stop offset="100%" stopColor="#b7d7ef" />
          </linearGradient>
        </defs>
        <rect width="280" height="150" rx="12" fill="url(#tool-map-a)" />
        <path
          d="M0 98h280M40 0v150M90 0v150M140 0v150M190 0v150M240 0v150"
          stroke="#9ec4e4"
          strokeWidth="1"
          opacity="0.55"
        />
        <path
          d="M58 108 L118 42 L198 58 L168 118 Z"
          fill="rgba(15, 118, 110,0.22)"
          stroke="#0F766E"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        {[
          [58, 108],
          [118, 42],
          [198, 58],
          [168, 118],
        ].map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="5" fill="#fff" stroke="#0F766E" strokeWidth="2" />
        ))}
        <g>
          <rect x="92" y="18" rx="6" width="78" height="22" fill="#115E59" />
          <text x="131" y="33" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="700">
            24 m²
          </text>
        </g>
        <text x="88" y="88" fill="#0F766E" fontSize="9" fontWeight="600">
          12 m
        </text>
        <text x="175" y="98" fill="#0F766E" fontSize="9" fontWeight="600">
          8 m
        </text>
      </svg>
    );
  }

  if (accent === 'listings') {
    return (
      <svg viewBox="0 0 280 150" className="h-full w-full" aria-hidden>
        <defs>
          <linearGradient id="tool-map-b" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stopColor="#F0FDFA" />
            <stop offset="100%" stopColor="#cfe4f6" />
          </linearGradient>
        </defs>
        <rect width="280" height="150" rx="12" fill="url(#tool-map-b)" />
        <path
          d="M0 110 Q70 90 140 105 T280 95"
          fill="none"
          stroke="#9ec4e4"
          strokeWidth="8"
          opacity="0.45"
        />
        <path
          d="M0 70 Q90 55 160 78 T280 60"
          fill="none"
          stroke="#b7d7ef"
          strokeWidth="14"
          opacity="0.35"
        />
        {[
          [62, 88],
          [128, 70],
          [198, 92],
          [236, 64],
        ].map(([x, y], i) => (
          <g key={`${x}-${y}`}>
            <path
              d={`M${x} ${y} c0-10 8-18 18-18 s18 8 18 18 c0 14-18 28-18 28 s-18-14-18-28z`}
              fill={i === 1 ? '#F59E0B' : '#0F766E'}
            />
            <circle cx={x + 18} cy={y - 8} r="5" fill="#fff" />
          </g>
        ))}
        <g>
          <rect x="108" y="18" rx="10" width="118" height="52" fill="#fff" stroke="#d7e6f4" />
          <rect x="116" y="26" rx="6" width="36" height="36" fill="#F0FDFA" />
          <rect x="124" y="38" width="20" height="14" rx="2" fill="#0F766E" opacity="0.35" />
          <text x="160" y="40" fill="#115E59" fontSize="11" fontWeight="800">
            3,0 tr
          </text>
          <text x="160" y="56" fill="#64748b" fontSize="9">
            24 m² · Cái Răng
          </text>
        </g>
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 280 150" className="h-full w-full" aria-hidden>
      <defs>
        <linearGradient id="tool-map-c" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#CCFBF1" />
          <stop offset="100%" stopColor="#d5eef8" />
        </linearGradient>
      </defs>
      <rect width="280" height="150" rx="12" fill="url(#tool-map-c)" />
      <circle
        cx="140"
        cy="78"
        r="46"
        fill="rgba(15, 118, 110,0.12)"
        stroke="#0F766E"
        strokeWidth="2"
        strokeDasharray="4 4"
      />
      <circle cx="140" cy="78" r="6" fill="#F59E0B" stroke="#fff" strokeWidth="2" />
      {[
        { x: 96, y: 52, label: 'Trường' },
        { x: 178, y: 48, label: 'Chợ' },
        { x: 188, y: 98, label: 'Siêu thị' },
        { x: 88, y: 102, label: 'BV' },
      ].map((item) => (
        <g key={item.label}>
          <rect x={item.x} y={item.y} rx="6" width="44" height="18" fill="#fff" stroke="#c5ddef" />
          <text
            x={item.x + 22}
            y={item.y + 12}
            textAnchor="middle"
            fill="#115E59"
            fontSize="8"
            fontWeight="700"
          >
            {item.label}
          </text>
        </g>
      ))}
    </svg>
  );
}

function ToolCardIcon({ accent }: { accent: 'measure' | 'listings' | 'nearby' }) {
  const mapped = accent === 'listings' ? 'amber' : accent === 'nearby' ? 'mint' : 'blue';
  return (
    <AccentIcon accent={mapped}>
      {accent === 'measure' ? (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden>
          <path d="M4 17 17 4M8 4h4M4 8v4M14 20l6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : accent === 'listings' ? (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden>
          <path d="M4 10.5 12 4l8 6.5V20H4V10.5Z" strokeLinejoin="round" />
          <path d="M10 20v-6h4v6" strokeLinecap="round" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden>
          <circle cx="12" cy="12" r="3" />
          <path
            d="M12 5v2M12 17v2M5 12h2M17 12h2M7.2 7.2l1.4 1.4M15.4 15.4l1.4 1.4M7.2 16.8l1.4-1.4M15.4 8.6l1.4-1.4"
            strokeLinecap="round"
          />
        </svg>
      )}
    </AccentIcon>
  );
}

export default async function HomePage() {
  const [amenityPublic, brokerDirectory] = await Promise.all([
    getAmenityFilterGroupsForPublic(),
    getPublicBrokerDirectory(),
  ]);
  const featuredBrokers = brokerDirectory.slice(0, 6);
  const isLoggedIn = Boolean(getAccessToken());
  const filterLabels =
    amenityPublic.marketingFilters?.length > 0
      ? amenityPublic.marketingFilters
      : [...FILTERS];
  const filterSummary =
    amenityPublic.marketingSummary?.trim() || FILTER_SUMMARY_FALLBACK;

  return (
    <div className="home-landing relative min-h-screen overflow-x-hidden bg-[var(--home-paper)] text-slate-900">
      <header className="sticky top-0 z-40 border-b border-teal-100/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <Link href="/" className="min-w-0 shrink" aria-label={`Trang chủ ${BRAND_NAME}`}>
            <Image
              src={BRAND_LOGO.horizontal}
              alt={BRAND_NAME}
              width={BRAND_LOGO_SIZE.horizontal.width}
              height={BRAND_LOGO_SIZE.horizontal.height}
              className="h-10 w-auto max-w-full sm:h-12 lg:h-14"
              priority
            />
          </Link>

          <nav className="ml-2 hidden flex-1 items-center justify-center gap-3 text-[13px] font-semibold whitespace-nowrap md:flex lg:gap-6 lg:text-sm xl:gap-8">
            {NAV_LINKS.map((link) =>
              link.children ? (
                <NavDropdown key={link.href} link={link} className="home-nav-link" />
              ) : link.href.startsWith('#') ? (
                <a key={link.href} href={link.href} className="home-nav-link">
                  {link.label}
                </a>
              ) : (
                <Link key={link.href} href={link.href} className="home-nav-link">
                  {link.label}
                </Link>
              ),
            )}
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
            <nav className="flex items-center gap-0.5 md:hidden">
              <Link
                href="/tin-dang-tro"
                className="rounded-md px-1.5 py-1.5 text-xs font-semibold whitespace-nowrap text-[var(--home-ink)]/80 min-[380px]:px-2"
              >
                Tin
              </Link>
              {NAV_LINKS.filter((l) => l.children).map((link) => (
                <NavDropdown
                  key={link.href}
                  link={link}
                  align="right"
                  className="rounded-md py-1.5 pl-1.5 text-xs font-semibold whitespace-nowrap text-[var(--home-ink)]/80 min-[380px]:pl-2"
                />
              ))}
            </nav>
            <PostListingButton
              isLoggedIn={isLoggedIn}
              className="rounded-lg bg-[var(--home-yellow)] px-3 py-2 text-sm font-bold whitespace-nowrap text-[var(--home-ink)] transition hover:brightness-105 sm:px-3.5"
            />
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden bg-[var(--home-paper)]">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: `
              radial-gradient(ellipse 55% 50% at 22% 42%, rgba(232,243,252,0.9) 0%, transparent 68%),
              radial-gradient(ellipse 48% 46% at 78% 50%, rgba(230,246,241,0.45) 0%, transparent 65%),
              linear-gradient(180deg, #f7fafc 0%, #F8FAFC 100%)
            `,
          }}
        />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.14]"
          style={{
            backgroundImage:
              'linear-gradient(rgba(15, 118, 110,0.28) 1px, transparent 1px), linear-gradient(90deg, rgba(15, 118, 110,0.28) 1px, transparent 1px)',
            backgroundSize: '56px 56px',
          }}
        />

        <div className="relative z-10 mx-auto grid max-w-6xl items-center gap-5 px-4 py-8 sm:px-6 sm:py-10 lg:grid-cols-12 lg:gap-5 lg:px-8 lg:py-11">
          <div className="lg:col-span-5">
            <div className="home-anim-brand relative">
              {/* Quầng sáng thương hiệu phía sau logo */}
              <span
                className="pointer-events-none absolute -top-6 -left-8 h-36 w-72 rounded-full bg-[radial-gradient(closest-side,rgba(15,118,110,0.16),transparent)] blur-xl sm:h-44 sm:w-96"
                aria-hidden
              />
              <Image
                src={BRAND_LOGO.horizontal}
                alt={BRAND_NAME}
                width={BRAND_LOGO_SIZE.horizontal.width}
                height={BRAND_LOGO_SIZE.horizontal.height}
                className="relative h-16 w-auto max-w-full drop-shadow-[0_10px_24px_rgba(15,118,110,0.22)] sm:h-20 lg:h-24"
                priority
              />
              <p className="relative mt-4 inline-flex items-center gap-2 rounded-full border border-teal-200/70 bg-white/80 px-3 py-1.5 text-[11px] font-bold tracking-[0.18em] text-[var(--home-blue)] uppercase shadow-sm backdrop-blur sm:text-xs">
                <span className="h-2 w-2 rounded-full bg-[#F59E0B]" aria-hidden />
                Cần Thơ · Bản đồ phòng trọ
              </p>
            </div>

            <h1 className="home-anim-1 mt-2 font-display text-[1.7rem] font-extrabold leading-[1.12] tracking-[-0.03em] text-[var(--home-ink)] sm:text-[2.35rem] lg:text-[2.55rem]">
              Tìm phòng trọ trên bản đồ
            </h1>

            <p className="home-anim-2 mt-3 text-[15px] leading-relaxed text-slate-600 sm:leading-6">
              Tin đăng có vị trí thật tại Cần Thơ — lọc bán kính, giá &amp; tiện nghi, ưu tiên
              nguồn tin đã kiểm duyệt.
            </p>

            <div className="home-anim-3 mt-5 flex flex-wrap items-center gap-3">
              <Link
                href="/maps"
                className="inline-flex items-center justify-center rounded-full bg-[var(--home-blue)] px-6 py-3 text-sm font-bold text-white transition hover:bg-[var(--home-blue-bright)] sm:text-base"
              >
                Mở bản đồ tìm trọ
              </Link>
              <Link
                href="/tin-dang-tro"
                className="inline-flex items-center justify-center rounded-full border border-[var(--home-blue)]/25 bg-white/80 px-6 py-3 text-sm font-semibold text-[var(--home-blue)] backdrop-blur-sm transition hover:border-[var(--home-blue)] hover:bg-white sm:text-base"
              >
                Xem tin đăng
              </Link>
            </div>
          </div>

          <div className="home-anim-3 min-w-0 lg:col-span-7 lg:-mr-2">
            <HeroWardsCountMap />
          </div>
        </div>
      </section>

      {/* Công cụ */}
      <section id="cong-cu" className="home-section scroll-mt-20 bg-white">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            label="Công cụ hỗ trợ"
            title="Làm việc nhanh trên bản đồ"
            subtitle="Tìm theo vùng chọn, xem tin đăng và tiện ích xung quanh — mọi thứ gắn đúng vị trí thực tế."
          />

          <div className="mt-8 grid gap-4 md:grid-cols-3 md:gap-5">
            {MAP_FEATURES.map((f) => (
              <Link key={f.title} href={f.href} className="home-card group flex flex-col overflow-hidden">
                <div className="aspect-[280/150] overflow-hidden bg-slate-50 p-3 pb-0">
                  <div className="h-full overflow-hidden rounded-xl">
                    <ToolCardIllustration accent={f.accent} />
                  </div>
                </div>
                <div className="flex flex-1 flex-col gap-3 p-5 pt-4">
                  <ToolCardIcon accent={f.accent} />
                  <div>
                    <h3 className="font-display text-lg font-bold tracking-[-0.02em] text-[var(--home-ink)] group-hover:text-[var(--home-blue)]">
                      {f.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{f.body}</p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Mục tiêu */}
      <section id="muc-tieu" className="home-section scroll-mt-20 bg-[var(--home-paper)]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            label="Nền tảng"
            title="Bốn mục tiêu của LANDIFI"
            subtitle="Từ tin rao vặt phân tán đến trải nghiệm tìm trọ tập trung, trực quan và đáng tin."
          />

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:gap-5">
            {GOALS.map((goal, i) => (
              <article key={goal.title} className="home-card p-5">
                <div className="flex items-start justify-between gap-3">
                  <AccentIcon accent={goal.accent}>
                    <GoalIcon index={i} />
                  </AccentIcon>
                  <span className="inline-flex h-8 min-w-8 items-center justify-center rounded-lg bg-[var(--home-blue)] px-2 font-display text-xs font-extrabold text-white">
                    0{i + 1}
                  </span>
                </div>
                <h3 className="mt-4 font-display text-lg font-bold tracking-[-0.02em] text-[var(--home-ink)]">
                  {goal.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{goal.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Bộ lọc */}
      <section id="bo-loc" className="home-section scroll-mt-20 bg-white">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            label="Bộ lọc"
            title="Lọc nâng cao & so sánh tin"
            subtitle={filterSummary}
          />

          <div className="home-card mx-auto mt-8 max-w-4xl p-5 sm:p-6">
            <div className="flex flex-wrap justify-center gap-2">
              {filterLabels.map((label) => (
                <span
                  key={label}
                  className="inline-flex items-center gap-1.5 rounded-full border border-teal-100 bg-[var(--home-sky)] py-1.5 pr-3 pl-2 text-xs font-semibold text-[var(--home-ink)]"
                >
                  <Glyph name={filterTopicGlyph(label)} className="h-4 w-4 text-[#0F766E]" />
                  {label}
                </span>
              ))}
            </div>
            <div className="mt-5 flex justify-center">
              <Link
                href="/maps"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--home-blue)] transition hover:underline"
              >
                Thử lọc trên bản đồ
                <span aria-hidden>→</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Tin cậy */}
      <section id="tin-cay" className="home-section scroll-mt-20 bg-[var(--home-paper)]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            label="Tin cậy"
            title="Nâng cao độ tin cậy của thông tin"
            subtitle="Ba biện pháp giúp người thuê đánh giá đúng nguồn tin và giảm rủi ro tin ảo, tin hết hạn."
          />

          <div className="mt-8 grid gap-4 md:grid-cols-3 md:gap-5">
            {TRUST.map((item, i) => (
              <article key={item.title} className="home-card p-5">
                <AccentIcon accent={item.accent}>
                  <TrustIcon index={i} />
                </AccentIcon>
                <h3 className="mt-4 font-display text-lg font-bold tracking-[-0.02em] text-[var(--home-ink)]">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{item.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 3 bước */}
      <section id="cach-dung" className="home-section scroll-mt-20 bg-white">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            label="Cách dùng"
            title="Dùng ngay trong 3 bước"
            subtitle="Không cần cài đặt phức tạp — truy cập ngay trên trình duyệt web."
          />

          <ol className="mt-8 grid gap-4 sm:grid-cols-3 sm:gap-5">
            {STEPS.map((step) => (
              <li key={step.n} className="home-card flex flex-col items-center p-5 text-center sm:p-6">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--home-blue)] font-display text-sm font-extrabold tracking-wide text-white">
                  {step.n}
                </span>
                <h3 className="mt-4 font-display text-lg font-bold text-[var(--home-ink)]">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-500">{step.body}</p>
              </li>
            ))}
          </ol>

          <div className="mt-8 flex justify-center">
            <Link
              href="/maps"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[var(--home-blue)] px-7 py-3 text-sm font-bold text-white transition hover:bg-[var(--home-blue-bright)]"
            >
              Bắt đầu miễn phí
              <span aria-hidden>→</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Hồ sơ môi giới — chỉ hiện khi đã có môi giới công khai hồ sơ */}
      {featuredBrokers.length > 0 ? (
        <section id="moi-gioi" className="home-section scroll-mt-20 bg-[var(--home-paper)]">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <SectionHeading
              label="Hồ sơ môi giới"
              title="Môi giới đã xác thực trên LANDIFI"
              subtitle="Xem hồ sơ, khu vực hoạt động, kinh nghiệm và các tin đang đăng trước khi liên hệ."
            />

            <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 md:gap-5">
              {featuredBrokers.map((b) => (
                <li key={b.publicCode}>
                  <BrokerCard broker={b} tone="home" />
                </li>
              ))}
            </ul>

            <div className="mt-8 flex justify-center">
              <Link
                href={BROKER_DIRECTORY_PATH}
                className="inline-flex items-center justify-center gap-2 rounded-full border border-[var(--home-blue)] bg-white px-7 py-3 text-sm font-bold text-[var(--home-blue)] transition hover:bg-sky-50"
              >
                Xem tất cả môi giới
                <span aria-hidden>→</span>
              </Link>
            </div>
          </div>
        </section>
      ) : null}

      {/* CTA cuối */}
      <section className="relative overflow-hidden">
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              'linear-gradient(125deg, #115E59 0%, #0F766E 48%, #14B8A6 88%, #F59E0B 160%)',
          }}
        />
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'linear-gradient(rgba(255,255,255,0.45) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.45) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />
        <div className="relative mx-auto flex max-w-6xl flex-col items-center gap-5 px-4 py-12 text-center sm:px-6 sm:py-14 lg:px-8">
          <Image
            src={BRAND_LOGO.horizontalOnDark}
            alt={BRAND_NAME}
            width={BRAND_LOGO_SIZE.horizontal.width}
            height={BRAND_LOGO_SIZE.horizontal.height}
            className="h-9 w-auto drop-shadow-sm"
          />
          <h2 className="max-w-xl font-display text-2xl font-bold tracking-[-0.02em] text-white sm:text-3xl">
            Bắt đầu tìm phòng tại Cần Thơ
          </h2>
          <p className="max-w-lg text-sm leading-6 text-teal-50 sm:text-[15px]">
            Dành cho người thuê — và cho chủ nhà / môi giới muốn đăng tin có vị trí chính xác,
            được kiểm duyệt.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              href="/maps"
              className="inline-flex items-center justify-center rounded-full bg-[var(--home-yellow)] px-6 py-3 text-sm font-bold text-[var(--home-ink)] transition hover:brightness-105"
            >
              Mở bản đồ
            </Link>
            <PostListingButton
              isLoggedIn={isLoggedIn}
              className="inline-flex items-center justify-center rounded-full border border-white/50 bg-white/15 px-6 py-3 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/25"
            >
              Đăng tin
            </PostListingButton>
          </div>
        </div>
      </section>

      <SiteFooterConnected />
    </div>
  );
}
