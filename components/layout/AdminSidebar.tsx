'use client';

import { logoutAction } from '@/app/actions/auth.actions';
import { getAdminReviewCountsAction } from '@/app/actions/notifications.actions';
import { getPendingTopupCountAction } from '@/app/actions/admin-topup.actions';
import { getPendingServicePartnerCountAction } from '@/app/actions/service-partners.actions';
import { AppLogo } from '@/components/layout/AppLogo';
import { ADMIN_BADGES_REFRESH_EVENT } from '@/components/notifications/NotificationsListPanel';
import { cn } from '@/lib/cn';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';

type NavLink = { type: 'link'; href: string; label: string; icon: string };
type NavChild = {
  href: string;
  label: string;
  /** Tiêu đề phụ hiện phía trên mục này (chia nhóm con dài thành từng phần) */
  section?: string;
};
type NavGroup = {
  type: 'group';
  id: string;
  label: string;
  icon: string;
  children: NavChild[];
};
/** Tiêu đề khu vực trong menu (thu gọn → đường kẻ) */
type NavSection = { type: 'section'; label: string };
type NavItem = NavLink | NavGroup | NavSection;

/**
 * Menu admin — 3 khu theo tần suất dùng:
 * Tổng quan (Dashboard, Thống kê) · Vận hành (Tin đăng, Thanh toán, Người dùng, Đối tác dịch vụ) ·
 * Nội dung & cấu hình (Nội dung, Danh mục dữ liệu, Hệ thống).
 */
const ADMIN_NAV_ITEMS: NavItem[] = [
  { type: 'section', label: 'Tổng quan' },
  { type: 'link', href: '/admin', label: 'Dashboard', icon: 'dashboard' },
  {
    type: 'group',
    id: 'stats',
    label: 'Thống kê',
    icon: 'chart',
    children: [
      { href: '/admin/topup-revenue', label: 'Doanh thu hệ thống' },
      { href: '/admin/visitor-stats', label: 'Khách truy cập' },
      { href: '/admin/registration-stats', label: 'Người dùng đăng ký' },
      { href: '/admin/listing-stats', label: 'Lượt xem & quan tâm tin' },
    ],
  },

  { type: 'section', label: 'Vận hành' },
  {
    type: 'group',
    id: 'listings',
    label: 'Tin đăng',
    icon: 'listing',
    children: [
      { href: '/admin/listings', label: 'Tin người dùng đăng' },
      { href: '/admin/listings-scraped', label: 'Tin thu thập (cào)' },
      { href: '/admin/reports', label: 'Báo cáo vi phạm' },
      { href: '/admin/location-checkins', label: 'Xác thực vị trí (GPS)' },
    ],
  },
  {
    type: 'group',
    id: 'billing',
    label: 'Thanh toán',
    icon: 'wallet',
    children: [
      { href: '/admin/topup-orders', label: 'Đơn nạp LAND', section: 'Giao dịch' },
      { href: '/admin/sepay-transactions', label: 'Giao dịch SePay' },
      { href: '/admin/land-wallets', label: 'Ví LAND & giao dịch' },
      { href: '/admin/topup-packages', label: 'Gói nạp & khuyến mãi', section: 'Gói & cấu hình' },
      { href: '/admin/service-packages', label: 'Gói cước dịch vụ' },
      { href: '/admin/payment-methods', label: 'Cấu hình thanh toán' },
    ],
  },
  {
    type: 'group',
    id: 'users',
    label: 'Người dùng',
    icon: 'users',
    children: [
      { href: '/admin/users', label: 'Tài khoản' },
      { href: '/admin/listing-users', label: 'Người đăng tin' },
      { href: '/admin/broker-verifications', label: 'Xác thực chủ nhà / môi giới' },
    ],
  },
  {
    type: 'group',
    id: 'partners',
    label: 'Đối tác dịch vụ',
    icon: 'partner',
    children: [
      { href: '/admin/service-partners', label: 'Hồ sơ & đối tác' },
      { href: '/admin/service-partner-config', label: 'Loại dịch vụ & gói duy trì' },
      { href: '/admin/support-contacts', label: 'Hỗ trợ / Cứu hộ' },
    ],
  },

  { type: 'section', label: 'Nội dung & cấu hình' },
  {
    type: 'group',
    id: 'content',
    label: 'Nội dung',
    icon: 'article',
    children: [
      { href: '/admin/articles', label: 'Tất cả bài viết' },
      { href: '/admin/articles/new', label: 'Viết bài mới' },
      { href: '/admin/articles/categories', label: 'Danh mục bài viết' },
    ],
  },
  {
    type: 'group',
    id: 'catalog',
    label: 'Danh mục dữ liệu',
    icon: 'catalog',
    children: [
      { href: '/admin/room-types', label: 'Loại phòng' },
      { href: '/admin/amenities', label: 'Tiện ích tin đăng' },
      { href: '/admin/nearby-places', label: 'Tiện ích lân cận' },
      { href: '/admin/road-names', label: 'Tên đường / hẻm' },
    ],
  },
  {
    type: 'group',
    id: 'cadastral',
    label: 'Dữ liệu địa chính',
    icon: 'map',
    children: [
      { href: '/admin/cadastral', label: 'Tổng quan ranh thửa' },
      { href: '/admin/cadastral/upload', label: 'Upload dữ liệu' },
    ],
  },
  {
    type: 'group',
    id: 'planning',
    label: 'Dữ liệu quy hoạch',
    icon: 'layers',
    children: [
      { href: '/admin/planning', label: 'Tổng quan & job DGN' },
      { href: '/admin/planning/file-uploads', label: 'Quản lý file uploads' },
      { href: '/admin/planning/articles', label: 'Bài viết quy hoạch' },
    ],
  },
  { type: 'link', href: '/admin/maps', label: 'Bản đồ nội bộ', icon: 'map' },
  {
    type: 'group',
    id: 'system',
    label: 'Hệ thống',
    icon: 'settings',
    children: [
      { href: '/admin/notifications', label: 'Thông báo' },
      { href: '/admin/notifications/broadcasts', label: 'Thông báo hệ thống' },
      { href: '/admin/settings', label: 'Cấu hình hệ thống' },
    ],
  },
];

