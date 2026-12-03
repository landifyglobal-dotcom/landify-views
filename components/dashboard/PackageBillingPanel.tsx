'use client';

import {
  cancelMyTopupOrderAction,
  createTopupOrderAction,
  purchasePackageAction,
} from '@/app/actions/package-billing.actions';
import { TopupPaymentModal } from '@/components/dashboard/TopupPaymentModal';
import { NotificationBanner, ToastNotification } from '@/components/ui/NotificationToast';
import {
  describeEntitlement,
  formatDate,
  formatDuration,
  formatLand,
  formatVnd,
  LAND_TX_LABELS,
  PACKAGE_GROUP_HINTS,
  PACKAGE_GROUP_LABELS,
  posterRoleLabel,
  TOPUP_TIER_LABELS,
  TOPUP_TIERS,
  topupOrderStatusLabel,
  canRequestTopupReview,
  REVIEW_STATUS_LABELS,
  type LandTransaction,
  type MyBilling,
  type Pagination,
  type ServicePackage,
  type TopupOrder,
  type TopupPackage,
  type TopupTier,
} from '@/lib/billing';
import { cn } from '@/lib/cn';
import type { PaymentMethod } from '@/lib/payment-methods';
import Link from 'next/link';
import { useDataRefresh } from '@/lib/use-data-refresh';
import { useEffect, useRef, useState, useTransition, type ReactNode } from 'react';

/** Chỉ hiển thị đơn nạp tạo trong N ngày gần nhất */
const RECENT_ORDER_DAYS = 7;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Số ngày còn lại tới `endsAt` (làm tròn lên); null nếu không có / đã qua */
function daysLeft(endsAt: string | null) {
  const t = endsAt ? Date.parse(endsAt) : NaN;
  if (!Number.isFinite(t)) return null;
  const d = Math.ceil((t - Date.now()) / DAY_MS);
  return d > 0 ? d : null;
}

type PromoEvent = {
  id: number;
  name: string;
  bonusPercent: number;
  endsAt: string | null;
  /** Các loại gói đang hưởng KM (suy ra từ gói nạp) */
  tiers: TopupTier[];
  packageCount: number;
  desktopImageUrl: string | null;
  mobileImageUrl: string | null;
};

/**
 * Sự kiện khuyến mãi đang chạy — gom từ `reward.campaign` của các gói nạp
 * (API chưa có endpoint công khai liệt kê chiến dịch).
 */
function collectPromoEvents(packages: TopupPackage[]): PromoEvent[] {
  const map = new Map<number, PromoEvent>();
  for (const p of packages) {
    const c = p.reward.campaign;
    if (!c) continue;
    const ev = map.get(c.id) ?? {
      id: c.id,
      name: c.name,
      bonusPercent: c.bonusPercent,
      endsAt: c.endsAt,
      tiers: [],
      packageCount: 0,
      desktopImageUrl: c.desktopImageUrl,
      mobileImageUrl: c.mobileImageUrl,
    };
    if (!ev.tiers.includes(p.tier)) ev.tiers.push(p.tier);
    ev.packageCount += 1;
    map.set(c.id, ev);
  }
  return [...map.values()].sort(
    (a, b) => (a.endsAt ? Date.parse(a.endsAt) : Infinity) - (b.endsAt ? Date.parse(b.endsAt) : Infinity),
  );
}

/** Tự chuyển banner sau mỗi 6 giây (dừng khi rê chuột / chạm) */
const BANNER_ROTATE_MS = 6000;

/**
 * Banner khuyến mãi: ảnh laptop cho màn hình ≥ 768px, ảnh điện thoại cho màn hình nhỏ.
 * Hiển thị đúng tỉ lệ ảnh gốc (không cắt). Thiếu một ảnh thì dùng ảnh còn lại cho cả hai.
 * Nhiều chương trình có ảnh → trình chiếu, có nút chuyển & chấm chỉ vị trí.
 */
