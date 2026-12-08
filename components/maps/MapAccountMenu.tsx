'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { logoutAndReturnAction } from '@/app/actions/auth.actions';
import type { MapAccount, MapAccountModalSection } from '@/lib/map-account';
import dynamic from 'next/dynamic';
import { listSearchAlertsAction } from '@/app/actions/search-alerts.actions';
import {
  getAppointmentsAction,
  type AppointmentStatus,
  type ListingAppointment,
} from '@/app/actions/listing-appointments.actions';
import { buildListingPublicPath } from '@/lib/listing-slug';
import { describeSearchAlert, MAX_SEARCH_ALERTS, type SearchAlert } from '@/lib/search-alerts';
import { POST_LISTING_PATH } from '@/lib/post-listing';
import { EMERGENCY_MAP_PATH, PUBLIC_SERVICE_MAP_PATH } from '@/lib/support-contacts';
import {
  loadPublicSiteContactCached,
  PUBLIC_SITE_CONTACT_FALLBACK,
  type PublicSiteContact,
} from '@/lib/public-site-settings';
import { SEARCH_ALERT_ICON_PATH } from '@/components/icons/SearchAlertIcon';

export type { MapAccount } from '@/lib/map-account';

/**
 * Modal tài khoản (hồ sơ, gói cước, nạp LAND, xác thực môi giới / chủ trọ, đổi mật khẩu…) kéo theo cả
 * nhóm panel dashboard + form auth — chỉ tải khi người dùng mở, không nằm trong bundle ban đầu của /maps.
 */
const MapAccountModal = dynamic(() => import('@/components/maps/MapAccountModal').then((m) => m.MapAccountModal), {
  loading: () => (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/40" role="status">
      <span className="h-8 w-8 animate-spin rounded-full border-[3px] border-white/40 border-t-white" aria-hidden />
      <span className="sr-only">Đang tải…</span>
    </div>
  ),
});

/** Đường dẫn hiện tại (kèm query) — dùng làm `next` khi đăng nhập / đăng xuất. */
function useReturnPath() {
  const pathname = usePathname() || '/maps';
  const searchParams = useSearchParams();
  return useMemo(() => {
    const query = searchParams?.toString();
    return query ? `${pathname}?${query}` : pathname;
  }, [pathname, searchParams]);
}

function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const last = parts[parts.length - 1]!;
  return (parts.length > 1 ? parts[0]![0]! + last[0]! : last.slice(0, 2)).toUpperCase();
}

/** Định dạng cố định theo giờ VN để server/client render giống nhau. */
const DATE_FMT = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'Asia/Ho_Chi_Minh',
});
const NUM_FMT = new Intl.NumberFormat('vi-VN');

function formatDate(value: string | null) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : DATE_FMT.format(date);
}

/* ------------------------------------------------------------------ icons */

function Svg({ children, className = 'h-5 w-5' }: { children: ReactNode; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {children}
    </svg>
  );
}

