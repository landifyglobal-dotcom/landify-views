import Image from 'next/image';
import Link from 'next/link';

import { NavDropdown } from '@/components/layout/NavDropdown';
import { PostListingButton } from '@/components/marketing/PostListingButton';
import { BRAND_LOGO, BRAND_LOGO_SIZE, BRAND_NAME } from '@/lib/brand';
import { MARKETING_NAV_LINKS as NAV_LINKS } from '@/lib/marketing-nav';

/**
 * Thanh đầu trang cho các trang marketing công khai (danh bạ môi giới, dịch vụ…):
 * logo, menu chung (có menu thả xuống Bản đồ / Dịch vụ) và nút Đăng tin.
 * `currentPath` = đường dẫn trang đang xem — mục menu (hoặc mục con) khớp được tô nổi.
 */
export function MarketingHeader({ isLoggedIn, currentPath }: { isLoggedIn: boolean; currentPath: string }) {
  return (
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
              <NavDropdown
                key={link.href}
                link={link}
                currentPath={currentPath}
                className={
                  link.children.some((c) => c.href === currentPath)
                    ? 'rounded-lg bg-[#CCFBF1] px-2.5 py-1 text-[#115E59]'
                    : 'text-[#115E59] transition hover:text-[#0F766E]'
                }
              />
            ) : (
              <Link key={link.href} href={link.href} className="text-[#115E59] transition hover:text-[#0F766E]">
                {link.label}
              </Link>
            ),
          )}
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
          <nav className="flex items-center gap-0.5 md:hidden">
            {NAV_LINKS.filter((l) => l.children).map((link) => (
              <NavDropdown
                key={link.href}
                link={link}
                align="right"
                currentPath={currentPath}
                className="rounded-md py-1.5 pl-1.5 text-xs font-semibold whitespace-nowrap text-[#115E59] min-[380px]:pl-2"
              />
            ))}
          </nav>
          <PostListingButton
            isLoggedIn={isLoggedIn}
            className="rounded-lg bg-[#F59E0B] px-3.5 py-2 text-sm font-bold whitespace-nowrap text-[#115E59] transition hover:brightness-105"
          />
        </div>
      </div>
    </header>
  );
}
