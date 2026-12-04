'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, type ReactNode } from 'react';
import { PostListingButton } from '@/components/marketing/PostListingButton';
import { BRAND_LOGO, BRAND_LOGO_SIZE, BRAND_NAME } from '@/lib/brand';
import { MapAccountDrawerEntry, type MapAccount } from '@/components/maps/MapAccountMenu';
import { FilterIcon } from '@/components/icons/FilterIcons';
import { SearchAlertIcon } from '@/components/icons/SearchAlertIcon';
import { FavoriteHeartIcon } from '@/components/maps/MapFavoritesPanel';

export type MapDrawerSection = 'list' | 'filters' | 'utilities' | 'account' | 'notifications' | 'search-alerts' | 'favorites' | null;

type MapMobileDrawerProps = {
  open: boolean;
  onClose: () => void;
  /** Mục đang mở trong bảng kéo (để tô sáng) */
  active: MapDrawerSection;
  listingCount: number;
  favoriteCount: number;
  utilityCount: number;
  onOpenList: () => void;
  onOpenFilters: () => void;
  /** Không truyền → ẩn mục Tiện ích (chưa có dữ liệu) */
  onOpenUtilities?: () => void;
  toolsOn: boolean;
  onToggleTools: () => void;
  isLoggedIn: boolean;
  /** Đang xem bản đồ tin của 1 người đăng */
  posterScope?: { name: string; listHref: string } | null;
  /** Tài khoản đang đăng nhập (null = khách) */
  account?: MapAccount | null;
  /** Mở panel Tài khoản trong bảng kéo */
  onOpenAccount: () => void;
  /** Mở panel Thông báo trong bảng kéo */
  onOpenNotifications: () => void;
  /** Mở panel Tìm trọ (đăng ký nhận phòng phù hợp) */
  onOpenSearchAlerts: () => void;
  /** Mở panel Tin yêu thích */
  onOpenFavorites: () => void;
  /** Mở lại hướng dẫn sử dụng bản đồ */
  onOpenGuide?: () => void;
  /** SOS: gọi nhanh 113/114/115, Công an / Cứu hộ gần nhất */
  onOpenSos?: () => void;
};