function PromoBanners({ events }: { events: PromoEvent[] }) {
  const banners = events.filter((e) => e.desktopImageUrl || e.mobileImageUrl);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = banners.length;
  const current = count > 0 ? index % count : 0;

  useEffect(() => {
    if (count < 2 || paused) return;
    const t = window.setInterval(() => setIndex((i) => (i + 1) % count), BANNER_ROTATE_MS);
    return () => window.clearInterval(t);
  }, [count, paused]);

  if (count === 0) return null;
  const go = (i: number) => setIndex(((i % count) + count) % count);

  return (
    <div
      className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
      role="region"
      aria-roledescription="carousel"
      aria-label="Banner khuyến mãi"
    >
      {banners.map((ev, i) => {
        const desktop = ev.desktopImageUrl || ev.mobileImageUrl;
        const mobile = ev.mobileImageUrl || ev.desktopImageUrl;
        return (
          <div
            key={ev.id}
            className={cn(i === current ? 'block' : 'hidden')}
            aria-hidden={i !== current}
            aria-roledescription="slide"
            aria-label={`${i + 1} / ${count}: ${ev.name}`}
          >
            <picture>
              {desktop ? <source media="(min-width: 768px)" srcSet={desktop} /> : null}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={mobile ?? undefined}
                alt={`${ev.name} — tặng thêm ${ev.bonusPercent}% LAND`}
                loading={i === 0 ? 'eager' : 'lazy'}
                className="block h-auto w-full"
              />
            </picture>
          </div>
        );
      })}

      {count > 1 ? (
        <>
          <button
            type="button"
            onClick={() => go(current - 1)}
            aria-label="Banner trước"
            className="absolute left-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/80 text-slate-700 shadow hover:bg-white"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={() => go(current + 1)}
            aria-label="Banner sau"
            className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/80 text-slate-700 shadow hover:bg-white"
          >
            ›
          </button>
          <div className="absolute inset-x-0 bottom-2 flex justify-center gap-1.5">
            {banners.map((ev, i) => (
              <button
                key={ev.id}
                type="button"
                onClick={() => go(i)}
                aria-label={`Xem banner ${i + 1}: ${ev.name}`}
                aria-current={i === current}
                className={cn(
                  'h-2 rounded-full shadow transition-all',
                  i === current ? 'w-5 bg-white' : 'w-2 bg-white/60 hover:bg-white/90',
                )}
              />
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}

function PromoEvents({ events, allTiers }: { events: PromoEvent[]; allTiers: TopupTier[] }) {
  if (events.length === 0) return null;
  return (
    <div className="space-y-3">
      <PromoBanners events={events} />
      <div className="rounded-xl border border-rose-200 bg-gradient-to-r from-rose-50 to-amber-50 p-4">
        <p className="flex items-center gap-2 text-sm font-bold text-rose-800">
          <span aria-hidden="true">🎁</span> Sự kiện khuyến mãi đang diễn ra
          <span className="rounded-full bg-white/80 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
            {events.length}
          </span>
        </p>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((ev) => {
            const left = daysLeft(ev.endsAt);
            const scope =
              allTiers.every((t) => ev.tiers.includes(t)) && allTiers.length > 1
                ? 'Mọi gói nạp'
                : ev.tiers.map((t) => `Gói ${TOPUP_TIER_LABELS[t]}`).join(', ');
            return (
              <li key={ev.id} className="flex items-start gap-3 rounded-lg bg-white/90 p-3 shadow-sm">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-rose-600 text-sm font-bold text-white">
                  +{ev.bonusPercent}%
                </span>
                <div className="min-w-0 text-xs">
                  <p className="truncate text-sm font-semibold text-slate-900" title={ev.name}>
                    {ev.name}
                  </p>
                  <p className="text-slate-600">
                    Tặng thêm {ev.bonusPercent}% LAND · {scope} ({ev.packageCount} gói)
                  </p>
                  {ev.endsAt ? (
                    <p className="mt-0.5 text-rose-700">
                      Đến {formatDate(ev.endsAt, true)}
                      {left != null ? <span className="font-semibold"> · còn {left} ngày</span> : null}
                    </p>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

function RewardLine({ label, value, tone }: { label: ReactNode; value: string; tone?: 'bonus' | 'promo' }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <dt className="min-w-0 truncate text-slate-500">{label}</dt>
      <dd
        className={cn(
          'shrink-0 font-semibold tabular-nums',
          tone === 'promo' ? 'text-rose-600' : tone === 'bonus' ? 'text-emerald-700' : 'text-slate-800',
        )}
      >
        {value}
      </dd>
    </div>
  );
}

/** Modal hiện ngay khi bấm "Nạp" — chờ server tạo đơn, hoặc báo lỗi tạo đơn ngay trước mắt người dùng */
function CreatingOrderModal({
  pkg,
  error,
  onClose,
  onRetry,
  onShowOrders,
}: {
  pkg: TopupPackage;
  error: string | null;
  onClose: () => void;
  onRetry: () => void;
  onShowOrders?: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center p-3 sm:items-center sm:p-6">
      <button type="button" className="absolute inset-0 bg-slate-900/50" aria-label="Đóng" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-busy={!error}
        aria-label={error ? 'Không tạo được đơn nạp' : 'Đang tạo đơn nạp'}
        className="relative z-10 w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-[0_24px_64px_rgba(15,23,42,0.25)]"
      >
        {error ? (
          <>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-xl font-bold text-rose-600">
              !
            </div>
            <p className="mt-3 text-base font-bold text-slate-900">Không tạo được đơn nạp</p>
            <p className="mt-1 text-sm text-slate-600">{error}</p>
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={onRetry}
                className="w-full rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
              >
                Thử lại
              </button>
              {onShowOrders ? (
                <button
                  type="button"
                  onClick={onShowOrders}
                  className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Xem đơn nạp gần đây
                </button>
              ) : null}
              <button type="button" onClick={onClose} className="text-xs font-semibold text-slate-500 hover:underline">
                Đóng
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-teal-100 border-t-teal-700" />
            <p className="mt-4 text-base font-bold text-slate-900">Đang tạo đơn nạp…</p>
            <p className="mt-1 text-sm text-slate-600">
              {pkg.name} · <span className="font-semibold text-teal-800">{formatLand(pkg.reward.totalLand)}</span> ·{' '}
              {formatVnd(pkg.priceVnd)}
            </p>
            <p className="mt-3 text-xs text-slate-400">Mã QR thanh toán sẽ hiện ngay sau khi tạo xong.</p>
          </>
        )}
      </div>
    </div>
  );
}

function TopupSection({
  packages,
  orders,
  paymentMethods,
}: {
  packages: TopupPackage[];
  orders: TopupOrder[];
  paymentMethods: PaymentMethod[];
}) {
  const refreshData = useDataRefresh();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  /** "Đơn nạp gần đây" mặc định thu gọn */
  const [showOrders, setShowOrders] = useState(false);
  /** Đơn đang thanh toán trong modal QR */
  const [payingOrder, setPayingOrder] = useState<TopupOrder | null>(null);
  /** Modal mở ngay khi bấm "Nạp": đang tạo đơn / lỗi tạo đơn */
  const [creating, setCreating] = useState<{ pkg: TopupPackage; error: string | null } | null>(null);
  /** Lượt tạo đơn đang chờ — đóng modal giữa chừng thì bỏ qua kết quả trả về */
  const createReq = useRef(0);
  // Toàn bộ gói nạp, chia nhóm theo loại (Cơ bản → Nâng cao), trong nhóm xếp theo giá tăng dần
  const promoEvents = collectPromoEvents(packages);
  const groups = TOPUP_TIERS.map((t) => ({
    tier: t,
    items: packages.filter((p) => p.tier === t).sort((a, b) => a.priceVnd - b.priceVnd),
  })).filter((g) => g.items.length > 0);
  const recentCutoff = Date.now() - RECENT_ORDER_DAYS * 24 * 60 * 60 * 1000;
  const recentOrders = orders.filter((o) => {
    const t = o.createdAt ? Date.parse(o.createdAt) : NaN;
    return Number.isFinite(t) && t >= recentCutoff;
  });
  const recentPendingCount = recentOrders.filter((o) => o.status === 'PENDING' && !o.expired).length;

  // Mở modal ngay lúc bấm (trạng thái "đang tạo đơn"), có đơn thì chuyển sang QR; lỗi hiện ngay trong modal
  const createOrder = async (pkg: TopupPackage) => {
    if (creating && !creating.error) return;
    const req = ++createReq.current;
    setError(null);
    setCreating({ pkg, error: null });
    let next: { error: string | null; order: TopupOrder | null };
    try {
      next = await createTopupOrderAction(pkg.id);
    } catch {
      next = { error: 'Không kết nối được máy chủ, vui lòng thử lại.', order: null };
    }
    if (req !== createReq.current) return; // người dùng đã đóng modal
    if (next.error || !next.order) {
      setCreating({ pkg, error: next.error || 'Không tạo được đơn nạp.' });
      return;
    }
    setCreating(null);
    setPayingOrder(next.order);
  };

  const closeCreating = () => {
    createReq.current += 1;
    setCreating(null);
  };

  const showRecentOrders = () => {
    closeCreating();
    setShowOrders(true);
    window.setTimeout(
      () => document.getElementById('don-nap-gan-day')?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
      50,
    );
  };

  const cancelOrder = (o: TopupOrder) => {
    if (!confirm(`Huỷ đơn nạp ${o.code}? Nếu đã chuyển khoản, đừng huỷ — hệ thống sẽ tự xác nhận.`)) return;
    setError(null);
    startTransition(async () => {
      const result = await cancelMyTopupOrderAction(o.id);
      if (result.error) {
        setError(result.error);
        return;
      }
      setMessage(result.message);
      refreshData();
    });
  };

  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Nạp LAND</h2>
          <p className="text-sm text-slate-600">
            Chọn gói nạp → chuyển khoản đúng số tiền & mã đơn → hệ thống tự xác nhận qua SePay và cộng LAND ngay.
          </p>
        </div>
      </div>

      <NotificationBanner tone="error" message={error} />
      <NotificationBanner tone="success" message={message} />

      {packages.length === 0 ? (
        <NotificationBanner tone="info" message="Hiện chưa có gói nạp nào mở bán." />
      ) : (
        <div className="space-y-5">
          <PromoEvents events={promoEvents} allTiers={groups.map((g) => g.tier)} />
          {groups.map((g) => (
            <div key={g.tier} className="space-y-3">
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    'rounded-full px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide',
                    g.tier === 'NANG_CAO' ? 'bg-violet-50 text-violet-700' : 'bg-teal-50 text-teal-800',
                  )}
                >
                  {TOPUP_TIER_LABELS[g.tier]}
                </span>
                <span className="text-xs text-slate-400">{g.items.length} gói</span>
                <span className="h-px flex-1 bg-slate-100" />
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {g.items.map((p) => {
                  const c = p.reward.campaign;
                  const packBonus = p.reward.bonusLand;
                  const promoBonus = c?.bonusLand ?? 0;
                  const left = c ? daysLeft(c.endsAt) : null;
                  const advanced = g.tier === 'NANG_CAO';
                  return (
                    <div
                      key={p.id}
                      className={cn(
                        'relative flex flex-col overflow-hidden rounded-2xl border bg-white transition hover:-translate-y-0.5 hover:shadow-lg',
                        c ? 'border-rose-200' : advanced ? 'border-violet-200' : 'border-slate-200',
                      )}
                    >
                      {c ? (
                        <div className="flex items-center justify-between gap-2 bg-rose-600 px-4 py-1.5 text-[11px] font-semibold text-white">
                          <span className="truncate" title={c.name}>
                            🎁 {c.name}
                          </span>
                          <span className="shrink-0 rounded-full bg-white/20 px-2 py-0.5 font-bold">
                            +{c.bonusPercent}%
                          </span>
                        </div>
                      ) : null}

                      <div className="flex flex-1 flex-col p-4">
                        <p className="font-semibold text-slate-900">{p.name}</p>
                        <p className="mt-2 text-3xl font-bold tabular-nums text-teal-800">
                          {formatLand(p.reward.totalLand)}
                        </p>
                        <p className="text-xs text-slate-500">tổng LAND nhận được</p>

                        <dl className="mt-3 space-y-1 rounded-xl bg-slate-50 px-3 py-2.5 text-xs">
                          <RewardLine label="LAND gốc" value={p.reward.landAmount.toLocaleString('vi-VN')} />
                          {packBonus > 0 ? (
                            <RewardLine
                              label="Tặng kèm gói"
                              value={`+${packBonus.toLocaleString('vi-VN')}`}
                              tone="bonus"
                            />
                          ) : null}
                          {c ? (
                            <RewardLine
                              label={`Khuyến mãi +${c.bonusPercent}%`}
                              value={`+${promoBonus.toLocaleString('vi-VN')}`}
                              tone="promo"
                            />
                          ) : null}
                          {packBonus === 0 && !c ? <p className="text-slate-400">Chưa có ưu đãi cho gói này</p> : null}
                        </dl>

                        {c?.endsAt ? (
                          <p className="mt-2 text-[11px] text-rose-700">
                            Khuyến mãi đến {formatDate(c.endsAt, true)}
                            {left != null ? <span className="font-semibold"> · còn {left} ngày</span> : null}
                          </p>
                        ) : null}

                        <div className="mt-auto pt-4">
                          <button
                            type="button"
                            disabled={pending || (creating != null && !creating.error)}
                            onClick={() => void createOrder(p)}
                            className={cn(
                              'w-full rounded-xl px-3 py-2.5 text-sm font-semibold text-white disabled:opacity-50',
                              advanced ? 'bg-violet-700 hover:bg-violet-800' : 'bg-teal-700 hover:bg-teal-800',
                            )}
                          >
                            Nạp {formatVnd(p.priceVnd)}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {orders.length > 0 ? (
        <div id="don-nap-gan-day" className="scroll-mt-4 overflow-hidden rounded-xl border border-slate-200">
          <button
            type="button"
            onClick={() => setShowOrders((v) => !v)}
            aria-expanded={showOrders}
            className="flex w-full items-center gap-2 bg-slate-50 px-4 py-2 text-left hover:bg-slate-100"
          >
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Đơn nạp {RECENT_ORDER_DAYS} ngày gần nhất
            </span>
            <span className="text-xs text-slate-400">· {recentOrders.length} đơn</span>
            {recentPendingCount > 0 ? (
              <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-700">
                {recentPendingCount} chờ thanh toán
              </span>
            ) : null}
            <span className="ml-auto text-xs font-semibold text-teal-700">
              {showOrders ? 'Ẩn' : 'Xem'}
              <span
                aria-hidden="true"
                className={cn('ml-1 inline-block transition-transform', showOrders && 'rotate-180')}
              >
                ▾
              </span>
            </span>
          </button>
          {showOrders ? (
            recentOrders.length === 0 ? (
              <p className="border-t border-slate-100 px-4 py-4 text-center text-sm text-slate-500">
                Không có đơn nạp nào trong {RECENT_ORDER_DAYS} ngày qua.
              </p>
            ) : (
              <table className="w-full border-t border-slate-100 text-sm">
                <tbody className="divide-y divide-slate-100">
                  {recentOrders.map((o) => (
                    <tr key={o.id}>
                      <td className="px-4 py-2 font-mono text-xs font-semibold">
                        <Link href={`/dashboard/billing/nap/${o.code}`} className="text-teal-700 hover:underline">
                          {o.code}
                        </Link>
                      </td>
                      <td className="px-4 py-2 text-slate-700">
                        {o.packageName}
                        <span className="block text-xs text-slate-500">{formatDate(o.createdAt, true)}</span>
                      </td>
                      <td className="px-4 py-2 text-right tabular-nums">{formatVnd(o.priceVnd)}</td>
                      <td className="px-4 py-2 text-right font-semibold tabular-nums text-teal-800">
                        {formatLand(o.totalLand)}
                      </td>
                      <td className="px-4 py-2 text-xs">
                        <span
                          className={cn(
                            'rounded-full px-2 py-0.5 font-semibold',
                            o.status === 'PAID'
                              ? 'bg-emerald-50 text-emerald-700'
                              : o.status === 'CANCELLED'
                                ? 'bg-slate-100 text-slate-500'
                                : o.expired
                                  ? 'bg-amber-50 text-amber-800'
                                  : 'bg-sky-50 text-sky-700',
                          )}
                        >
                          {topupOrderStatusLabel(o)}
                        </span>
                        {o.status !== 'PAID' && o.reviewStatus !== 'NONE' ? (
                          <span
                            className={cn(
                              'mt-1 block text-[11px] font-semibold',
                              o.reviewStatus === 'REJECTED' ? 'text-rose-700' : 'text-sky-700',
                            )}
                          >
                            {REVIEW_STATUS_LABELS[o.reviewStatus]}
                          </span>
                        ) : null}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2 text-right">
                        {o.status !== 'PENDING' || o.expired ? (
                          canRequestTopupReview(o) ? (
                            <Link
                              href={`/dashboard/billing/nap/${encodeURIComponent(o.code)}#yeu-cau-kiem-tra`}
                              className="text-xs font-semibold text-teal-700 hover:underline"
                            >
                              Yêu cầu kiểm tra
                            </Link>
                          ) : null
                        ) : null}
                        {o.status === 'PENDING' && !o.expired ? (
                          <>
                            {!o.expired ? (
                              <button
                                type="button"
                                onClick={() => setPayingOrder(o)}
                                className="text-xs font-semibold text-teal-700 hover:underline"
                              >
                                Thanh toán
                              </button>
                            ) : null}
                            <button
                              type="button"
                              disabled={pending}
                              onClick={() => cancelOrder(o)}
                              className="ml-3 text-xs font-semibold text-rose-700 hover:underline disabled:opacity-50"
                            >
                              Huỷ
                            </button>
                          </>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          ) : null}
        </div>
      ) : null}

      {creating ? (
        <CreatingOrderModal
          pkg={creating.pkg}
          error={creating.error}
          onClose={closeCreating}
          onRetry={() => void createOrder(creating.pkg)}
          onShowOrders={orders.length > 0 ? showRecentOrders : undefined}
        />
      ) : null}

      {payingOrder ? (
        <TopupPaymentModal
          key={payingOrder.code}
          initialOrder={payingOrder}
          methods={paymentMethods}
          onClose={() => {
            setPayingOrder(null);
            // Đơn mới / trạng thái đổi / số dư mới → lấy lại dữ liệu server
            refreshData();
          }}
        />
      ) : null}
    </section>
  );
}

function PackageCard({
  pkg,
  billing,
  disabled,
  onBuy,
}: {
  pkg: ServicePackage;
  billing: MyBilling;
  disabled: boolean;
  onBuy: (pkg: ServicePackage) => void;
}) {
  const ent = billing.entitlement;
  const isCurrent = !ent.isFree && ent.packageId === pkg.id;
  const enough = billing.wallet.balance >= pkg.priceLand;
  const isLandlord = pkg.targetRole === 'CHU_NHA';

  return (
    <div
      className={cn(
        'flex flex-col rounded-2xl border bg-white p-4 shadow-sm',
        isCurrent ? 'border-teal-600 ring-2 ring-teal-100' : 'border-slate-200',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-base font-bold text-slate-900">{pkg.name}</p>
        {isCurrent ? (
          <span className="rounded-full bg-teal-700 px-2 py-0.5 text-[11px] font-semibold text-white">Đang dùng</span>
        ) : null}
      </div>
      <p className="mt-2 text-2xl font-bold text-teal-800">{formatLand(pkg.priceLand)}</p>
      <p className="text-xs text-slate-500">
        {isLandlord ? 'phí duy trì mỗi tháng' : `cho ${formatDuration(pkg.durationDays)} hoạt động`}
      </p>
      <ul className="mt-3 flex-1 space-y-1 text-sm text-slate-700">
        <li>✓ Tối đa {pkg.maxListings} tin đang hiển thị</li>
        <li>✓ {isLandlord ? 'Tin không giới hạn số lần gia hạn' : 'Tin hiển thị suốt thời gian gói'}</li>
        <li>✓ Mua lại cùng gói = cộng dồn thêm {formatDuration(pkg.durationDays)}</li>
      </ul>
      <button
        type="button"
        disabled={disabled || !enough}
        onClick={() => onBuy(pkg)}
        className="mt-4 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {!enough ? 'Không đủ LAND' : isCurrent ? 'Gia hạn gói' : !ent.isFree ? 'Đổi sang gói này' : 'Mua gói'}
      </button>
    </div>
  );
}

export function PackageBillingPanel({
  billing,
  loadError,
  transactions,
  pagination,
  topupPackages,
  topupOrders,
  paymentMethods,
  onPageChange,
}: {
  billing: MyBilling | null;
  loadError: string | null;
  transactions: LandTransaction[];
  pagination: Pagination;
  topupPackages: TopupPackage[];
  topupOrders: TopupOrder[];
  paymentMethods: PaymentMethod[];
  /** Có truyền → phân trang giao dịch tại chỗ (modal trên /maps) thay vì đổi URL */
  onPageChange?: (page: number) => void;
}) {
  const refreshData = useDataRefresh();
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (!billing) {
    return <NotificationBanner tone="error" message={loadError || 'Không tải được thông tin thanh toán.'} />;
  }
  const ent = billing.entitlement;

  const buy = (pkg: ServicePackage) => {
    const isCurrent = !ent.isFree && ent.packageId === pkg.id;
    const warning =
      !ent.isFree && !isCurrent
        ? `\n\nLưu ý: gói hiện tại (${ent.packageName ?? ''}) sẽ kết thúc ngay, phần ngày còn lại không được hoàn.`
        : '';
    if (!confirm(`${isCurrent ? 'Gia hạn' : 'Mua'} gói “${pkg.name}” với ${formatLand(pkg.priceLand)}?${warning}`)) {
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await purchasePackageAction(pkg.id);
      if (result.error) {
        setError(result.error);
        return;
      }
      setToast(result.message);
      refreshData();
    });
  };

  const usagePct = ent.maxListings > 0 ? Math.min(100, (billing.usedListings / ent.maxListings) * 100) : 100;

  return (
    <div className="space-y-6">
      <NotificationBanner tone="error" message={error} />
      <ToastNotification message={toast} tone="success" title="Gói cước" />

      <div className="grid gap-3 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Số dư</p>
          <p className="mt-1 text-3xl font-bold text-teal-800">{formatLand(billing.wallet.balance)}</p>
          <p className="mt-1 text-xs text-slate-500">
            Đã nạp {formatLand(billing.wallet.totalTopup)} · đã dùng {formatLand(billing.wallet.totalSpent)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm md:col-span-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Quyền đăng tin · {PACKAGE_GROUP_LABELS[ent.group]}
            </p>
            <p className="text-xs text-slate-500">Vai trò: {posterRoleLabel(ent.posterRole)}</p>
          </div>
          <p className="mt-1 text-lg font-semibold text-slate-900">{describeEntitlement(ent)}</p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
            <div
              className={cn('h-full rounded-full', usagePct >= 100 ? 'bg-amber-500' : 'bg-teal-600')}
              style={{ width: `${usagePct}%` }}
            />
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Đang dùng <strong>{billing.usedListings}</strong> / {ent.maxListings} tin ·{' '}
            <Link href="/dashboard/tin-dang" className="font-semibold text-teal-700 hover:underline">
              Quản lý tin
            </Link>
          </p>
        </div>
      </div>

      {String(ent.posterRole).toLowerCase() === 'khach' ? (
        <NotificationBanner
          tone="info"
          message="Bạn chưa chọn vai trò người đăng nên đang áp gói Chủ nhà. Môi giới vui lòng chọn vai trò “Môi giới” khi đăng tin lần đầu để mua đúng gói."
        />
      ) : null}

      <section id="goi-dich-vu" className="space-y-3 scroll-mt-20">
        <div>
          <h2 className="text-base font-semibold text-[var(--dash-fg)]">Gói {PACKAGE_GROUP_LABELS[ent.group]}</h2>
          <p className="text-sm text-[var(--dash-muted)]">{PACKAGE_GROUP_HINTS[ent.group]}</p>
        </div>
        {billing.packages.length === 0 ? (
          <NotificationBanner tone="info" message="Hiện chưa có gói nào mở bán." />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {billing.packages.map((pkg) => (
              <PackageCard key={pkg.id} pkg={pkg} billing={billing} disabled={pending} onBuy={buy} />
            ))}
          </div>
        )}
      </section>

      <TopupSection packages={topupPackages} orders={topupOrders} paymentMethods={paymentMethods} />

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <h2 className="border-b border-slate-100 px-5 py-3 text-base font-semibold text-slate-900">
          Lịch sử giao dịch LAND
        </h2>
        <table className="w-full text-sm">
          <tbody className="divide-y divide-slate-100">
            {transactions.length === 0 ? (
              <tr>
                <td className="px-5 py-6 text-center text-slate-500">Chưa có giao dịch.</td>
              </tr>
            ) : (
              transactions.map((t) => (
                <tr key={t.id}>
                  <td className="whitespace-nowrap px-5 py-2.5 text-xs text-slate-500">
                    {formatDate(t.createdAt, true)}
                  </td>
                  <td className="px-5 py-2.5">
                    <span className="font-medium text-slate-800">{LAND_TX_LABELS[t.type] ?? t.type}</span>
                    {t.note ? <span className="block text-xs text-slate-500">{t.note}</span> : null}
                  </td>
                  <td
                    className={cn(
                      'whitespace-nowrap px-5 py-2.5 text-right font-semibold tabular-nums',
                      t.amount >= 0 ? 'text-emerald-700' : 'text-rose-700',
                    )}
                  >
                    {t.amount >= 0 ? '+' : ''}
                    {t.amount.toLocaleString('vi-VN')}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        {pagination.totalPages > 1 && onPageChange ? (
          <div className="flex items-center justify-end gap-3 border-t border-slate-100 px-5 py-2 text-sm">
            <button
              type="button"
              disabled={pagination.page <= 1}
              onClick={() => onPageChange(Math.max(1, pagination.page - 1))}
              className="text-teal-700 hover:underline disabled:pointer-events-none disabled:opacity-40"
            >
              Trang trước
            </button>
            <span className="text-slate-500">
              {pagination.page}/{pagination.totalPages}
            </span>
            <button
              type="button"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => onPageChange(Math.min(pagination.totalPages, pagination.page + 1))}
              className="text-teal-700 hover:underline disabled:pointer-events-none disabled:opacity-40"
            >
              Trang sau
            </button>
          </div>
        ) : pagination.totalPages > 1 ? (
          <div className="flex items-center justify-end gap-3 border-t border-slate-100 px-5 py-2 text-sm">
            <Link
              href={`/dashboard/billing?page=${Math.max(1, pagination.page - 1)}`}
              className={cn('text-teal-700 hover:underline', pagination.page <= 1 && 'pointer-events-none opacity-40')}
            >
              Trang trước
            </Link>
            <span className="text-slate-500">
              {pagination.page}/{pagination.totalPages}
            </span>
            <Link
              href={`/dashboard/billing?page=${Math.min(pagination.totalPages, pagination.page + 1)}`}
              className={cn(
                'text-teal-700 hover:underline',
                pagination.page >= pagination.totalPages && 'pointer-events-none opacity-40',
              )}
            >
              Trang sau
            </Link>
          </div>
        ) : null}
      </section>
    </div>
  );
}
