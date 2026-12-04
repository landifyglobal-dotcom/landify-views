import { AppLogo } from '@/components/layout/AppLogo';
import { BRAND_LOGO, BRAND_LOGO_SIZE, BRAND_NAME, BRAND_SLOGAN } from '@/lib/brand';
import Image from 'next/image';
import type { PublicSiteContact } from '@/lib/public-site-settings';
import Link from 'next/link';
import { POLICY_PATH } from '@/lib/platform-policy';

const DEFAULT_CONTACT: PublicSiteContact = {
  hotline: '',
  email: '',
  address: 'Phường Cái Răng, TP. Cần Thơ',
  facebook: 'https://www.facebook.com/landifi',
  zalo: '',
  linkedin: 'https://www.linkedin.com/company/landifi',
  tiktok: 'https://www.tiktok.com/@landifi',
  maintenanceMode: false,
};

type SocialIconName = 'facebook' | 'linkedin' | 'tiktok';

function SocialIcon({ icon }: { icon: SocialIconName }) {
  if (icon === 'facebook') {
    return (
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor" aria-hidden>
        <path d="M22 12.07C22 6.48 17.52 2 11.93 2S1.86 6.48 1.86 12.07c0 5.02 3.66 9.18 8.44 9.93v-7.03H7.9v-2.9h2.4V9.86c0-2.37 1.4-3.69 3.56-3.69 1.04 0 2.12.19 2.12.19v2.34h-1.2c-1.18 0-1.54.73-1.54 1.48v1.78h2.63l-.42 2.9h-2.21V22c4.78-.75 8.44-4.91 8.44-9.93Z" />
      </svg>
    );
  }
  if (icon === 'linkedin') {
    return (
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor" aria-hidden>
        <path d="M20.45 20.45h-3.55v-5.57c0-1.33-.03-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.36V9h3.41v1.56h.05c.47-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12ZM7.12 20.45H3.55V9h3.57v11.45ZM22 0H2C.9 0 0 .9 0 2v20c0 1.1.9 2 2 2h20c1.1 0 2-.9 2-2V2c0-1.1-.9-2-2-2Z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor" aria-hidden>
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 1 1-2.04-2.76v-3.5a6.37 6.37 0 1 0 5.53 6.3V9.25a8.24 8.24 0 0 0 4.78 1.52V7.3a4.85 4.85 0 0 1-1.05-.61Z" />
    </svg>
  );
}

const EXPLORE_LINKS = [
  { href: '/tin-dang-tro', label: 'Tin đăng trọ' },
  { href: '/maps', label: 'Bản đồ phòng trọ' },
  { href: '/#ban-do', label: 'Tìm theo bán kính' },
  { href: '/#tin-cay', label: 'Cơ chế tin cậy' },
] as const;

const ACCOUNT_LINKS = [
  { href: '/dashboard/tin-dang?tab=dang-tin', label: 'Đăng tin phòng trọ' },
  { href: '/dashboard/tin-dang', label: 'Quản lý tin đăng' },
  { href: '/dashboard/notifications', label: 'Thông báo' },
  { href: '/login', label: 'Đăng nhập tài khoản' },
] as const;

type SiteFooterProps = {
  note?: string;
  /** Đồng bộ từ cấu hình hệ thống (admin settings) */
  contact?: Partial<PublicSiteContact> | null;
};

export function SiteFooter({ note, contact }: SiteFooterProps) {
  const year = new Date().getFullYear();
  const c: PublicSiteContact = {
    ...DEFAULT_CONTACT,
    ...contact,
    hotline: contact?.hotline?.trim() || DEFAULT_CONTACT.hotline,
    email: contact?.email?.trim() || DEFAULT_CONTACT.email,
    address: contact?.address?.trim() || DEFAULT_CONTACT.address,
    facebook: contact?.facebook?.trim() || DEFAULT_CONTACT.facebook,
    linkedin: contact?.linkedin?.trim() || DEFAULT_CONTACT.linkedin,
    tiktok: contact?.tiktok?.trim() || DEFAULT_CONTACT.tiktok,
  };

  const social = [
    { name: 'Facebook', href: c.facebook, icon: 'facebook' as const },
    { name: 'LinkedIn', href: c.linkedin, icon: 'linkedin' as const },
    { name: 'TikTok', href: c.tiktok, icon: 'tiktok' as const },
  ].filter((item) => /^https?:\/\//i.test(item.href));

  const supportLinks = [
    { href: '/ho-tro', label: 'Trung tâm hỗ trợ' },
    { href: '/ho-tro#faq', label: 'Câu hỏi thường gặp' },
    { href: POLICY_PATH, label: 'Chính sách & bảo mật' },
    { href: '/#muc-tieu', label: `Về ${BRAND_NAME}` },
    ...(c.email ? [{ href: `mailto:${c.email}`, label: 'Gửi email hỗ trợ' }] : []),
  ];

  const groups = [
    { title: 'Khám phá', links: EXPLORE_LINKS as ReadonlyArray<{ href: string; label: string }> },
    { title: 'Tài khoản', links: ACCOUNT_LINKS as ReadonlyArray<{ href: string; label: string }> },
    { title: 'Hỗ trợ', links: supportLinks },
  ];

  const linkCls = 'text-teal-50/80 transition hover:text-white';
  const pillCls =
    'inline-flex max-w-full items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-teal-50 ring-1 ring-white/10 transition hover:bg-white/15';

  return (
    <footer className="relative overflow-hidden bg-[#115E59] text-teal-50">
      {/* Trang trí: ghim thương hiệu mờ + vệt sáng vàng */}
      <Image
        src={BRAND_LOGO.iconWhite}
        alt=""
        width={BRAND_LOGO_SIZE.icon.width}
        height={BRAND_LOGO_SIZE.icon.height}
        className="pointer-events-none absolute -right-10 -bottom-16 h-64 w-auto opacity-[0.06]"
        aria-hidden
      />
      <span
        className="pointer-events-none absolute -top-24 -left-16 h-56 w-56 rounded-full bg-[#FBBF24]/10 blur-3xl"
        aria-hidden
      />

      <div className="relative mx-auto max-w-6xl px-4 pt-7 pb-5 sm:px-6 md:pt-10 md:pb-6">
        <div className="grid gap-8 md:grid-cols-[minmax(0,1.2fr)_minmax(0,2fr)] md:gap-12">
          {/* Thương hiệu + liên hệ */}
          <div className="min-w-0">
            <AppLogo variant="full" size="sm" tone="dark" />
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-teal-50/75">
              Tìm phòng trọ Cần Thơ trên bản đồ số — lọc nhanh, tin được kiểm duyệt, minh bạch vị trí
              &amp; tiện ích xung quanh.
            </p>

            <div className="mt-4 flex flex-wrap gap-2">
              {c.hotline ? (
                <a href={`tel:${c.hotline.replace(/\s+/g, '')}`} className={pillCls}>
                  <svg viewBox="0 0 20 20" className="h-3.5 w-3.5 shrink-0 text-[#FBBF24]" fill="currentColor" aria-hidden>
                    <path d="M3.5 3.8c0-.7.6-1.3 1.3-1.3h2c.6 0 1.1.4 1.2 1l.5 2.4c.1.5-.1 1-.5 1.3l-1.2.8a10.5 10.5 0 0 0 5.2 5.2l.8-1.2c.3-.4.8-.6 1.3-.5l2.4.5c.6.1 1 .6 1 1.2v2c0 .7-.6 1.3-1.3 1.3C9.6 16.5 3.5 10.4 3.5 3.8Z" />
                  </svg>
                  <span className="truncate">{c.hotline}</span>
                </a>
              ) : null}
              {c.email ? (
                <a href={`mailto:${c.email}`} className={pillCls}>
                  <svg viewBox="0 0 20 20" className="h-3.5 w-3.5 shrink-0 text-[#FBBF24]" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                    <rect x="2.5" y="4.5" width="15" height="11" rx="2" />
                    <path d="m3 6 7 5 7-5" strokeLinecap="round" />
                  </svg>
                  <span className="truncate">{c.email}</span>
                </a>
              ) : null}
              {c.address ? (
                <span className={`${pillCls} cursor-default hover:bg-white/10`}>
                  <svg viewBox="0 0 20 20" className="h-3.5 w-3.5 shrink-0 text-[#FBBF24]" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                    <path d="M10 17.5s5-4.3 5-8.2a5 5 0 1 0-10 0c0 3.9 5 8.2 5 8.2Z" strokeLinejoin="round" />
                    <circle cx="10" cy="9.2" r="1.7" />
                  </svg>
                  <span className="truncate">{c.address}</span>
                </span>
              ) : null}
              {/* Mạng xã hội — chung hàng với liên hệ cho gọn */}
              {social.map((item) => (
                <a
                  key={item.name}
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={item.name}
                  title={item.name}
                  className="inline-flex h-[30px] w-[30px] items-center justify-center rounded-full bg-white/10 text-teal-50 ring-1 ring-white/10 transition hover:bg-[#F59E0B] hover:text-slate-900 hover:ring-[#F59E0B]"
                >
                  <SocialIcon icon={item.icon} />
                </a>
              ))}
            </div>
          </div>

          {/* Liên kết */}
          <nav className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3" aria-label="Liên kết chân trang">
            {groups.map((group) => (
              <div key={group.title} className="min-w-0">
                <p className="text-[11px] font-bold tracking-[0.16em] text-[#FBBF24] uppercase">{group.title}</p>
                <ul className="mt-2 space-y-1 text-[13px] sm:text-sm">
                  {group.links.map((link) => (
                    <li key={link.href}>
                      {link.href.startsWith('mailto:') ? (
                        <a href={link.href} className={linkCls}>
                          {link.label}
                        </a>
                      ) : (
                        <Link href={link.href} className={linkCls}>
                          {link.label}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
      </div>

      <div className="relative border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-3.5 text-[11px] text-teal-50/60 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>
            © {year} {BRAND_NAME} · {BRAND_SLOGAN}
          </p>
          <p className="sm:text-right">{note || 'Tin đăng được kiểm duyệt trước khi hiển thị công khai.'}</p>
        </div>
      </div>
    </footer>
  );
}

/** Alias tương thích import cũ */
export function Footer({ contact }: { contact?: Partial<PublicSiteContact> | null }) {
  return <SiteFooter contact={contact} />;
}