const ICON = {
  list: (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden>
      <path d="M9 7h11M9 12h11M9 17h11" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
      <path d="M4.5 7h.01M4.5 12h.01M4.5 17h.01" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  ),
  filters: <FilterIcon name="filter" className="h-5 w-5" />,
  utilities: (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden>
      <path
        d="M12 21s6-5.2 6-10a6 6 0 1 0-12 0c0 4.8 6 10 6 10Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="11" r="2.2" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  ),
  radar: <SearchAlertIcon />,
  bell: (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 1.5h-15L6 16.5Z" />
      <path d="M10 20.5a2 2 0 0 0 4 0" />
    </svg>
  ),
  guide: (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.6 9.3a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.1-2.4 3.6M12 17h.01" />
    </svg>
  ),
  tools: (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden>
      <path d="m12 4 8 4-8 4-8-4 8-4Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="m4 12 8 4 8-4M4 16l8 4 8-4" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  ),
};

function DrawerItem({
  icon,
  tone,
  title,
  hint,
  active = false,
  onClick,
  trailing,
}: {
  icon: ReactNode;
  tone: 'teal' | 'amber' | 'sky' | 'slate' | 'rose';
  title: string;
  hint: string;
  active?: boolean;
  onClick: () => void;
  trailing?: ReactNode;
}) {
  const toneCls = {
    teal: 'bg-[#CCFBF1] text-[#0F766E]',
    amber: 'bg-amber-50 text-amber-600',
    sky: 'bg-sky-50 text-sky-600',
    slate: 'bg-slate-100 text-slate-600',
    rose: 'bg-rose-50 text-rose-500',
  }[tone];
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'true' : undefined}
      className={`group relative flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition ${
        active ? 'bg-[#F0FDFA] ring-1 ring-[#0F766E]/15' : 'hover:bg-slate-50 active:bg-slate-100'
      }`}
    >
      {active ? (
        <span className="absolute top-1/2 left-0 h-7 w-1 -translate-y-1/2 rounded-r-full bg-[#0F766E]" aria-hidden />
      ) : null}
      <span className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${toneCls}`}>
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block text-[15px] font-bold ${active ? 'text-[#0F766E]' : 'text-slate-900'}`}>
          {title}
        </span>
        <span className="block truncate text-xs text-slate-500">{hint}</span>
      </span>
      {trailing ?? (
        <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:text-slate-500" fill="none" aria-hidden>
          <path d="M7.5 4.5 13 10l-5.5 5.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </button>
  );
}

/**
 * Menu bản đồ trên điện thoại — ngăn kéo trượt từ trái:
 * đầu menu nhận diện thương hiệu (logo Landify Nest trên nền teal), các mục khám phá,
 * công tắc công cụ bản đồ và nút Đăng tin nổi bật.
 */
export function MapMobileDrawer({
  open,
  onClose,
  active,
  listingCount,
  favoriteCount,
  utilityCount,
  onOpenList,
  onOpenFilters,
  onOpenUtilities,
  toolsOn,
  onToggleTools,
  isLoggedIn,
  posterScope,
  account = null,
  onOpenAccount,
  onOpenNotifications,
  onOpenSearchAlerts,
  onOpenFavorites,
  onOpenGuide,
  onOpenSos,
}: MapMobileDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const run = (fn: () => void) => () => {
    fn();
    onClose();
  };

  return (
    <aside
      role="dialog"
      aria-modal="true"
      aria-label={`Menu ${BRAND_NAME}`}
      aria-hidden={!open}
      className={`pointer-events-auto fixed inset-y-0 left-0 z-50 flex w-[min(20rem,86vw)] flex-col overflow-hidden rounded-r-[28px] bg-white shadow-[12px_0_48px_rgba(15,23,42,0.35)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        open ? 'translate-x-0' : 'pointer-events-none -translate-x-full'
      }`}
    >
      {/* Đầu menu — nhận diện thương hiệu */}
      <div className="relative shrink-0 overflow-hidden bg-gradient-to-br from-[#0F766E] via-[#0d6b63] to-[#115E59] px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-5 text-white">
        <span
          className="pointer-events-none absolute -top-16 -left-10 h-44 w-44 rounded-full bg-[#FBBF24]/20 blur-2xl"
          aria-hidden
        />
        <Image
          src={BRAND_LOGO.iconWhite}
          alt=""
          width={BRAND_LOGO_SIZE.icon.width}
          height={BRAND_LOGO_SIZE.icon.height}
          className="pointer-events-none absolute -right-8 -bottom-10 h-44 w-auto opacity-[0.09]"
          aria-hidden
        />

        <div className="relative flex items-start justify-between gap-3">
          <Link href="/" onClick={onClose} aria-label={`Trang chủ ${BRAND_NAME}`} className="min-w-0">
            <Image
              src={BRAND_LOGO.horizontalOnDark}
              alt={BRAND_NAME}
              width={BRAND_LOGO_SIZE.horizontal.width}
              height={BRAND_LOGO_SIZE.horizontal.height}
              className="h-12 w-auto max-w-full"
              priority
            />
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur transition hover:bg-white/25"
            aria-label="Đóng menu"
          >
            <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
              <path d="M5 5l10 10M15 5 5 15" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <p className="relative mt-3 text-[13px] leading-snug text-teal-50/90">
          Bản đồ phòng trọ Cần Thơ — tin có vị trí thật, lọc theo bán kính &amp; tiện nghi.
        </p>

        <div className="relative mt-4 flex flex-wrap gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold backdrop-blur">
            <span className="h-2 w-2 rounded-full bg-[#FBBF24]" aria-hidden />
            <b className="tabular-nums">{listingCount}</b> tin trên bản đồ
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold backdrop-blur">
            <svg viewBox="0 0 20 20" className="h-3.5 w-3.5 text-rose-300" fill="currentColor" aria-hidden>
              <path d="M10 17s-6.5-4.1-6.5-8.6A3.6 3.6 0 0 1 10 6.3a3.6 3.6 0 0 1 6.5 2.1C16.5 12.9 10 17 10 17Z" />
            </svg>
            <b className="tabular-nums">{favoriteCount}</b> yêu thích
          </span>
        </div>
      </div>

      {posterScope ? (
        <Link
          href={posterScope.listHref}
          onClick={onClose}
          className="mx-3 mt-3 flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
        >
          <span className="min-w-0 flex-1 truncate">
            Đang xem tin của <b>{posterScope.name}</b>
          </span>
          <span className="shrink-0 font-semibold">Danh sách →</span>
        </Link>
      ) : null}

      {/* Các mục */}
      <nav className="min-h-0 flex-1 overflow-y-auto px-3 pt-4 pb-2" aria-label="Điều hướng bản đồ">
        {onOpenSos ? (
          <div className="mb-3 rounded-2xl bg-rose-50/70 ring-1 ring-rose-100">
            <DrawerItem
              icon={<span className="text-[12px] font-black tracking-tight">SOS</span>}
              tone="rose"
              title="SOS · Hỗ trợ khẩn cấp"
              hint="Gọi 113 / 114 / 115, Công an, cứu hộ gần bạn"
              onClick={run(onOpenSos)}
            />
          </div>
        ) : null}
        <p className="px-3 pb-1.5 text-[11px] font-bold tracking-[0.14em] text-slate-400 uppercase">Tài khoản</p>
        <MapAccountDrawerEntry account={account} onOpen={run(onOpenAccount)} />
        {account ? (
          <div className="mt-1">
            <DrawerItem
              icon={ICON.bell}
              tone="amber"
              title="Thông báo"
              hint={
                account.unreadNotifications > 0
                  ? `${account.unreadNotifications} thông báo chưa đọc`
                  : 'Duyệt tin, lịch hẹn, giao dịch'
              }
              active={active === 'notifications'}
              onClick={run(onOpenNotifications)}
              trailing={
                account.unreadNotifications > 0 ? (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white">
                    {account.unreadNotifications > 99 ? '99+' : account.unreadNotifications}
                  </span>
                ) : undefined
              }
            />
          </div>
        ) : null}

        <p className="mt-5 px-3 pb-1.5 text-[11px] font-bold tracking-[0.14em] text-slate-400 uppercase">Khám phá</p>
        <div className="space-y-1">
          <DrawerItem
            icon={ICON.list}
            tone="teal"
            title="Danh sách tin"
            hint={`${listingCount} tin · sắp xếp, lưu yêu thích`}
            active={active === 'list'}
            onClick={run(onOpenList)}
          />
          <DrawerItem
            icon={ICON.filters}
            tone="amber"
            title="Bộ lọc"
            hint="Giá, diện tích, loại phòng, tiện nghi"
            active={active === 'filters'}
            onClick={run(onOpenFilters)}
          />
          <DrawerItem
            icon={ICON.radar}
            tone="teal"
            title="Tìm trọ"
            hint="Đăng ký nhận phòng phù hợp qua email"
            active={active === 'search-alerts'}
            onClick={run(onOpenSearchAlerts)}
          />
          <DrawerItem
            icon={<FavoriteHeartIcon />}
            tone="rose"
            title="Yêu thích"
            hint={favoriteCount > 0 ? `${favoriteCount} tin đã lưu — xem lại nhanh` : 'Chưa lưu tin nào'}
            active={active === 'favorites'}
            onClick={run(onOpenFavorites)}
          />
          {onOpenUtilities ? (
            <DrawerItem
              icon={ICON.utilities}
              tone="sky"
              title="Tiện ích xung quanh"
              hint={`Trường, chợ, bệnh viện… (${utilityCount})`}
              active={active === 'utilities'}
              onClick={run(onOpenUtilities)}
            />
          ) : null}
        </div>

        <p className="mt-5 px-3 pb-1.5 text-[11px] font-bold tracking-[0.14em] text-slate-400 uppercase">Bản đồ</p>
        <DrawerItem
          icon={ICON.tools}
          tone="slate"
          title="Công cụ & lớp"
          hint="Ghim bán kính, vẽ vùng, đo, lớp dữ liệu"
          active={toolsOn}
          onClick={run(onToggleTools)}
          trailing={
            <span
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${
                toolsOn ? 'bg-[#0F766E]' : 'bg-slate-200'
              }`}
              aria-hidden
            >
              <span
                className={`absolute h-5 w-5 rounded-full bg-white shadow transition-all ${
                  toolsOn ? 'left-[22px]' : 'left-0.5'
                }`}
              />
            </span>
          }
        />
        {onOpenGuide ? (
          <DrawerItem
            icon={ICON.guide}
            tone="slate"
            title="Hướng dẫn sử dụng"
            hint="Xem lại các tính năng của bản đồ"
            onClick={run(onOpenGuide)}
          />
        ) : null}
      </nav>

      {/* Đăng tin — điểm nhấn sản phẩm */}
      <div className="shrink-0 space-y-3 border-t border-slate-100 px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <PostListingButton
          isLoggedIn={isLoggedIn}
          className="group flex w-full items-center gap-3 rounded-2xl bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] px-4 py-3 text-left text-slate-900 shadow-[0_10px_24px_rgba(245,158,11,0.35)] transition active:scale-[0.98]"
          title="Đăng tin cho thuê"
        >
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/35">
            <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden>
              <path d="M10 4v12M4 10h12" strokeLinecap="round" />
            </svg>
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-extrabold">Đăng tin cho thuê</span>
            <span className="block text-xs font-medium text-slate-800/75">Ghim đúng vị trí, tiếp cận người tìm trọ</span>
          </span>
        </PostListingButton>

        <div className="flex items-center justify-center gap-4 text-xs font-semibold text-slate-500">
          <Link href="/" onClick={onClose} className="hover:text-[#0F766E]">
            Trang chủ
          </Link>
          <span className="text-slate-300" aria-hidden>
            ·
          </span>
          <Link href="/tin-dang-tro" onClick={onClose} className="hover:text-[#0F766E]">
            Tin đăng
          </Link>
          <span className="text-slate-300" aria-hidden>
            ·
          </span>
          <Link href="/ho-tro" onClick={onClose} className="hover:text-[#0F766E]">
            Hỗ trợ
          </Link>
        </div>
      </div>
    </aside>
  );
}
