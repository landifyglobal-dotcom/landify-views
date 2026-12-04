'use client';

import { AppLogo } from '@/components/layout/AppLogo';
import { cn } from '@/lib/cn';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { FEATURE_API_KEYS } from '@/lib/features';
import { useEffect, useMemo, useState } from 'react';

/** Mục menu xác thực vai trò — chỉ hiện khi CHƯA xác thực; đã xác thực thì "Vai trò" nằm trong Cài đặt */
const ROLE_VERIFY_HREF = '/dashboard/xac-thuc-moi-gioi';
const ROLE_SETTINGS_HREF = '/dashboard/settings?tab=vai-tro';

type SidebarClientProps = {
  canManageOrganization: boolean;
  isOrganizationAccount: boolean;
  isOrganizationMember: boolean;
  isOrganizationLeader: boolean;
  /** Hiện «Quản lý báo cáo» khi user đã gửi ít nhất một báo cáo */
  showReportsNav?: boolean;
  /** "Chủ nhà" / "Môi giới" / "Môi giới chuyên nghiệp" — null: chưa xác thực vai trò */
  verifiedRoleLabel?: string | null;
  logoutAction: () => Promise<void>;
};

type NavItem = {
  href: string;
  label: string;
  icon: string;
  children?: Array<{ href: string; label: string }>;
};

const BASE_ITEMS: NavItem[] = [
  { href: '/dashboard', label: 'Bảng điều khiển', icon: 'dashboard' },
  { href: '/dashboard/tin-dang', label: 'Tin đăng', icon: 'listing' },
  { href: '/dashboard/uy-tin', label: 'Điểm uy tín', icon: 'badge' },
  { href: '/dashboard/lich-hen', label: 'Lịch hẹn xem phòng', icon: 'calendar' },
  { href: '/dashboard/bao-cao', label: 'Quản lý báo cáo', icon: 'flag' },
  { href: '/dashboard/notifications', label: 'Thông báo', icon: 'bell' },
  { href: '/dashboard/billing', label: 'Thanh toán', icon: 'wallet' },
  { href: '/dashboard/account-upgrade', label: 'Nâng cấp tài khoản', icon: 'upgrade' },
  { href: '/dashboard/xac-thuc-moi-gioi', label: 'Xác thực chủ nhà / môi giới', icon: 'shield' },
  { href: '/dashboard/doi-tac-dich-vu', label: 'Đối tác dịch vụ', icon: 'tools' },
  {
    href: '/dashboard/settings',
    label: 'Cài đặt',
    icon: 'settings',
    children: [
      { href: '/dashboard/settings?tab=profile', label: 'Thông tin' },
      { href: '/dashboard/settings?tab=public-profile', label: 'Hồ sơ cá nhân' },
      { href: '/dashboard/settings?tab=appearance', label: 'Giao diện' },
      { href: '/dashboard/settings?tab=notifications', label: 'Thông báo' },
      ...(FEATURE_API_KEYS ? [{ href: '/dashboard/settings?tab=api-keys', label: 'API Keys' }] : []),
      { href: '/dashboard/settings?tab=password', label: 'Mật khẩu' },
    ],
  },
];

