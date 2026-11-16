import Image from 'next/image';
import Link from 'next/link';
import { BRAND_LOGO, BRAND_LOGO_SIZE, BRAND_NAME } from '@/lib/brand';

export type AppLogoProps = {
  /**
   * `full` — logo ngang (navbar, footer, đăng nhập).
   * `compact` — chỉ biểu tượng ghim (sidebar thu gọn, chỗ hẹp).
   */
  variant?: 'full' | 'compact';
  className?: string;
  href?: string;
  /**
   * Quy mô hiển thị (ảnh gốc giữ tỷ lệ, chỉ đổi box).
   * - full: sm/md/lg/xl — xl dùng cho khối đăng nhập/đăng ký (logo nổi bật)
   * - compact: biểu tượng (sidebar, chỗ hẹp)
   */
  size?: 'sm' | 'md' | 'lg' | 'xl';
  /**
   * Nền phía sau logo:
   * - `light` (mặc định): nền sáng → chữ teal / ghim teal
   * - `dark`: nền tối / gradient → chữ trắng / ghim trắng
   * - `auto`: theo theme dashboard (mặc định tối; `html[data-theme='light']` → bản sáng)
   */
  tone?: 'light' | 'dark' | 'auto';
};

const fullSizeClass: Record<'sm' | 'md' | 'lg' | 'xl', string> = {
  sm: 'h-8 sm:h-9',
  md: 'h-9 sm:h-10',
  lg: 'h-10 sm:h-11',
  xl: 'h-14 sm:h-16 md:h-[4.75rem]',
};

const compactSizeClass: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'h-8 w-8',
  md: 'h-9 w-9 sm:h-10 sm:w-10',
  lg: 'h-10 w-10 sm:h-11 sm:w-11',
};

/** Bản cho nền tối hiển thị mặc định; theme sáng của dashboard đổi sang bản nền sáng */
const AUTO_DARK = "[html[data-theme='light']_&]:hidden";
const AUTO_LIGHT = "hidden [html[data-theme='light']_&]:block";

export function AppLogo({
  variant = 'full',
  className = '',
  href = '/',
  size = 'md',
  tone = 'light',
}: AppLogoProps) {
  const linkClass = `inline-flex shrink-0 items-center rounded-lg outline-none ring-brand-600/30 transition hover:opacity-90 focus-visible:ring-2 ${className}`;

  if (variant === 'compact') {
    const compactSize = size === 'xl' ? 'lg' : size;
    const imgClass = `${compactSizeClass[compactSize]} object-contain`;
    const icon = (src: string, extra = '') => (
      <Image
        src={src}
        alt={BRAND_NAME}
        width={BRAND_LOGO_SIZE.icon.width}
        height={BRAND_LOGO_SIZE.icon.height}
        className={`${imgClass} ${extra}`}
      />
    );
    return (
      <Link href={href} className={`${linkClass} justify-center`} aria-label={BRAND_NAME}>
        {tone === 'auto' ? (
          <>
            {icon(BRAND_LOGO.iconWhite, AUTO_DARK)}
            {icon(BRAND_LOGO.icon, AUTO_LIGHT)}
          </>
        ) : (
          icon(tone === 'dark' ? BRAND_LOGO.iconWhite : BRAND_LOGO.icon)
        )}
      </Link>
    );
  }

  const imgClass = `w-auto max-w-full ${fullSizeClass[size]} object-contain object-left`;
  const logo = (src: string, extra = '') => (
    <Image
      src={src}
      alt={BRAND_NAME}
      width={BRAND_LOGO_SIZE.horizontal.width}
      height={BRAND_LOGO_SIZE.horizontal.height}
      priority
      className={`${imgClass} ${extra}`}
    />
  );

  return (
    <Link href={href} className={linkClass} aria-label={BRAND_NAME}>
      {tone === 'auto' ? (
        <>
          {logo(BRAND_LOGO.horizontalOnDark, AUTO_DARK)}
          {logo(BRAND_LOGO.horizontal, AUTO_LIGHT)}
        </>
      ) : (
        logo(tone === 'dark' ? BRAND_LOGO.horizontalOnDark : BRAND_LOGO.horizontal)
      )}
    </Link>
  );
}
