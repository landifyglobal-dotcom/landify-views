'use client';

import { consumeLoginPromotionAction, type LoginPromotion } from '@/app/actions/promotions.actions';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';

/** Phải khớp LOGIN_PROMO_COOKIE (lib/cookies.ts) */
const LOGIN_PROMO_COOKIE = 'login_promo';

/** Trang trung gian của luồng đăng nhập — chờ tới trang đích rồi mới hiện popup */
const SKIP_PATH_PREFIXES = ['/login', '/register', '/auth', '/verify-email', '/forgot-password', '/reset-password'];

function hasLoginPromoFlag() {
  return document.cookie.split(';').some((c) => c.trim() === `${LOGIN_PROMO_COOKIE}=1`);
}

function formatDateTime(value: string | null) {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
}

/**
 * Popup khuyến mãi hiện 1 lần sau mỗi lần đăng nhập — chỉ với Chủ nhà / Môi giới (API lọc vai trò).
 * Ảnh laptop cho màn hình ≥ 768px, ảnh điện thoại cho màn hình nhỏ; thiếu một ảnh thì dùng ảnh còn lại.
 */
export function LoginPromoPopup() {
  const pathname = usePathname() || '/';
  const [promo, setPromo] = useState<LoginPromotion | null>(null);
  const checked = useRef(false);

  useEffect(() => {
    if (checked.current) return;
    if (SKIP_PATH_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return;
    if (!hasLoginPromoFlag()) return;
    checked.current = true;
    consumeLoginPromotionAction()
      .then((p) => {
        if (p) setPromo(p);
      })
      .catch(() => {
        // Không có popup cũng không ảnh hưởng trang — bỏ qua lỗi mạng / phiên
      });
  }, [pathname]);

  const close = useCallback(() => setPromo(null), []);

  useEffect(() => {
    if (!promo) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [promo, close]);

  if (!promo) return null;
  const desktop = promo.desktopImageUrl || promo.mobileImageUrl;
  const mobile = promo.mobileImageUrl || promo.desktopImageUrl;
  const until = formatDateTime(promo.endsAt);

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-6">
      <button type="button" aria-label="Đóng" className="absolute inset-0 bg-slate-900/60" onClick={close} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="login-promo-title"
        className="relative z-10 flex max-h-[calc(100dvh-1.5rem)] w-full max-w-md flex-col overflow-hidden rounded-2xl bg-white shadow-[0_24px_64px_rgba(15,23,42,0.35)] md:max-w-4xl"
      >
        <button
          type="button"
          onClick={close}
          aria-label="Đóng"
          className="absolute right-3 top-3 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-lg text-slate-700 shadow hover:bg-white"
        >
          ✕
        </button>

        {/* Ảnh giữ đúng tỉ lệ gốc, không cắt; giới hạn chiều cao để luôn thấy nút bên dưới */}
        <Link href="/dashboard/billing" onClick={close} className="block min-h-0 flex-1 overflow-hidden bg-slate-100">
          <picture>
            {desktop ? <source media="(min-width: 768px)" srcSet={desktop} /> : null}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={mobile ?? undefined}
              alt={`${promo.name} — tặng thêm ${promo.bonusPercent}% LAND`}
              className="mx-auto block h-auto max-h-[calc(100dvh-10rem)] w-full object-contain"
            />
          </picture>
        </Link>

        <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 px-4 py-3">
          <div className="min-w-0 flex-1">
            <p id="login-promo-title" className="truncate text-sm font-bold text-slate-900" title={promo.name}>
              🎁 {promo.name}
            </p>
            <p className="text-xs text-slate-600">
              Tặng thêm <strong className="text-rose-600">{promo.bonusPercent}% LAND</strong> khi nạp
              {until ? <> · đến {until}</> : null}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={close}
              className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
            >
              Để sau
            </button>
            <Link
              href="/dashboard/billing"
              onClick={close}
              className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
            >
              Nạp LAND ngay
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