function Icon({ name, className }: { name: string; className?: string }) {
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
  if (name === 'listing') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={c}>
        <path d="M5 5.5h14v13H5z" stroke="currentColor" strokeWidth="1.8" />
        <path d="M8 9h8M8 12.5h8M8 16h5" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    );
  }
  if (name === 'badge') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={c}>
        <path d="M12 3.5l6.5 2.6v5.2c0 4.1-2.8 7.6-6.5 9.2-3.7-1.6-6.5-5.1-6.5-9.2V6.1L12 3.5z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M12 8.6l1.1 2.2 2.4.35-1.75 1.7.41 2.4L12 14.1l-2.16 1.15.41-2.4-1.75-1.7 2.4-.35L12 8.6z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
      </svg>
    );
  }
  if (name === 'calendar') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={c}>
        <rect x="4" y="5.5" width="16" height="14.5" rx="2" stroke="currentColor" strokeWidth="1.8" />
        <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (name === 'wallet') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={c}>
        <rect x="3" y="6" width="18" height="12" rx="2" stroke="currentColor" strokeWidth="1.8" />
        <path d="M16 12h3" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    );
  }
  if (name === 'key') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={c}>
        <circle cx="8" cy="12" r="3.2" stroke="currentColor" strokeWidth="1.8" />
        <path d="M11 12h10m-4 0v2m-3-2v2" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    );
  }
  if (name === 'upgrade') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={c}>
        <path d="M12 5v14m0-14 5 5m-5-5-5 5" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    );
  }
  if (name === 'shield') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={c}>
        <path d="M12 3.5 5 6.5v5c0 4.3 3 7.7 7 9 4-1.3 7-4.7 7-9v-5z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="m9 12 2 2 4-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (name === 'tools') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={c}>
        <path d="M14.5 5.5a4 4 0 0 0 4.9 4.9l-8.3 8.3a2.1 2.1 0 0 1-3-3z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="m4 4 3 1 1 3-1.5 1.5-3-3z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      </svg>
    );
  }
  if (name === 'org') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={c}>
        <circle cx="7" cy="9" r="2.5" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="17" cy="9" r="2.5" stroke="currentColor" strokeWidth="1.8" />
        <path d="M3.5 18c.4-2.4 2.2-4 4.5-4s4.1 1.6 4.5 4M11.5 18c.4-2.4 2.2-4 4.5-4s4.1 1.6 4.5 4" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    );
  }
  if (name === 'settings') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={c}>
        <path d="M12 9.2A2.8 2.8 0 1 1 12 14.8A2.8 2.8 0 0 1 12 9.2Z" stroke="currentColor" strokeWidth="1.8" />
        <path d="M19 12a7 7 0 0 0-.1-1l2-1.6-2-3.4-2.4 1a7 7 0 0 0-1.7-1L14.5 3h-5L9.2 6a7 7 0 0 0-1.7 1l-2.4-1-2 3.4 2 1.6a7 7 0 0 0 0 2l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 1.7 1l.3 3h5l.3-3a7 7 0 0 0 1.7-1l2.4 1 2-3.4-2-1.6c.1-.3.1-.7.1-1Z" stroke="currentColor" strokeWidth="1.4" />
      </svg>
    );
  }
  if (name === 'bell') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={c}>
        <path
          d="M6 8a6 6 0 1 1 12 0c0 7 3 7 3 7H3s3 0 3-7Z"
          stroke="currentColor"
          strokeWidth="1.8"
        />
        <path d="M10 19a2 2 0 0 0 4 0" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    );
  }
  if (name === 'flag') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={c}>
        <path d="M5 21V4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <path
          d="M5 4.5h11l-1.7 3.5L16 11.5H5"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (name === 'logout') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={c}>
        <path d="M10 6H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h4" stroke="currentColor" strokeWidth="1.8" />
        <path d="M14 16l4-4-4-4m4 4H9" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" className={c}>
      <path d="M3 12h18M12 3v18" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

