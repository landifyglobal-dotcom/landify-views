'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { logoutAction } from '@/app/actions/auth.actions';

export type MapAccount = {
  name: string;
  email: string;
  avatarUrl: string | null;
  isAdmin: boolean;
};

type MapAccountMenuProps = {
  isLoggedIn: boolean;
  /** null khi chưa đăng nhập hoặc không tải được hồ sơ */
  account?: MapAccount | null;
  /** rail: icon trên thanh menu máy tính · drawer: hàng trong ngăn kéo điện thoại */
  variant: 'rail' | 'drawer';
};

const LOGIN_HREF = `/login?next=${encodeURIComponent('/maps')}`;

const USER_LINKS = [
  { href: '/dashboard', label: 'Bảng điều khiển' },
  { href: '/dashboard/tin-dang', label: 'Tin đăng của tôi' },
  { href: '/dashboard/settings', label: 'Cài đặt tài khoản' },
];

const ADMIN_LINKS = [{ href: '/admin', label: 'Trang quản trị' }];

function Avatar({ account, className }: { account?: MapAccount | null; className: string }) {
  const [broken, setBroken] = useState(false);

  if (account?.avatarUrl && !broken) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={account.avatarUrl}
        alt=""
        className={`${className} rounded-full object-cover`}
        onError={() => setBroken(true)}
      />
    );
  }

  return (
    <span className={`${className} inline-flex items-center justify-center rounded-full`}>
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden>
        <circle cx="12" cy="8.5" r="3.6" stroke="currentColor" strokeWidth="1.8" />
        <path
          d="M4.8 19.5c1.2-3.3 4-5 7.2-5s6 1.7 7.2 5"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

/** Nút tài khoản trên menu bản đồ: chưa đăng nhập → /login, đã đăng nhập → menu nhanh. */
export function MapAccountMenu({ isLoggedIn, account, variant }: MapAccountMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const isRail = variant === 'rail';
  const name = account?.name || 'Tài khoản';
  const links = account?.isAdmin ? ADMIN_LINKS : USER_LINKS;

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    // capture: bản đồ chặn nổi bọt một số sự kiện con trỏ
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!isLoggedIn) {
    return isRail ? (
      <Link
        href={LOGIN_HREF}
        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
        title="Đăng nhập"
        aria-label="Đăng nhập"
      >
        <Avatar className="h-8 w-8" />
      </Link>
    ) : (
      <Link
        href={LOGIN_HREF}
        className="flex w-full items-center gap-3 rounded-2xl border border-slate-200 px-3 py-2.5"
      >
        <Avatar className="h-10 w-10 shrink-0 bg-slate-100 text-slate-600" />
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-bold text-slate-900">Đăng nhập</span>
          <span className="block truncate text-xs text-slate-500">Quản lý tin đăng và tài khoản</span>
        </span>
      </Link>
    );
  }

  return (
    <div ref={rootRef} className={isRail ? 'relative shrink-0' : 'relative w-full'}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={
          isRail
            ? `inline-flex h-10 w-10 items-center justify-center rounded-xl ${
                open ? 'bg-[#CCFBF1] text-[#115E59]' : 'text-slate-500 hover:bg-slate-100'
              }`
            : 'flex w-full items-center gap-3 rounded-2xl border border-slate-200 px-3 py-2.5 text-left'
        }
        title={isRail ? name : undefined}
        aria-label={`Tài khoản: ${name}`}
        aria-expanded={open}
      >
        <Avatar
          key={account?.avatarUrl || 'none'}
          account={account}
          className={isRail ? 'h-8 w-8' : 'h-10 w-10 shrink-0 bg-[#CCFBF1] text-[#0F766E]'}
        />
        {!isRail ? (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-bold text-slate-900">{name}</span>
              <span className="block truncate text-xs text-slate-500">
                {account?.email || 'Đã đăng nhập'}
              </span>
            </span>
            <svg
              viewBox="0 0 20 20"
              className={`h-4 w-4 shrink-0 text-slate-400 transition ${open ? 'rotate-180' : ''}`}
              fill="none"
              aria-hidden
            >
              <path d="m5 12.5 5-5 5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </>
        ) : null}
      </button>

      {open ? (
        <div
          className={`absolute z-50 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-[0_12px_32px_rgba(15,23,42,0.22)] ${
            isRail ? 'bottom-0 left-full ml-3 w-56' : 'right-0 bottom-full left-0 mb-2'
          }`}
        >
          {isRail ? (
            <div className="border-b border-slate-100 px-3 pt-1.5 pb-2.5">
              <p className="truncate text-sm font-bold text-slate-900">{name}</p>
              {account?.email ? (
                <p className="truncate text-xs text-slate-500">{account.email}</p>
              ) : null}
            </div>
          ) : null}
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setOpen(false)}
              className="block rounded-xl px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {link.label}
            </Link>
          ))}
          <form action={logoutAction} className="mt-1 border-t border-slate-100 pt-1">
            <button
              type="submit"
              className="block w-full rounded-xl px-3 py-2 text-left text-sm font-semibold text-rose-600 hover:bg-rose-50"
            >
              Đăng xuất
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}