const ICON = {
  landmark: (
    <Svg>
      <path d="M3.5 9.5 12 4.5l8.5 5" />
      <path d="M5.5 9.5v8M9.5 9.5v8M14.5 9.5v8M18.5 9.5v8" />
      <path d="M3.5 19.5h17" />
    </Svg>
  ),
  siren: (
    <Svg>
      <path d="M7 17.5v-5a5 5 0 0 1 10 0v5" />
      <path d="M5 17.5h14v2.5H5z" />
      <path d="M12 3v1.5M4.2 6.2l1.1 1.1M19.8 6.2l-1.1 1.1" />
    </Svg>
  ),
  locate: (
    <Svg>
      <circle cx="12" cy="12" r="3" />
      <circle cx="12" cy="12" r="7.5" />
      <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2" />
    </Svg>
  ),
  book: (
    <Svg>
      <path d="M5 4.5h10.5a2 2 0 0 1 2 2v13H7a2 2 0 0 1-2-2v-13Z" />
      <path d="M5 17.5a2 2 0 0 1 2-2h10.5" />
      <path d="M9 8.5h5" />
    </Svg>
  ),
  user: (
    <Svg>
      <circle cx="12" cy="8.5" r="3.6" />
      <path d="M4.8 19.5c1.3-3.3 4-5 7.2-5s5.9 1.7 7.2 5" />
    </Svg>
  ),
  idCard: (
    <Svg>
      <rect x="3.5" y="5" width="17" height="14" rx="2.5" />
      <circle cx="9" cy="11" r="2" />
      <path d="M6 16c.6-1.4 1.7-2 3-2s2.4.6 3 2M14.5 10h3M14.5 13.5h3" />
    </Svg>
  ),
  lock: (
    <Svg>
      <rect x="5" y="10.5" width="14" height="9.5" rx="2" />
      <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
      <path d="M12 14.5v2" />
    </Svg>
  ),
  wallet: (
    <Svg>
      <rect x="3.5" y="6" width="17" height="13" rx="2.5" />
      <path d="M3.5 10h17" />
      <path d="M15.5 14.5h2" />
    </Svg>
  ),
  shield: (
    <Svg>
      <path d="M12 3.5 5 6.5v5c0 4.4 3 7.9 7 9 4-1.1 7-4.6 7-9v-5l-7-3Z" />
      <path d="m9 12 2 2 4-4" />
    </Svg>
  ),
  help: (
    <Svg>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M9.6 9.6a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.6" />
      <path d="M12 17h.01" />
    </Svg>
  ),
  grid: (
    <Svg>
      <rect x="4" y="4" width="7" height="7" rx="1.5" />
      <rect x="13" y="4" width="7" height="5" rx="1.5" />
      <rect x="13" y="11" width="7" height="9" rx="1.5" />
      <rect x="4" y="13" width="7" height="7" rx="1.5" />
    </Svg>
  ),
  listings: (
    <Svg>
      <path d="M9 7h11M9 12h11M9 17h11" />
      <path d="M4.5 7h.01M4.5 12h.01M4.5 17h.01" strokeWidth="2.6" />
    </Svg>
  ),
  calendar: (
    <Svg>
      <rect x="4" y="5.5" width="16" height="14.5" rx="2.5" />
      <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
    </Svg>
  ),
  bell: (
    <Svg>
      <path d="M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 1.5h-15L6 16.5Z" />
      <path d="M10 20.5a2 2 0 0 0 4 0" />
    </Svg>
  ),
  flag: (
    <Svg>
      <path d="M5.5 20.5V4.5M5.5 5h11l-2 3.5 2 3.5h-11" />
    </Svg>
  ),
  handshake: (
    <Svg>
      <path d="m3.5 11 4-4 4 2 3-2 6 4" />
      <path d="m7.5 13.5 3 3a1.5 1.5 0 0 0 2.1 0l4.9-4.9" />
      <path d="M3.5 11v4l3 2.5M20.5 11v3.5l-3 2.5" />
    </Svg>
  ),
  upgrade: (
    <Svg>
      <path d="M12 19.5v-12M7 12l5-5 5 5" />
      <path d="M5 4.5h14" />
    </Svg>
  ),
  org: (
    <Svg>
      <rect x="4" y="9" width="7" height="11" rx="1.5" />
      <rect x="13" y="4" width="7" height="16" rx="1.5" />
      <path d="M7 13h1M7 16h1M16 8h1M16 11.5h1M16 15h1" />
    </Svg>
  ),
  admin: (
    <Svg>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2M6 6l1.4 1.4M16.6 16.6 18 18M6 18l1.4-1.4M16.6 7.4 18 6" />
    </Svg>
  ),
  check: (
    <Svg>
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <path d="m8.5 12 2.5 2.5 4.5-5" />
    </Svg>
  ),
  users: (
    <Svg>
      <circle cx="9" cy="9" r="3.2" />
      <path d="M3.5 19c.9-2.8 3-4.3 5.5-4.3s4.6 1.5 5.5 4.3" />
      <path d="M15.5 6.2a3 3 0 0 1 0 5.6M17 14.9c1.6.5 2.8 1.9 3.5 4.1" />
    </Svg>
  ),
  chat: (
    <Svg>
      <path d="M12 4.5c4.4 0 8 3 8 6.8s-3.6 6.8-8 6.8c-.9 0-1.8-.1-2.6-.4L5 19.5l1.1-3.6C4.8 14.7 4 13.1 4 11.3 4 7.5 7.6 4.5 12 4.5Z" />
    </Svg>
  ),
  thumbsUp: (
    <Svg>
      <path d="M7.5 10.5v9h-3v-9h3Z" />
      <path d="M7.5 10.5 11 4.2a1.8 1.8 0 0 1 3.3 1.3l-.8 3.5h4.6a2 2 0 0 1 2 2.4l-1.3 6.2a2 2 0 0 1-2 1.6H7.5" />
    </Svg>
  ),
  phone: (
    <Svg>
      <path d="M6.6 4h2.6l1.4 4-2 1.3a10.5 10.5 0 0 0 6.1 6.1l1.3-2 4 1.4v2.6a2 2 0 0 1-2.2 2A16.4 16.4 0 0 1 4.6 6.2 2 2 0 0 1 6.6 4Z" />
    </Svg>
  ),
  cubes: (
    <Svg>
      <path d="m12 3.5 4 2.2v4.4l-4 2.2-4-2.2V5.7l4-2.2Z" />
      <path d="m8 12.3 4 2.2v4.4l-4 2.2-4-2.2v-4.4l4-2.2ZM16 12.3l4 2.2v4.4l-4 2.2-4-2.2" />
      <path d="M8 5.7 12 8l4-2.3M4 14.5l4 2.2 4-2.2M12 14.5l4 2.2 4-2.2" />
    </Svg>
  ),
  mail: (
    <Svg>
      <rect x="3.5" y="5.5" width="17" height="13" rx="2.5" />
      <path d="m4.5 7 7.5 6 7.5-6" />
    </Svg>
  ),
  plusBox: (
    <Svg>
      <rect x="4" y="4" width="16" height="16" rx="3.5" />
      <path d="M12 8.5v7M8.5 12h7" />
    </Svg>
  ),
  logout: (
    <Svg>
      <path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4" />
      <path d="M10 8l-4 4 4 4M6 12h10" />
    </Svg>
  ),
  login: (
    <Svg className="h-4 w-4">
      <path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4" />
      <path d="M14 8l4 4-4 4M18 12H8" />
    </Svg>
  ),
  share: (
    <Svg className="h-4 w-4">
      <circle cx="18" cy="5.5" r="2.5" />
      <circle cx="6" cy="12" r="2.5" />
      <circle cx="18" cy="18.5" r="2.5" />
      <path d="m8.2 10.8 7.6-4.1M8.2 13.2l7.6 4.1" />
    </Svg>
  ),
  plus: (
    <Svg className="h-4 w-4">
      <path d="M12 5v14M5 12h14" strokeWidth="2.2" />
    </Svg>
  ),
  close: (
    <Svg className="h-5 w-5">
      <path d="M6 6l12 12M18 6 6 18" strokeWidth="2" />
    </Svg>
  ),
  chevron: (
    <Svg className="h-4 w-4">
      <path d="m9.5 6 6 6-6 6" strokeWidth="2" />
    </Svg>
  ),
  tag: (
    <Svg className="h-4 w-4">
      <path d="M3.5 12.2V5a1.5 1.5 0 0 1 1.5-1.5h7.2l8.3 8.3a1.5 1.5 0 0 1 0 2.1l-7.1 7.1a1.5 1.5 0 0 1-2.1 0l-7.8-8.8Z" />
      <circle cx="8" cy="8" r="1.3" />
    </Svg>
  ),
};

/* --------------------------------------------------------------- avatar */

export function MapAccountAvatar({
  account,
  className = 'h-9 w-9 text-xs',
}: {
  account: MapAccount | null;
  className?: string;
}) {
  if (!account) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 ${className}`}
      >
        <Svg className="h-[55%] w-[55%]">
          <circle cx="12" cy="8.5" r="3.6" />
          <path d="M4.8 19.5c1.3-3.3 4-5 7.2-5s5.9 1.7 7.2 5" />
        </Svg>
      </span>
    );
  }
  if (account.avatarUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={account.avatarUrl}
        alt=""
        className={`shrink-0 rounded-full object-cover ${className}`}
        referrerPolicy="no-referrer"
      />
    );
  }
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-[#0F766E] font-bold text-white ${className}`}
      aria-hidden
    >
      {initialsOf(account.name)}
    </span>
  );
}

