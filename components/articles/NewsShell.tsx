import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { SiteFooterConnected } from '@/components/layout/SiteFooterConnected';
import { PostListingButton } from '@/components/marketing/PostListingButton';
import { getAccessToken } from '@/lib/cookies';
import { MARKETING_NAV_LINKS as NAV_LINKS } from '@/lib/marketing-nav';
import { NavDropdown } from '@/components/layout/NavDropdown';
import { BRAND_LOGO, BRAND_LOGO_SIZE, BRAND_NAME } from '@/lib/brand';

/** Khung trang tin tức: header thương hiệu + footer (dùng cho danh sách, bài viết, danh mục). */
export function NewsShell({ children }: { children: ReactNode }) {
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
            {NAV_LINKS.map((link) => {
              const active = link.href === '/tin-tuc';
              if (link.children) {
                return (
                  <NavDropdown key={link.href} link={link} className="text-[#115E59] transition hover:text-[#0F766E]" />
                );
              }
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={active ? 'text-[#0F766E]' : 'text-[#115E59] transition hover:text-[#0F766E]'}
                  aria-current={active ? 'page' : undefined}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <PostListingButton
              isLoggedIn={isLoggedIn}
              className="rounded-lg bg-[#F59E0B] px-3.5 py-2 text-sm font-bold whitespace-nowrap text-[#115E59] transition hover:brightness-105"
            />
          </div>
        </div>
      </header>
      {children}
      <SiteFooterConnected />
    </div>
  );
}