function MenuItem({
  item,
  active,
  collapsed,
  pathname,
  onNavigate,
}: {
  item: NavItem;
  active: boolean;
  collapsed: boolean;
  pathname: string;
  onNavigate?: () => void;
}) {
  const search = useSearchParams();
  const hasChildren = Array.isArray(item.children) && item.children.length > 0;
  const childActive = hasChildren
    ? item.children!.some((child) => isChildActive(pathname, search, child.href))
    : false;
  const [expandedOverride, setExpandedOverride] = useState<boolean | null>(null);
  const expandedByRoute = active || childActive;
  const expanded = hasChildren && !collapsed && (expandedOverride ?? expandedByRoute);

  useEffect(() => {
    if (!expandedByRoute) {
      setExpandedOverride(null);
    }
  }, [expandedByRoute]);

  return (
    <div className="space-y-1">
      {hasChildren && !collapsed ? (
        <button
          type="button"
          onClick={() => setExpandedOverride((prev) => !(prev ?? expandedByRoute))}
          className={cn(
            'group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition',
            active || childActive
              ? 'bg-[var(--side-item-active-bg)] text-[var(--side-item-active-text)]'
              : 'text-[var(--side-item-muted)] hover:bg-[var(--side-item-hover)] hover:text-[var(--side-item)]',
            collapsed && 'justify-center px-2',
          )}
          title={collapsed ? item.label : undefined}
        >
          <Icon name={item.icon} />
          <span className={cn('truncate', collapsed && 'hidden')}>{item.label}</span>
          {!collapsed ? (
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className={cn('ml-auto h-4 w-4 transition-transform', expanded && 'rotate-180')}
            >
              <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2" />
            </svg>
          ) : null}
        </button>
      ) : (
        <Link
          href={hasChildren ? item.children![0].href : item.href}
          onClick={onNavigate}
          className={cn(
            'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition',
            active || childActive
              ? 'bg-[var(--side-item-active-bg)] text-[var(--side-item-active-text)]'
              : 'text-[var(--side-item-muted)] hover:bg-[var(--side-item-hover)] hover:text-[var(--side-item)]',
            collapsed && 'justify-center px-2',
          )}
          title={collapsed ? item.label : undefined}
        >
          <Icon name={item.icon} />
          <span className={cn('truncate', collapsed && 'hidden')}>{item.label}</span>
        </Link>
      )}

      {expanded ? (
        <div className="ml-8 space-y-1">
          {item.children!.map((child) => {
            const subActive = isChildActive(pathname, search, child.href);
            return (
              <Link
                key={child.href}
                href={child.href}
                onClick={onNavigate}
                className={cn(
                  'block rounded-lg px-3 py-1.5 text-xs transition',
                  subActive
                    ? 'bg-[var(--side-item-active-bg)] text-[var(--side-item-active-text)]'
                    : 'text-[var(--side-item-muted)] hover:bg-[var(--side-item-hover)] hover:text-[var(--side-item)]',
                )}
              >
                {child.label}
              </Link>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

/** Tab mặc định của trang khi URL chưa có ?tab= (khớp logic trang) */
const DEFAULT_TABS: Record<string, string> = { '/dashboard/settings': 'profile' };

/** Mục con có ?tab=… — chỉ sáng khi đúng trang và đúng tab */
function isChildActive(pathname: string, search: URLSearchParams | null, href: string) {
  const [path, query] = href.split('?');
  if (!query) return isItemActive(pathname, path);
  if (pathname !== path) return false;
  const wanted = new URLSearchParams(query);
  for (const [k, v] of wanted.entries()) {
    const current = search?.get(k) ?? (k === 'tab' ? DEFAULT_TABS[path] ?? null : null);
    if (current !== v) return false;
  }
  return true;
}

function isItemActive(pathname: string, href: string) {
  if (href === '/dashboard') {
    return pathname === '/dashboard';
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SidebarClient({
  canManageOrganization,
  isOrganizationAccount,
  isOrganizationMember,
  isOrganizationLeader,
  showReportsNav = false,
  verifiedRoleLabel = null,
  logoutAction,
}: SidebarClientProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem('landifi-theme');
    const nextTheme = saved === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', nextTheme);
  }, []);

  const items = useMemo(() => {
    const shouldHideBillingAndUpgrade =
      (isOrganizationAccount || isOrganizationMember) && !isOrganizationLeader;
    // Gói cước theo vai trò người đăng áp cho mọi tài khoản → luôn hiện Thanh toán
    let rootItems = shouldHideBillingAndUpgrade
      ? BASE_ITEMS.filter((item) => item.href !== '/dashboard/account-upgrade')
      : [...BASE_ITEMS];
    if (!showReportsNav) {
      rootItems = rootItems.filter((item) => item.href !== '/dashboard/bao-cao');
    }
    if (verifiedRoleLabel) {
      // Đã xác thực: bỏ mục "Xác thực", thêm "Vai trò" vào Cài đặt (trước "Mật khẩu")
      rootItems = rootItems
        .filter((item) => item.href !== ROLE_VERIFY_HREF)
        .map((item) => {
          if (item.href !== '/dashboard/settings' || !item.children) return item;
          const children = [...item.children];
          const pwIndex = children.findIndex((c) => c.href.endsWith('tab=password'));
          children.splice(pwIndex >= 0 ? pwIndex : children.length, 0, { href: ROLE_SETTINGS_HREF, label: 'Vai trò' });
          return { ...item, children };
        });
    }
    const settingsIndex = rootItems.findIndex((item) => item.href === '/dashboard/settings');
    const insertIndex = settingsIndex >= 0 ? settingsIndex : rootItems.length;
    if (!canManageOrganization) return rootItems;
    return [
      ...rootItems.slice(0, insertIndex),
      { href: '/dashboard/organization-management', label: 'Quản lý tổ chức', icon: 'org' as const },
      ...rootItems.slice(insertIndex),
    ];
  }, [
    canManageOrganization,
    isOrganizationAccount,
    isOrganizationLeader,
    isOrganizationMember,
    showReportsNav,
    verifiedRoleLabel,
  ]);

  return (
    <>
      <button
        type="button"
        onClick={() => setMobileOpen(true)}
        className="fixed left-3 top-3 z-40 rounded-lg border border-[var(--side-border)] bg-[var(--side-bg)] p-2 text-[var(--side-item)] shadow lg:hidden"
        aria-label="Mở menu"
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
          'fixed left-0 top-0 z-40 flex h-screen flex-col border-r border-white/10 bg-[#0b1424]/95 p-3 text-white backdrop-blur transition-all duration-300',
          'border-[var(--side-border)] bg-[var(--side-bg)] text-[var(--side-item)]',
          collapsed ? 'w-[84px]' : 'w-[284px]',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
          'lg:sticky lg:translate-x-0',
        )}
      >
        <div className="mb-3 flex items-start justify-between rounded-xl border border-[var(--side-border)] bg-[var(--side-item-hover)] p-3">
          {collapsed ? (
            <AppLogo variant="compact" size="md" tone="auto" href="/dashboard" className="justify-start" />
          ) : (
            <AppLogo variant="full" size="md" tone="auto" href="/dashboard" className="min-w-0 flex-1 justify-start" />
          )}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              className="hidden rounded-md p-1.5 text-[var(--side-item)] hover:bg-[var(--side-item-hover)] lg:inline-flex"
              aria-label={collapsed ? 'Mở rộng menu' : 'Thu gọn menu'}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none">
                <path d={collapsed ? 'M9 6l6 6-6 6' : 'M15 6l-6 6 6 6'} stroke="currentColor" strokeWidth="2" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="rounded-md p-1.5 text-[var(--side-item)] hover:bg-[var(--side-item-hover)] lg:hidden"
              aria-label="Đóng menu"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none">
                <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" />
              </svg>
            </button>
          </div>
        </div>

        {!collapsed ? (
          <p className="mb-4 px-2 text-xs font-medium text-[var(--dash-muted)]">Workspace khách hàng LANDIFI</p>
        ) : null}

        <nav className="flex-1 space-y-1 overflow-y-auto">
          {items.map((item) => (
            <MenuItem
              key={item.href}
              item={item}
              active={isItemActive(pathname, item.href)}
              collapsed={collapsed}
              pathname={pathname}
              onNavigate={() => setMobileOpen(false)}
            />
          ))}
        </nav>

        <form action={logoutAction} className="mt-3">
          <button
            type="submit"
            className={cn(
              'flex w-full items-center gap-3 rounded-xl border border-[var(--side-border)] bg-[var(--side-item-hover)] px-3 py-2.5 text-sm text-[var(--side-item)] hover:brightness-95',
              collapsed && 'justify-center px-2',
            )}
            title={collapsed ? 'Đăng xuất' : undefined}
          >
            <Icon name="logout" />
            <span className={cn(collapsed && 'hidden')}>Đăng xuất</span>
          </button>
        </form>
      </aside>
    </>
  );
}