/* ------------------------------------------------------- rail (desktop) */

/** Nút tài khoản ở cuối rail trái — mở panel Tài khoản trong bảng bên. */
export function MapAccountRailButton({
  account,
  active,
  onClick,
}: {
  account: MapAccount | null;
  active: boolean;
  onClick: () => void;
}) {
  const label = account ? `Tài khoản: ${account.name}` : 'Tài khoản — đăng nhập';
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative inline-flex h-12 w-12 items-center justify-center rounded-2xl transition ${
        active ? 'bg-amber-50 ring-1 ring-amber-200' : 'hover:bg-slate-100'
      }`}
      title={label}
      aria-label={label}
      aria-pressed={active}
    >
      <MapAccountAvatar account={account} className={`h-9 w-9 text-xs ${active ? 'ring-2 ring-[#F59E0B]' : ''}`} />
    </button>
  );
}

/* --------------------------------------------------- mobile drawer entry */

/** Mục "Tài khoản" trong menu trượt điện thoại — chạm để mở panel Tài khoản. */
export function MapAccountDrawerEntry({ account, onOpen }: { account: MapAccount | null; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group flex w-full items-center gap-3 rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-left transition hover:bg-slate-50 active:bg-slate-100"
    >
      <MapAccountAvatar account={account} className="h-10 w-10 text-xs" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-bold text-slate-900">
          {account ? account.name : 'Đăng nhập / Đăng ký'}
        </span>
        <span className="block truncate text-xs text-slate-500">
          {account
            ? account.landBalance != null
              ? `${NUM_FMT.format(account.landBalance)} LAND · ${account.roleLabel}`
              : account.roleLabel
            : 'Quản lý tin đăng, ví LAND, lịch hẹn'}
        </span>
      </span>
      {account && account.unreadNotifications > 0 ? (
        <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white">
          {account.unreadNotifications > 99 ? '99+' : account.unreadNotifications}
        </span>
      ) : null}
      <span className="text-slate-300 transition group-hover:text-slate-500">{ICON.chevron}</span>
    </button>
  );
}

/* ----------------------------------------------------------- panel body */

type MenuItem = {
  href: string;
  icon: ReactNode;
  label: string;
  /** Nhãn ngắn cho dạng lưới icon */
  short?: string;
  badge?: number;
  hint?: string;
  /** Link ngoài (Zalo, Fanpage, tel:) — mở bằng <a>, tab mới nếu là http */
  external?: boolean;
  /** Mở modal ngay trên bản đồ thay vì chuyển trang */
  modal?: MapAccountModalSection;
  /** Hành động tại chỗ (vd. mở SOS) — ưu tiên hơn href */
  onClick?: () => void;
  /** Tông màu ô icon (lưới) — rose: khẩn cấp */
  tone?: 'rose';
};

/** Hàm mở modal — MenuList / MenuGrid nhận qua prop. */
type OpenModal = (section: MapAccountModalSection) => void;

function ItemLink({
  item,
  className,
  children,
  onOpenModal,
}: {
  item: MenuItem;
  className: string;
  children: ReactNode;
  onOpenModal?: OpenModal;
}) {
  if (item.onClick) {
    const onClick = item.onClick;
    return (
      <button
        type="button"
        onClick={onClick}
        className={`w-full text-left ${className}`}
        title={item.hint || item.label}
        aria-haspopup="dialog"
      >
        {children}
      </button>
    );
  }
  if (item.modal && onOpenModal) {
    const section = item.modal;
    return (
      <button
        type="button"
        onClick={() => onOpenModal(section)}
        className={`w-full text-left ${className}`}
        title={item.hint || item.label}
        aria-haspopup="dialog"
      >
        {children}
      </button>
    );
  }
  if (item.external) {
    const isHttp = /^https?:\/\//i.test(item.href);
    return (
      <a
        href={item.href}
        className={className}
        title={item.hint || item.label}
        {...(isHttp ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      >
        {children}
      </a>
    );
  }
  return (
    <Link href={item.href} className={className} title={item.hint || item.label}>
      {children}
    </Link>
  );
}

function Badge({ value, className = '' }: { value?: number; className?: string }) {
  if (!value) return null;
  return (
    <span
      className={`inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white ${className}`}
    >
      {value > 99 ? '99+' : value}
    </span>
  );
}

function SectionTitle({ children }: { children: ReactNode }) {
  return <h3 className="px-1 pb-1 text-[10px] font-bold tracking-[0.14em] text-slate-400 uppercase">{children}</h3>;
}

/** Danh sách hàng mảnh (icon · nhãn · gợi ý ngắn · ›). */
function MenuList({
  title,
  items,
  tone = 'default',
  onOpenModal,
}: {
  title?: string;
  items: MenuItem[];
  tone?: 'default' | 'admin';
  onOpenModal?: OpenModal;
}) {
  if (items.length === 0) return null;
  return (
    <section>
      {title ? <SectionTitle>{title}</SectionTitle> : null}
      <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {items.map((item) => (
          <li key={item.href}>
            <ItemLink
              item={item}
              onOpenModal={onOpenModal}
              className="group flex items-center gap-2.5 px-3 py-2 transition hover:bg-slate-50 active:bg-slate-100"
            >
              <span
                className={`shrink-0 [&_svg]:h-4 [&_svg]:w-4 ${tone === 'admin' ? 'text-[#0F766E]' : 'text-slate-500'}`}
              >
                {item.icon}
              </span>
              <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-slate-800">
                {item.label}
                {item.hint ? (
                  <span className="ml-1.5 text-[11px] font-normal text-slate-400 italic">{item.hint}</span>
                ) : null}
              </span>
              <Badge value={item.badge} />
              <span className="shrink-0 text-slate-300 transition group-hover:text-slate-500 [&_svg]:h-3.5 [&_svg]:w-3.5">
                {ICON.chevron}
              </span>
            </ItemLink>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Lưới icon 4 cột — gọn cho các lối tắt hay dùng. */
function MenuGrid({ title, items }: { title?: string; items: MenuItem[] }) {
  if (items.length === 0) return null;
  return (
    <section>
      {title ? <SectionTitle>{title}</SectionTitle> : null}
      <ul className="grid grid-cols-4 gap-1 rounded-xl border border-slate-200 bg-white p-1">
        {items.map((item) => (
          <li key={item.href}>
            <ItemLink
              item={item}
              className="relative flex h-full flex-col items-center gap-1 rounded-lg px-0.5 py-2 text-center transition hover:bg-slate-50 active:bg-slate-100"
            >
              <span
                className={`inline-flex h-8 w-8 items-center justify-center rounded-lg [&_svg]:h-[18px] [&_svg]:w-[18px] ${
                  item.tone === 'rose' ? 'bg-rose-50 text-rose-600' : 'bg-slate-100 text-slate-700'
                }`}
              >
                {item.icon}
              </span>
              <span className="line-clamp-2 text-[10.5px] leading-tight font-semibold text-slate-700">
                {item.short || item.label}
              </span>
              <Badge value={item.badge} className="absolute top-1 right-2" />
            </ItemLink>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Thông tin liên hệ công khai (cấu hình admin) — cache sessionStorage trong phiên. */
function usePublicContact() {
  const [contact, setContact] = useState<PublicSiteContact>(PUBLIC_SITE_CONTACT_FALLBACK);
  useEffect(() => {
    let cancelled = false;
    void loadPublicSiteContactCached().then((next) => {
      if (!cancelled) setContact(next);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  return contact;
}

function buildContactItems(contact: PublicSiteContact): MenuItem[] {
  const hotline = contact.hotline.trim();
  const hotlineDigits = hotline.replace(/[^\d+]/g, '');
  const zalo = contact.zalo.trim() || (hotlineDigits ? `https://zalo.me/${hotlineDigits.replace(/^\+84/, '0')}` : '');
  const facebook = contact.facebook.trim();
  const email = contact.email.trim();
  const items: MenuItem[] = [];
  if (zalo) {
    items.push({
      href: zalo,
      icon: ICON.chat,
      label: 'Zalo OA',
      hint: 'Liên hệ Zalo cho chúng tôi.',
      external: true,
    });
  }
  if (facebook) {
    items.push({
      href: facebook,
      icon: ICON.thumbsUp,
      label: 'Fanpage',
      hint: 'Liên hệ Fanpage cho chúng tôi.',
      external: true,
    });
  }
  if (hotlineDigits) {
    items.push({
      href: `tel:${hotlineDigits}`,
      icon: ICON.phone,
      label: 'Hotline',
      hint: `Gọi ${hotline}`,
      external: true,
    });
  }
  if (email) {
    items.push({
      href: `mailto:${email}`,
      icon: ICON.mail,
      label: 'Email',
      hint: email,
      external: true,
    });
  }
  return items;
}