const BADGE_REFRESH_MS = 60_000;

function CountBadge({ count, inverted }: { count: number; inverted?: boolean }) {
  if (count <= 0) return null;
  return (
    <span
      className={cn(
        'ml-auto inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-[11px] font-bold tabular-nums',
        inverted ? 'bg-white text-teal-800' : 'bg-rose-600 text-white',
      )}
    >
      {count > 99 ? '99+' : count}
    </span>
  );
}

function NavIcon({ name, className }: { name: string; className?: string }) {
  const c = cn('h-5 w-5 shrink-0', className);
  if (name === 'dashboard') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={c}>
        <rect x="3.5" y="3.5" width="7.5" height="7.5" rx="1.5" stroke="currentColor" strokeWidth="1.8" />
        <rect x="13" y="3.5" width="7.5" height="4.8" rx="1.5" stroke="currentColor" strokeWidth="1.8" />
        <rect x="13" y="11.5" width="7.5" height="9" rx="1.5" stroke="currentColor" strokeWidth="1.8" />
        <rect x="3.5" y="14.2" width="7.5" height="6.3" rx="1.5" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    );
  }
  if (name === 'users') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={c}>
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="9" cy="7" r="4" stroke="currentColor" strokeWidth="1.8" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    );
  }
  if (name === 'partner') {
    // Hộp đồ nghề — đối tác dịch vụ (vận chuyển, sửa chữa, lắp đặt…)
    return (
      <svg viewBox="0 0 24 24" fill="none" className={c}>
        <rect x="3" y="8" width="18" height="12" rx="2" stroke="currentColor" strokeWidth="1.8" />
        <path d="M9 8V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18M10 13v2h4v-2" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    );
  }
  if (name === 'listing') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={c}>
        <path d="M5 5.5h14v13H5z" stroke="currentColor" strokeWidth="1.8" />
        <path d="M8 9h8M8 12.5h8M8 16h5" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    );
  }
  if (name === 'bell') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={c}>
        <path d="M6 8a6 6 0 1 1 12 0c0 7 3 7 3 7H3s3 0 3-7Z" stroke="currentColor" strokeWidth="1.8" />
        <path d="M10 19a2 2 0 0 0 4 0" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    );
  }
  if (name === 'map') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={c}>
        <path
          d="M9 4 3.8 6A1 1 0 0 0 3 7v12a1 1 0 0 0 1.2 1l4.8-1.2 6 1.2 5.2-2A1 1 0 0 0 21 17V5a1 1 0 0 0-1.2-1L15 5.2 9 4Z"
          stroke="currentColor"
          strokeWidth="1.6"
        />
        <path d="M9 4v14.6m6-13.4V20" stroke="currentColor" strokeWidth="1.6" />
      </svg>
    );
  }
  if (name === 'road') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={c}>
        <path d="M9 3 4 21M15 3l5 18" stroke="currentColor" strokeWidth="1.8" />
        <path
          d="M12 5v2.5M12 10.5V13M12 16.5V19"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (name === 'article') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={c}>
        <path d="M14.5 3.5H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-4.5-4.5Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M14.5 3.5V8H19M8.5 12.5h7M8.5 16h5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (name === 'catalog') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={c}>
        <path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" stroke="currentColor" strokeWidth="1.8" />
        <path d="M8 12.5h8M8 15.5h5" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    );
  }
  if (name === 'layers') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={c}>
        <path d="m12 3.5 8.5 4.5-8.5 4.5L3.5 8 12 3.5Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="m3.5 12 8.5 4.5 8.5-4.5M3.5 16l8.5 4.5 8.5-4.5" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      </svg>
    );
  }
  if (name === 'amenity') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={c}>
        <path d="M12 3v18M5 8h14M7 14h10" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    );
  }
  if (name === 'room') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={c}>
        <path d="M3 21V8l9-5 9 5v13" stroke="currentColor" strokeWidth="1.8" />
        <path d="M9 21v-8h6v8" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    );
  }
  if (name === 'chart') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={c}>
        <path d="M4 19V5M4 19h16" stroke="currentColor" strokeWidth="1.8" />
        <path d="M8 16v-5M12 16V8M16 16v-8" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    );
  }
  if (name === 'wallet') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={c}>
        <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18v3" stroke="currentColor" strokeWidth="1.8" />
        <rect x="4" y="8" width="16" height="11" rx="2" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="16" cy="13.5" r="1.3" fill="currentColor" />
      </svg>
    );
  }
  if (name === 'settings') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={c}>
        <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.8" />
        <path
          d="M19 12a7 7 0 0 0-.1-1l2-1.6-2-3.4-2.4 1a7 7 0 0 0-1.7-1L14.5 3h-5L9.2 6a7 7 0 0 0-1.7 1l-2.4-1-2 3.4 2 1.6a7 7 0 0 0 0 2l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 1.7 1l.3 3h5l.3-3a7 7 0 0 0 1.7-1l2.4 1 2-3.4-2-1.6c.1-.3.1-.7.1-1Z"
          stroke="currentColor"
          strokeWidth="1.4"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" className={c}>
      <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

