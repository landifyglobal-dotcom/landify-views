import Image from 'next/image';
import Link from 'next/link';
import type { Metadata } from 'next';
import { SiteFooterConnected } from '@/components/layout/SiteFooterConnected';
import { PostListingButton } from '@/components/marketing/PostListingButton';
import { PlatformPolicyContent } from '@/components/policy/PlatformPolicyContent';
import { getAccessToken } from '@/lib/cookies';
import { MARKETING_NAV_LINKS as NAV_LINKS } from '@/lib/marketing-nav';
import { NavDropdown } from '@/components/layout/NavDropdown';
import { BRAND_LOGO, BRAND_LOGO_SIZE, BRAND_NAME } from '@/lib/brand';
import { POLICY_PATH, POLICY_SECTIONS, POLICY_TITLE } from '@/lib/platform-policy';

export const metadata: Metadata = {
  title: `Chính sách, quy định và cam kết | ${BRAND_NAME}`,
  description:
    'Quy định tin đăng, cam kết của chủ trọ, môi giới, người tìm trọ và cơ chế xử lý vi phạm khi sử dụng nền tảng tìm trọ LANDIFI.',
  alternates: { canonical: POLICY_PATH },
};

export default function PolicyPage() {
  const isLoggedIn = Boolean(getAccessToken());
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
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
                <NavDropdown key={link.href} link={link} className="text-[#115E59] transition hover:text-[#0F766E]" />
              ) : (
                <Link key={link.href} href={link.href} className="text-[#115E59] transition hover:text-[#0F766E]">
                  {link.label}
                </Link>
              ),
            )}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <PostListingButton
              isLoggedIn={isLoggedIn}
              className="rounded-lg bg-[#F59E0B] px-3.5 py-2 text-sm font-bold text-[#115E59] transition hover:brightness-105"
            />
          </div>
        </div>
      </header>

      <main>
        <section className="border-b border-teal-100 bg-white">
          <div className="mx-auto max-w-6xl px-4 py-10 text-center sm:px-6 sm:py-12 lg:px-8">
            <p className="text-xs font-bold tracking-[0.18em] text-slate-400 uppercase">Chính sách & bảo mật</p>
            <h1 className="mx-auto mt-2 max-w-3xl font-display text-3xl font-extrabold tracking-[-0.03em] text-[#115E59] sm:text-4xl">
              {POLICY_TITLE}
            </h1>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-slate-500 sm:text-[15px]">
              Áp dụng cho mọi người dùng khi đăng tin hoặc tương tác trên {BRAND_NAME}.
            </p>
          </div>
        </section>

        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 sm:px-6 sm:py-10 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-10 lg:px-8">
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <nav
              aria-label="Mục lục chính sách"
              className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_8px_24px_rgba(17,94,89,0.04)]"
            >
              <p className="text-[11px] font-bold tracking-[0.16em] text-slate-400 uppercase">Mục lục</p>
              <ol className="mt-2 space-y-1">
                {POLICY_SECTIONS.map((s) => (
                  <li key={s.id}>
                    <a
                      href={`#${s.id}`}
                      className="block rounded-lg px-2 py-1.5 text-[13px] leading-5 text-slate-600 transition hover:bg-teal-50 hover:text-[#115E59]"
                    >
                      <span className="font-semibold text-[#0F766E]">{s.part}:</span> {s.title}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          </aside>

          <article className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_8px_24px_rgba(17,94,89,0.04)] sm:p-8">
            <PlatformPolicyContent />
            <p className="mt-6 text-sm text-slate-500">
              Cần hỗ trợ hoặc muốn báo cáo vi phạm?{' '}
              <Link href="/ho-tro" className="font-semibold text-[#0F766E] underline-offset-2 hover:underline">
                Liên hệ trung tâm hỗ trợ
              </Link>
              .
            </p>
          </article>
        </div>
      </main>
      <SiteFooterConnected note="Chính sách, quy định và cam kết sử dụng nền tảng tìm trọ LANDIFI." />
    </div>
  );
}