/** Mục chỉ dành cho người đăng tin — ẩn với người dùng bình thường (Khách). */
const POSTER_ONLY_SECTIONS: MapAccountModalSection[] = ['public-profile', 'billing', 'broker'];

const PRODUCT_ITEMS: MenuItem[] = [
  {
    href: '/',
    icon: ICON.cubes,
    label: 'Sản phẩm',
    hint: 'Hệ sinh thái Landify',
    modal: 'product',
  },
];

/** Nền thẻ tối: lưới mảnh + quầng sáng vàng (giống thẻ thành viên). */
const CARD_BG_STYLE = {
  backgroundImage:
    'radial-gradient(circle at 100% 0%, rgba(245,158,11,0.28), transparent 45%), radial-gradient(circle at 0% 100%, rgba(15,118,110,0.35), transparent 50%), linear-gradient(rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.04) 1px, transparent 1px)',
  backgroundSize: '100% 100%, 100% 100%, 18px 18px, 18px 18px',
} as const;

function StatTile({ label, value, accent = false }: { label: string; value: ReactNode; accent?: boolean }) {
  return (
    <div className="min-w-0 px-2 py-1.5">
      <p className="truncate text-[9.5px] font-semibold tracking-wide text-slate-400 uppercase">{label}</p>
      <p className={`truncate text-[13px] font-bold tabular-nums ${accent ? 'text-[#FBBF24]' : 'text-slate-100'}`}>
        {value}
      </p>
    </div>
  );
}

/** Chia sẻ hồ sơ cá nhân của môi giới: hộp thoại chia sẻ của thiết bị, không có thì sao chép liên kết. */
function ShareProfileButton({ path, name }: { path: string; name: string }) {
  const [copied, setCopied] = useState(false);

  const share = async () => {
    const url = `${window.location.origin}${path}`;
    const title = `Môi giới ${name} | LANDIFI`;
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, url });
        return;
      } catch (error) {
        // Người dùng đóng hộp thoại chia sẻ → không sao chép thay
        if ((error as { name?: string } | null)?.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.prompt('Sao chép liên kết hồ sơ:', url);
      return;
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <button
      type="button"
      onClick={() => void share()}
      title="Chia sẻ hồ sơ cá nhân của bạn"
      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] px-2.5 py-1 text-[11px] font-bold text-landifi-ink transition hover:brightness-105 [&_svg]:h-3 [&_svg]:w-3"
    >
      {ICON.share}
      {copied ? 'Đã sao chép' : 'Chia sẻ'}
    </button>
  );
}