function isPathActive(pathname: string, href: string) {
  if (href === '/admin') return pathname === '/admin';
  return pathname === href || pathname.startsWith(`${href}/`);
}

function isGroupActive(pathname: string, group: NavGroup) {
  return group.children.some((child) => isPathActive(pathname, child.href));
}

export function AdminSidebar() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [badges, setBadges] = useState<Record<string, number>>({});

  // Layout không render lại khi chuyển trang → tự làm mới số việc đang chờ
  useEffect(() => {
    let alive = true;
    const load = () => {
      if (document.hidden) return;
      Promise.all([
        getAdminReviewCountsAction(),
        getPendingTopupCountAction().catch(() => 0),
        getPendingServicePartnerCountAction().catch(() => 0),
      ])
        .then(([counts, pendingTopups, pendingPartners]) => {
          if (!alive) return;
          setBadges({
            '/admin/listings': counts.pendingListings,
            '/admin/reports': counts.pendingReports,
            '/admin/notifications': counts.unreadNotifications,
            '/admin/topup-orders': pendingTopups,
            '/admin/service-partners': pendingPartners,
          });
        })
        .catch(() => undefined);
    };
    load();
    const timer = window.setInterval(load, BADGE_REFRESH_MS);
    window.addEventListener(ADMIN_BADGES_REFRESH_EVENT, load);
    return () => {
      alive = false;
      window.clearInterval(timer);
      window.removeEventListener(ADMIN_BADGES_REFRESH_EVENT, load);
    };
  }, [pathname]);

  const groupBadge = (item: NavGroup) =>
    item.children.reduce((sum, child) => sum + (badges[child.href] ?? 0), 0);

  const activeGroupIds = useMemo(() => {
    const ids: string[] = [];
    for (const item of ADMIN_NAV_ITEMS) {
      if (item.type === 'group' && isGroupActive(pathname, item)) {
        ids.push(item.id);
      }
    }
    return ids;
  }, [pathname]);

  useEffect(() => {
    setOpenGroups((prev) => {
      const next = { ...prev };
      let changed = false;

      for (const item of ADMIN_NAV_ITEMS) {
        if (item.type !== 'group') continue;
        const active = activeGroupIds.includes(item.id);
        if (active) {
          if (next[item.id] === undefined) {
            next[item.id] = true;
            changed = true;
          }
        } else if (item.id in next) {
          delete next[item.id];
          changed = true;
        }
      }

      return changed ? next : prev;
    });
  }, [activeGroupIds]);

  const toggleGroup = (id: string) => {
    setOpenGroups((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setMobileOpen(true)}
        className="fixed left-3 top-3 z-40 rounded-lg border border-slate-300 bg-white p-2 text-slate-700 shadow lg:hidden"
        aria-label="Mở menu admin"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
          <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2" />
        </svg>
      </button>

      <div
        className={cn(
          'fixed inset-0 z-30 bg-black/50 transition lg:hidden',
          mobileOpen ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
        onClick={() => setMobileOpen(false)}
      />

      <aside
        className={cn(
          'fixed left-0 top-0 z-40 flex h-screen flex-col border-r border-slate-200 bg-white p-3 transition-all duration-300',
          collapsed ? 'w-[84px]' : 'w-[284px]',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
          'lg:sticky lg:translate-x-0',
        )}
      >
        <div className="mb-3 flex items-start justify-between rounded-xl border border-slate-200 bg-slate-50 p-3">
          <AppLogo variant={collapsed ? 'compact' : 'full'} className="justify-start" />
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              className="hidden rounded-md p-1.5 text-slate-700 hover:bg-white lg:inline-flex"
              aria-label={collapsed ? 'Mở rộng menu admin' : 'Thu gọn menu admin'}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none">
                <path
                  d={collapsed ? 'M9 6l6 6-6 6' : 'M15 6l-6 6 6 6'}
                  stroke="currentColor"
                  strokeWidth="2"
                />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="rounded-md p-1.5 text-slate-700 hover:bg-white lg:hidden"
              aria-label="Đóng menu admin"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none">
                <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" />
              </svg>
            </button>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto">
          {ADMIN_NAV_ITEMS.map((item, index) => {
            if (item.type === 'section') {
              return collapsed ? (
                index > 0 ? <div key={`s-${item.label}`} className="mx-3 my-2 border-t border-slate-200" /> : null
              ) : (
                <p
                  key={`s-${item.label}`}
                  className={cn(
                    'px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400',
                    index > 0 ? 'pt-4' : 'pt-1',
                  )}
                >
                  {item.label}
                </p>
              );
            }

            if (item.type === 'link') {
              const active = isPathActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition',
                    active
                      ? 'bg-teal-700 text-white'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900',
                    collapsed && 'justify-center px-2',
                  )}
                  title={collapsed ? item.label : undefined}
                >
                  <NavIcon name={item.icon} />
                  <span className={cn('truncate', collapsed && 'hidden')}>
                    {item.label}
                  </span>
                </Link>
              );
            }

            const groupActive = isGroupActive(pathname, item);
            const expanded = openGroups[item.id] === true;
            const firstChild = item.children[0]?.href || '/admin';

            if (collapsed) {
              return (
                <Link
                  key={item.id}
                  href={firstChild}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    'relative flex items-center justify-center rounded-xl px-2 py-2.5 text-sm transition',
                    groupActive
                      ? 'bg-teal-700 text-white'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900',
                  )}
                  title={item.label}
                >
                  <NavIcon name={item.icon} />
                  {groupBadge(item) > 0 ? (
                    <span className="absolute right-2 top-1.5 h-2.5 w-2.5 rounded-full bg-rose-600 ring-2 ring-white" />
                  ) : null}
                </Link>
              );
            }

            return (
              <div key={item.id} className="space-y-1">
                <button
                  type="button"
                  onClick={() => toggleGroup(item.id)}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition',
                    groupActive
                      ? 'bg-slate-100 font-semibold text-slate-900'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900',
                  )}
                  aria-expanded={expanded}
                >
                  <NavIcon name={item.icon} />
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  {!expanded ? <CountBadge count={groupBadge(item)} /> : null}
                  <svg
                    viewBox="0 0 24 24"
                    className={cn('h-4 w-4 shrink-0 transition', expanded && 'rotate-180')}
                    fill="none"
                    aria-hidden
                  >
                    <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2" />
                  </svg>
                </button>

                {expanded ? (
                  <div className="ml-2 space-y-1 border-l border-slate-200 pl-2">
                    {item.children.map((child, childIndex) => {
                      // Chỉ tô mục khớp dài nhất (vd. /admin/articles/new không tô cả /admin/articles)
                      const bestHref = item.children
                        .filter((c) => isPathActive(pathname, c.href))
                        .reduce<string | null>((best, c) => (!best || c.href.length > best.length ? c.href : best), null);
                      const active = child.href === bestHref;
                      return (
                        <div key={child.href}>
                          {child.section ? (
                            <p
                              className={cn(
                                'px-3 pb-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400',
                                childIndex > 0 ? 'pt-2' : 'pt-0.5',
                              )}
                            >
                              {child.section}
                            </p>
                          ) : null}
                        <Link
                          href={child.href}
                          onClick={() => setMobileOpen(false)}
                          className={cn(
                            'flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition',
                            active
                              ? 'bg-teal-700 text-white'
                              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                          )}
                        >
                          <span className="min-w-0 truncate">{child.label}</span>
                          <CountBadge count={badges[child.href] ?? 0} inverted={active} />
                        </Link>
                        </div>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            );
          })}
        </nav>

        <form action={logoutAction} className="mt-3">
          <button
            type="submit"
            className={cn(
              'flex w-full items-center gap-3 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-left text-sm font-medium text-slate-700 transition hover:bg-slate-50',
              collapsed && 'justify-center px-2',
            )}
            title={collapsed ? 'Đăng xuất' : undefined}
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none">
              <path
                d="M10 6H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h4M14 16l4-4-4-4m4 4H9"
                stroke="currentColor"
                strokeWidth="1.8"
              />
            </svg>
            <span className={cn(collapsed && 'hidden')}>Đăng xuất</span>
          </button>
        </form>
      </aside>
    </>
  );
}