function MemberCard({ account, onOpenModal }: { account: MapAccount; onOpenModal: OpenModal }) {
  const expires = formatDate(account.packageExpiresAt);
  const packageLabel = account.packageName || (account.isFreePackage ? 'Miễn phí' : 'Gói');
  return (
    <div
      className="relative overflow-hidden rounded-2xl bg-landifi-card p-3 text-white shadow-[0_8px_20px_rgba(10,12,16,0.28)]"
      style={CARD_BG_STYLE}
    >
      <div className="flex items-center gap-2.5">
        <span className="relative shrink-0">
          <MapAccountAvatar
            account={account}
            className="h-10 w-10 bg-white/10 text-sm text-[#FBBF24] ring-1 ring-white/20"
          />
          <span
            className="absolute right-0 bottom-0 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-landifi-card"
            aria-hidden
          />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] leading-tight font-bold">{account.name}</p>
          <p className="truncate text-[11px] text-slate-400">
            {account.phone || account.email}
            <span className="mx-1 text-slate-600">·</span>
            <span className="text-slate-300">{account.roleLabel}</span>
            {account.brokerLevelLabel ? (
              <span className="ml-1 text-[#FBBF24]">· {account.brokerLevelLabel}</span>
            ) : null}
          </p>
        </div>
        {account.isBroker && account.posterPagePath ? (
          <ShareProfileButton path={account.posterPagePath} name={account.name} />
        ) : null}
      </div>

      {!account.isEmailVerified ? (
        <button
          type="button"
          onClick={() => onOpenModal('profile')}
          aria-haspopup="dialog"
          className="mt-2 block w-full rounded-lg bg-rose-500/15 px-2 py-1 text-left text-[10.5px] font-semibold text-rose-200"
        >
          Email chưa xác thực — bấm để xác thực
        </button>
      ) : null}

      {account.canManageListings ? (
        <div className="mt-2.5 grid grid-cols-3 divide-x divide-white/10 rounded-xl border border-white/10 bg-white/[0.04]">
          <StatTile
            label="Ví LAND"
            value={account.landBalance != null ? NUM_FMT.format(account.landBalance) : '—'}
            accent
          />
          <StatTile label={packageLabel} value={expires ?? (account.isFreePackage ? 'Vô hạn' : '—')} />
          <StatTile
            label="Tin hiển thị"
            value={
              account.maxListings != null && account.usedListings != null
                ? `${account.usedListings}/${account.maxListings}`
                : '—'
            }
          />
        </div>
      ) : null}
    </div>
  );
}

function GuestCard() {
  const returnPath = useReturnPath();
  return (
    <div className="relative overflow-hidden rounded-2xl bg-landifi-card p-3 text-white" style={CARD_BG_STYLE}>
      <div className="flex items-center gap-2.5">
        <MapAccountAvatar account={null} className="h-10 w-10 bg-white/10 text-slate-300" />
        <div className="min-w-0">
          <p className="text-[14px] leading-tight font-bold">Bạn chưa đăng nhập</p>
          <p className="truncate text-[11px] text-slate-400">Lưu tin, xem liên hệ, đăng tin, ví LAND</p>
        </div>
      </div>
      <div className="mt-2.5 grid grid-cols-2 gap-1.5">
        <Link
          href={`/login?next=${encodeURIComponent(returnPath)}`}
          className="inline-flex items-center justify-center gap-1 rounded-full bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] px-3 py-1.5 text-[12px] font-bold text-landifi-ink transition hover:brightness-105 [&_svg]:h-3.5 [&_svg]:w-3.5"
        >
          {ICON.login}
          Đăng nhập
        </Link>
        <Link
          href="/register"
          className="inline-flex items-center justify-center rounded-full border border-white/20 bg-white/5 px-3 py-1.5 text-[12px] font-bold text-white transition hover:bg-white/10"
        >
          Đăng ký
        </Link>
      </div>
    </div>
  );
}

/** Mở panel Tìm trọ: tạo mới (form theo bộ lọc hiện tại) hoặc mở thẳng phòng phù hợp của 1 yêu cầu. */
export type OpenSearchAlerts = (opts?: { create?: boolean; alertId?: string }) => void;

const RADAR_PATH = SEARCH_ALERT_ICON_PATH;

/** Khối "Tìm trọ" trong panel tài khoản — tóm tắt yêu cầu đang theo dõi + lối tắt tạo / quản lý. */
function SearchAlertsCard({ onOpen }: { onOpen: OpenSearchAlerts }) {
  const [alerts, setAlerts] = useState<SearchAlert[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void listSearchAlertsAction()
      .then((r) => {
        if (cancelled) return;
        setAlerts(r.data ?? []);
        setFailed(Boolean(r.error));
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const active = alerts?.filter((a) => a.isActive) ?? [];
  const totalMatches = active.reduce((sum, a) => sum + (a.matchCount || 0), 0);

  return (
    <section>
      <div className="flex items-center justify-between px-1 pb-1">
        <h3 className="text-[10px] font-bold tracking-[0.14em] text-slate-400 uppercase">Tìm trọ</h3>
        {alerts && alerts.length > 0 ? (
          <button
            type="button"
            onClick={() => onOpen()}
            className="text-[11px] font-semibold text-[#0F766E] hover:underline"
          >
            Quản lý ›
          </button>
        ) : null}
      </div>
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {alerts === null && !failed ? (
          <div className="space-y-1.5 p-3" aria-busy="true">
            <span className="block h-3 w-2/3 animate-pulse rounded bg-slate-100" />
            <span className="block h-3 w-1/2 animate-pulse rounded bg-slate-100" />
          </div>
        ) : !alerts || alerts.length === 0 ? (
          <div className="flex items-center gap-2.5 p-3">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#CCFBF1] text-[#0F766E]">
              <Svg className="h-[18px] w-[18px]">
                <path d={RADAR_PATH} />
              </Svg>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-semibold text-slate-800">Đăng ký tìm trọ phù hợp</span>
              <span className="block text-[11px] leading-snug text-slate-500">
                {failed ? 'Chưa tải được yêu cầu.' : 'Phòng đăng mới sau khi đăng ký mà khớp nhu cầu sẽ được gửi qua email.'}
              </span>
            </span>
            <button
              type="button"
              onClick={() => onOpen({ create: true })}
              className="shrink-0 rounded-lg bg-[#115E59] px-2.5 py-1.5 text-[11.5px] font-bold text-white hover:brightness-110"
            >
              Tạo yêu cầu
            </button>
          </div>
        ) : (
          <>
            <p className="border-b border-slate-100 px-3 py-1.5 text-[11px] text-slate-500">
              Đang theo dõi <b className="text-slate-700">{active.length}</b>/{alerts.length} yêu cầu ·{' '}
              <b className="text-[#0F766E]">{totalMatches}</b> phòng phù hợp
            </p>
            <ul className="divide-y divide-slate-100">
              {alerts.slice(0, 3).map((a) => (
                <li key={a.id}>
                  <button
                    type="button"
                    onClick={() => onOpen({ alertId: a.id })}
                    className={`group flex w-full items-center gap-2.5 px-3 py-2 text-left transition hover:bg-slate-50 ${
                      a.isActive ? '' : 'opacity-60'
                    }`}
                  >
                    <span className="shrink-0 text-[#0F766E]">
                      <Svg className="h-4 w-4">
                        <path d={RADAR_PATH} />
                      </Svg>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12.5px] font-semibold text-slate-800">{a.name}</span>
                      <span className="block truncate text-[10.5px] text-slate-400">
                        {a.isActive ? describeSearchAlert(a).slice(0, 3).join(' · ') : 'Tạm dừng'}
                      </span>
                    </span>
                    <span
                      className={`shrink-0 [&_svg]:h-3.5 [&_svg]:w-3.5 ${a.emailEnabled ? 'text-[#0F766E]' : 'text-slate-300'}`}
                      title={a.emailEnabled ? 'Đang gửi email' : 'Đã tắt email'}
                    >
                      {ICON.mail}
                    </span>
                    <span className="shrink-0 rounded-full bg-[#F0FDFA] px-1.5 py-px text-[10.5px] font-bold tabular-nums text-[#0F766E]">
                      {a.matchCount}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {alerts.length < MAX_SEARCH_ALERTS ? (
              <button
                type="button"
                onClick={() => onOpen({ create: true })}
                className="flex w-full items-center justify-center gap-1 border-t border-slate-100 py-1.5 text-[11.5px] font-semibold text-[#0F766E] hover:bg-[#F0FDFA] [&_svg]:h-3.5 [&_svg]:w-3.5"
              >
                {ICON.plus}
                Thêm yêu cầu
              </button>
            ) : null}
          </>
        )}
      </div>
    </section>
  );
}

const APPOINTMENT_STATUS: Record<AppointmentStatus, { label: string; tone: string }> = {
  pending: { label: 'Chờ xác nhận', tone: 'bg-amber-50 text-amber-800' },
  confirmed: { label: 'Đã xác nhận', tone: 'bg-emerald-50 text-emerald-800' },
  rejected: { label: 'Đã từ chối', tone: 'bg-rose-50 text-rose-700' },
  cancelled: { label: 'Đã hủy', tone: 'bg-slate-100 text-slate-500' },
  expired: { label: 'Đã qua', tone: 'bg-slate-100 text-slate-500' },
};

const APPOINTMENT_PREVIEW = 4;

function formatAppointmentWhen(iso: string) {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return '—';
  return date.toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
  });
}

/** Lịch còn hiệu lực (chờ / đã xác nhận) lên trước, theo giờ hẹn gần nhất; còn lại xếp sau. */
function sortAppointments(items: ListingAppointment[]) {
  const live = (s: AppointmentStatus) => s === 'pending' || s === 'confirmed';
  return [...items].sort((a, b) => {
    const la = live(a.status) ? 0 : 1;
    const lb = live(b.status) ? 0 : 1;
    if (la !== lb) return la - lb;
    const ta = new Date(a.scheduledAt).getTime();
    const tb = new Date(b.scheduledAt).getTime();
    return la === 0 ? ta - tb : tb - ta;
  });
}

/** Khối "Lịch hẹn" trong panel tài khoản — lịch sắp tới + lối tắt sang trang quản lý lịch hẹn. */
function AppointmentsCard({ canReceive }: { canReceive: boolean }) {
  const [tab, setTab] = useState<'mine' | 'received'>(canReceive ? 'received' : 'mine');
  const [data, setData] = useState<Record<'mine' | 'received', { items: ListingAppointment[]; total: number } | null>>({
    mine: null,
    received: null,
  });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    void getAppointmentsAction(tab)
      .then((r) => {
        if (cancelled) return;
        if (r.error) setError(r.error);
        setData((prev) => ({ ...prev, [tab]: { items: r.items, total: r.total } }));
      })
      .catch(() => {
        if (!cancelled) setError('Không tải được lịch hẹn.');
      });
    return () => {
      cancelled = true;
    };
  }, [tab]);

  const current = data[tab];
  const items = current ? sortAppointments(current.items).slice(0, APPOINTMENT_PREVIEW) : [];
  const pendingCount =
    tab === 'received' && current ? current.items.filter((i) => i.status === 'pending').length : 0;
  const manageHref = `/dashboard/lich-hen?tab=${tab}`;

  return (
    <section>
      <div className="flex items-center justify-between px-1 pb-1">
        <h3 className="text-[10px] font-bold tracking-[0.14em] text-slate-400 uppercase">Lịch hẹn xem phòng</h3>
        <Link href={manageHref} className="text-[11px] font-semibold text-[#0F766E] hover:underline">
          Quản lý ›
        </Link>
      </div>
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {canReceive ? (
          <div className="flex gap-1 border-b border-slate-100 p-1.5">
            {(
              [
                ['received', 'Khách đặt với tôi'],
                ['mine', 'Lịch tôi đã đặt'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setTab(value)}
                className={`flex-1 rounded-lg px-2 py-1 text-[11.5px] font-semibold transition ${
                  tab === value ? 'bg-[#115E59] text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        ) : null}

        {current === null && !error ? (
          <div className="space-y-1.5 p-3" aria-busy="true">
            <span className="block h-3 w-2/3 animate-pulse rounded bg-slate-100" />
            <span className="block h-3 w-1/2 animate-pulse rounded bg-slate-100" />
          </div>
        ) : error ? (
          <p className="px-3 py-3 text-[12px] text-rose-600">{error}</p>
        ) : items.length === 0 ? (
          <div className="flex items-center gap-2.5 p-3">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#CCFBF1] text-[#0F766E] [&_svg]:h-[18px] [&_svg]:w-[18px]">
              {ICON.calendar}
            </span>
            <span className="min-w-0 flex-1 text-[12px] leading-snug text-slate-500">
              {tab === 'received'
                ? 'Chưa có khách đặt lịch xem phòng trên tin của bạn.'
                : 'Bạn chưa đặt lịch hẹn nào. Bấm "Đặt lịch xem phòng" trong chi tiết tin để đặt.'}
            </span>
          </div>
        ) : (
          <>
            {pendingCount > 0 ? (
              <p className="border-b border-slate-100 px-3 py-1.5 text-[11px] text-slate-500">
                <b className="text-amber-700">{pendingCount}</b> lịch đang chờ bạn xác nhận
              </p>
            ) : null}
            <ul className="divide-y divide-slate-100">
              {items.map((item) => {
                const meta = APPOINTMENT_STATUS[item.status] ?? APPOINTMENT_STATUS.expired;
                const href = buildListingPublicPath({
                  slug: item.listingSlug || undefined,
                  code: item.listingCode || undefined,
                  title: item.listingTitle || undefined,
                  id: item.listingId,
                });
                return (
                  <li key={item.id}>
                    <Link href={href} className="block px-3 py-2 transition hover:bg-slate-50">
                      <span className="flex items-start gap-2">
                        <span className="line-clamp-1 min-w-0 flex-1 text-[12.5px] font-semibold text-slate-800">
                          {item.listingTitle || `Tin #${item.listingId}`}
                        </span>
                        <span className={`shrink-0 rounded-md px-1.5 py-px text-[10.5px] font-semibold ${meta.tone}`}>
                          {meta.label}
                        </span>
                      </span>
                      <span className="mt-0.5 block text-[11.5px] text-slate-600">
                        <b className="tabular-nums">{formatAppointmentWhen(item.scheduledAt)}</b>
                        {item.roomLabel ? ` · ${item.roomLabel}` : ''}
                        {tab === 'received' ? ` · ${item.fullName}` : ''}
                      </span>
                      {tab === 'received' ? (
                        <span className="block text-[11px] text-slate-400">
                          {item.phone}
                          {item.isGuest ? ' · Khách lẻ' : ''}
                        </span>
                      ) : item.listingAddress ? (
                        <span className="block truncate text-[11px] text-slate-400">{item.listingAddress}</span>
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
            {current && current.total > items.length ? (
              <Link
                href={manageHref}
                className="flex w-full items-center justify-center border-t border-slate-100 py-1.5 text-[11.5px] font-semibold text-[#0F766E] hover:bg-[#F0FDFA]"
              >
                Xem tất cả {current.total} lịch hẹn
              </Link>
            ) : null}
          </>
        )}
      </div>
    </section>
  );
}

/**
 * Panel "Tài khoản" — hiển thị trong bảng bên của bản đồ (cùng chỗ danh sách / bộ lọc):
 * thẻ thành viên (ví LAND, gói, hạn mức) + lối tắt quản lý + quản trị + liên hệ + đăng xuất.
 */
export function MapAccountPanel({
  account,
  onClose,
  onAccountChanged,
  onOpenNotifications,
  onOpenSearchAlerts,
  onOpenSos,
}: {
  account: MapAccount | null;
  onClose: () => void;
  /** Mở bảng SOS (Công an / cứu hộ gần nhất) ngay trên bản đồ */
  onOpenSos?: () => void;
  /** Dữ liệu tài khoản có thể đã đổi trong modal → nạp lại thẻ (không tải lại trang) */
  onAccountChanged?: () => void;
  /** Mở panel Thông báo (cùng bảng bên) */
  onOpenNotifications?: () => void;
  /** Mở panel Tìm trọ (cùng bảng bên) */
  onOpenSearchAlerts?: OpenSearchAlerts;
}) {
  const returnPath = useReturnPath();
  const unread = account?.unreadNotifications ?? 0;
  const contact = usePublicContact();
  const contactItems = useMemo(() => buildContactItems(contact), [contact]);
  const [modal, setModal] = useState<MapAccountModalSection | null>(null);

  const canManageListings = account?.canManageListings === true;

  const manageItems: MenuItem[] =
    account && canManageListings
      ? [
          { href: '/dashboard', icon: ICON.grid, label: 'Tổng quan' },
          {
            href: POST_LISTING_PATH,
            icon: ICON.plusBox,
            label: 'Đăng tin mới',
            short: 'Đăng tin',
          },
          {
            href: '/dashboard/tin-dang',
            icon: ICON.listings,
            label: 'Tin đăng của tôi',
            short: 'Tin của tôi',
          },
          ...(account.posterPagePath
            ? [
                {
                  href: account.posterPagePath,
                  icon: ICON.idCard,
                  label: 'Trang tin của tôi',
                  short: 'Trang tin',
                },
              ]
            : []),
          {
            href: '/dashboard/lich-hen',
            icon: ICON.calendar,
            label: 'Lịch hẹn xem phòng',
            short: 'Lịch hẹn',
          },
          {
            href: '/dashboard/notifications',
            icon: ICON.bell,
            label: 'Thông báo',
            badge: unread,
          },
          {
            href: '/dashboard/bao-cao',
            icon: ICON.flag,
            label: 'Quản lý báo cáo',
            short: 'Báo cáo',
          },
          {
            href: '/dashboard/doi-tac-dich-vu',
            icon: ICON.handshake,
            label: 'Đối tác dịch vụ',
            short: 'Đối tác',
          },
          account.canManageOrganization
            ? {
                href: '/dashboard/organization-management',
                icon: ICON.org,
                label: 'Quản lý tổ chức',
                short: 'Tổ chức',
              }
            : {
                href: '/dashboard/account-upgrade',
                icon: ICON.upgrade,
                label: 'Nâng cấp tài khoản',
                short: 'Nâng cấp',
              },
        ]
      : [];

  const accountItems: MenuItem[] = account
    ? (
        [
          {
            href: '/dashboard/settings?tab=profile',
            icon: ICON.user,
            label: 'Thông tin tài khoản',
            modal: 'profile',
          },
          {
            href: '/dashboard/settings?tab=public-profile',
            icon: ICON.idCard,
            label: 'Hồ sơ công khai',
            modal: 'public-profile',
          },
          {
            href: '/dashboard/settings?tab=password',
            icon: ICON.lock,
            label: 'Đổi mật khẩu',
            modal: 'password',
          },
          {
            href: '/dashboard/billing',
            icon: ICON.wallet,
            label: 'Ví LAND & giao dịch',
            modal: 'billing',
          },
          {
            href: '/dashboard/xac-thuc-moi-gioi',
            icon: ICON.shield,
            // Đã xác thực (Chủ nhà / Môi giới) → "Vai trò: …" mở thông tin vai trò; chưa → xác thực
            label:
              account.roleLabel === 'Chủ nhà' || account.brokerLevelLabel
                ? `Vai trò: ${account.brokerLevelLabel || account.roleLabel}`
                : 'Xác thực chủ nhà / môi giới',
            modal: 'broker',
          },
        ] satisfies MenuItem[]
      ).filter((item) => canManageListings || !item.modal || !POSTER_ONLY_SECTIONS.includes(item.modal))
    : [];

  const adminItems: MenuItem[] = account?.isAdmin
    ? [
        { href: '/admin', icon: ICON.admin, label: 'Trang quản trị' },
        { href: '/admin/listings', icon: ICON.check, label: 'Duyệt tin đăng' },
        { href: '/admin/users', icon: ICON.users, label: 'Người dùng' },
      ]
    : [];

  // Phục vụ công: bản đồ dịch vụ công, khẩn cấp, SOS, danh bạ — cho mọi người (kể cả khách)
  const publicServiceItems: MenuItem[] = [
    {
      href: PUBLIC_SERVICE_MAP_PATH,
      icon: ICON.landmark,
      label: 'Bản đồ hành chính TP. Cần Thơ',
      short: 'Hành chính',
    },
    {
      href: EMERGENCY_MAP_PATH,
      icon: ICON.siren,
      label: 'Bản đồ khẩn cấp — Công an & Cứu hộ',
      short: 'Khẩn cấp',
      tone: 'rose',
    },
    ...(onOpenSos
      ? [
          {
            href: '#sos',
            icon: ICON.locate,
            label: 'SOS — Công an, cứu hộ gần tôi',
            short: 'SOS gần tôi',
            tone: 'rose' as const,
            onClick: onOpenSos,
          },
        ]
      : []),
    {
      href: '/dich-vu?cat=ho-tro',
      icon: ICON.book,
      label: 'Danh bạ hỗ trợ, cứu hộ',
      short: 'Danh bạ',
    },
  ];

  const supportItems: MenuItem[] = [
    ...PRODUCT_ITEMS,
    {
      href: '/ho-tro',
      icon: ICON.help,
      label: 'Quy định và hỗ trợ',
      modal: 'support',
    },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col bg-slate-50">
      {/* Header vàng thương hiệu */}
      <div className="flex shrink-0 items-center gap-2 bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] px-3 py-2 text-landifi-ink">
        <span className="[&_svg]:h-4 [&_svg]:w-4">{ICON.user}</span>
        <h2 className="min-w-0 flex-1 truncate text-[15px] font-bold">Tài khoản</h2>
        <div className="flex items-center overflow-hidden rounded-xl bg-white/85 shadow-sm">
          {account ? (
            <button
              type="button"
              onClick={onOpenNotifications}
              className="relative inline-flex h-8 w-9 items-center justify-center border-r border-slate-200/80 text-slate-700 transition hover:bg-white [&_svg]:h-4 [&_svg]:w-4"
              aria-label={unread > 0 ? `Thông báo (${unread} chưa đọc)` : 'Thông báo'}
              title="Thông báo"
            >
              {ICON.bell}
              {unread > 0 ? (
                <span
                  className="absolute top-1 right-1.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white"
                  aria-hidden
                />
              ) : null}
            </button>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-9 items-center justify-center text-slate-700 transition hover:bg-white [&_svg]:h-4 [&_svg]:w-4"
            aria-label="Đóng tài khoản"
            title="Đóng"
          >
            {ICON.close}
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 pt-3 pb-4">
        {account ? <MemberCard account={account} onOpenModal={setModal} /> : <GuestCard />}
        {account ? <AppointmentsCard canReceive={canManageListings} /> : null}
        {account && onOpenSearchAlerts ? <SearchAlertsCard onOpen={onOpenSearchAlerts} /> : null}
        {!account && onOpenSearchAlerts ? (
          <button
            type="button"
            onClick={() => onOpenSearchAlerts()}
            className="flex w-full items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-left transition hover:bg-slate-50"
          >
            <span className="text-[#0F766E]">
              <Svg className="h-4 w-4">
                <path d={RADAR_PATH} />
              </Svg>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-semibold text-slate-800">Tìm trọ</span>
              <span className="block truncate text-[11px] text-slate-400">Đăng nhập để nhận phòng phù hợp qua email</span>
            </span>
            <span className="text-slate-300 [&_svg]:h-3.5 [&_svg]:w-3.5">{ICON.chevron}</span>
          </button>
        ) : null}
        <MenuGrid title="Quản lý tin đăng" items={manageItems} />
        <MenuGrid title="Dịch vụ tiện ích" items={publicServiceItems} />
        <MenuList title="Tài khoản" items={accountItems} onOpenModal={setModal} />
        <MenuList title="Quản trị" items={adminItems} tone="admin" />
        <MenuGrid title="Liên hệ" items={contactItems} />
        <MenuList items={supportItems} onOpenModal={setModal} />

        {account ? (
          <form action={logoutAndReturnAction}>
            <input type="hidden" name="next" value={returnPath} />
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 py-2 text-[13px] font-bold text-rose-600 transition hover:bg-rose-50 [&_svg]:h-4 [&_svg]:w-4"
            >
              {ICON.logout}
              Đăng xuất
            </button>
          </form>
        ) : null}
      </div>

      {modal ? (
        <MapAccountModal
          section={modal}
          isLoggedIn={Boolean(account)}
          onChangeSection={setModal}
          onClose={() => setModal(null)}
          onDataChanged={onAccountChanged}
          hiddenSections={canManageListings ? [] : POSTER_ONLY_SECTIONS}
        />
      ) : null}
    </div>
  );
}
