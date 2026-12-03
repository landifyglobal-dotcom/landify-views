'use client';

import {
  cancelMyTopupOrderAction,
  getMyTopupOrderAction,
} from '@/app/actions/package-billing.actions';
import {
  CopyButton,
  formatCountdown,
  MethodPicker,
  useTopupOrderWatch,
  useTopupQr,
} from '@/components/dashboard/TopupPaymentModal';
import { TopupReviewForm } from '@/components/dashboard/TopupReviewForm';
import { NotificationBanner } from '@/components/ui/NotificationToast';
import {
  formatDate,
  formatLand,
  formatVnd,
  TOPUP_TIER_LABELS,
  topupOrderStatusLabel,
  type TopupOrder,
} from '@/lib/billing';
import { type PaymentMethod } from '@/lib/payment-methods';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition, type ReactNode } from 'react';

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 py-2 text-sm">
      <dt className="text-slate-500">{label}</dt>
      <dd className="text-right font-semibold text-slate-900">{children}</dd>
    </div>
  );
}

function OrderSummary({ order }: { order: TopupOrder }) {
  const bonus = order.bonusLand + order.campaignBonusLand;
  return (
    <dl className="divide-y divide-slate-100">
      <Row label="Mã đơn">
        <span className="font-mono">{order.code}</span>
      </Row>
      <Row label="Gói nạp">
        {order.packageName} <span className="font-normal text-slate-500">· {TOPUP_TIER_LABELS[order.tier]}</span>
      </Row>
      <Row label="Số tiền">{formatVnd(order.priceVnd)}</Row>
      <Row label="LAND gốc">{order.landAmount.toLocaleString('vi-VN')}</Row>
      {order.bonusLand > 0 ? <Row label="Tặng của gói">+{order.bonusLand.toLocaleString('vi-VN')}</Row> : null}
      {order.campaignBonusLand > 0 ? (
        <Row label={`Khuyến mãi${order.campaignName ? ` · ${order.campaignName}` : ''}`}>
          +{order.campaignBonusLand.toLocaleString('vi-VN')}
        </Row>
      ) : null}
      <Row label="Tổng nhận">
        <span className="text-teal-800">{formatLand(order.totalLand)}</span>
        {bonus > 0 ? <span className="block text-xs font-normal text-emerald-700">đã gồm {bonus.toLocaleString('vi-VN')} LAND tặng</span> : null}
      </Row>
      <Row label="Tạo lúc">{formatDate(order.createdAt, true)}</Row>
      {order.status === 'PAID' ? <Row label="Xác nhận lúc">{formatDate(order.handledAt, true)}</Row> : null}
      {order.status === 'PAID' && order.reviewStatus === 'APPROVED' ? (
        <Row label="Xác nhận qua">Yêu cầu kiểm tra (quản trị viên)</Row>
      ) : null}
    </dl>
  );
}

export function TopupOrderDetail({
  initialOrder,
  initialBalance,
  methods,
}: {
  initialOrder: TopupOrder;
  initialBalance: number | null;
  methods: PaymentMethod[];
}) {
  const router = useRouter();
  const { order, setOrder, balance, justPaid, waiting, secondsLeft } = useTopupOrderWatch(
    initialOrder,
    initialBalance,
  );
  const { selected, setSelectedId, qr } = useTopupQr(order, methods, waiting);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // Vừa cộng LAND → làm mới dữ liệu server (số dư ở header / danh sách đơn)
  useEffect(() => {
    if (justPaid) router.refresh();
  }, [justPaid, router]);

  const cancel = () => {
    if (!confirm(`Huỷ đơn ${order.code}? Nếu đã chuyển khoản, đừng huỷ — hệ thống sẽ tự xác nhận.`)) return;
    setError(null);
    startTransition(async () => {
      const result = await cancelMyTopupOrderAction(order.id);
      if (result.error) {
        setError(result.error);
        return;
      }
      const fresh = await getMyTopupOrderAction(order.code);
      if (fresh.order) setOrder(fresh.order);
    });
  };

  // ---------- Đã cộng LAND ----------
  if (order.status === 'PAID') {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <div className="rounded-2xl border border-emerald-200 bg-gradient-to-b from-emerald-50 to-white p-6 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 text-2xl text-white">
            ✓
          </div>
          <h2 className="mt-3 text-xl font-bold text-emerald-900">
            {justPaid ? 'Thanh toán thành công!' : 'Đơn nạp đã hoàn tất'}
          </h2>
          <p className="mt-1 text-sm text-emerald-800">
            Đã cộng <strong>{formatLand(order.totalLand)}</strong> vào ví
            {order.handledBy ? ' (quản trị viên xác nhận)' : ' (tự động qua SePay)'}.
          </p>
          {balance != null ? (
            <p className="mt-3 text-3xl font-bold text-teal-800">
              Số dư: {formatLand(balance)}
            </p>
          ) : null}
        </div>
        <section className="rounded-2xl border border-slate-200 bg-white px-5 py-3 shadow-sm">
          <OrderSummary order={order} />
        </section>
        <div className="flex flex-wrap justify-center gap-2">
          <Link
            href="/dashboard/billing#goi-dich-vu"
            className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
          >
            Dùng LAND mua gói dịch vụ
          </Link>
          <Link
            href="/dashboard/billing"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Về trang Thanh toán
          </Link>
        </div>
      </div>
    );
  }

  // ---------- Đã huỷ / quá hạn ----------
  if (!waiting) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <NotificationBanner
          tone="info"
          message={
            order.status === 'CANCELLED'
              ? `Đơn ${order.code} đã huỷ${order.note ? ` (${order.note})` : ''}.`
              : `Đơn ${order.code} đã tự huỷ vì quá thời gian thanh toán. Nếu bạn đã chuyển khoản đúng mã, LAND vẫn được cộng tự động; nếu chưa nhận được, hãy gửi yêu cầu kiểm tra bên dưới.`
          }
        />
        <TopupReviewForm order={order} onSubmitted={setOrder} />
        <section className="rounded-2xl border border-slate-200 bg-white px-5 py-3 shadow-sm">
          <OrderSummary order={order} />
        </section>
        <div className="flex justify-center">
          <Link
            href="/dashboard/billing"
            className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
          >
            Chọn gói nạp khác
          </Link>
        </div>
      </div>
    );
  }

  // ---------- Chờ thanh toán ----------
  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <NotificationBanner tone="error" message={error} />
      <div className="flex items-center gap-3 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
        <span className="relative flex h-3 w-3 shrink-0">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sky-400 opacity-75" />
          <span className="relative inline-flex h-3 w-3 rounded-full bg-sky-500" />
        </span>
        <span className="min-w-0 flex-1">
          Đang chờ thanh toán — chuyển khoản xong, hệ thống <strong>tự xác nhận qua SePay</strong> trong vài giây và
          trang này sẽ tự cập nhật. Quá thời gian, đơn tự huỷ.
        </span>
        {secondsLeft != null ? (
          <span className="shrink-0 rounded-lg bg-white px-3 py-1.5 text-center">
            <span className="block text-[10px] uppercase tracking-wide text-slate-500">Còn lại</span>
            <span className="block font-mono text-lg font-bold tabular-nums text-sky-900">
              {formatCountdown(secondsLeft)}
            </span>
          </span>
        ) : null}
      </div>

      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_300px]">
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">Thông tin chuyển khoản</h2>
          {methods.length === 0 ? (
            <NotificationBanner tone="info" message="Hệ thống chưa cấu hình tài khoản nhận thanh toán. Vui lòng liên hệ hỗ trợ." />
          ) : (
            <>
              <MethodPicker methods={methods} selectedId={selected?.id ?? null} onSelect={setSelectedId} />
              {selected ? (
                <dl className="space-y-3 text-sm">
                  <div>
                    <dt className="text-xs uppercase tracking-wide text-slate-500">Ngân hàng</dt>
                    <dd className="font-semibold text-slate-900">
                      {selected.code} — {selected.name}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase tracking-wide text-slate-500">Số tài khoản</dt>
                    <dd className="flex items-center gap-2 font-mono font-semibold text-slate-900">
                      {selected.accountNumber} <CopyButton value={selected.accountNumber} />
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase tracking-wide text-slate-500">Chủ tài khoản</dt>
                    <dd className="font-semibold text-slate-900">{selected.accountName}</dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase tracking-wide text-slate-500">Số tiền</dt>
                    <dd className="flex items-center gap-2 font-mono text-lg font-bold text-slate-900">
                      {formatVnd(order.priceVnd)} <CopyButton value={String(order.priceVnd)} />
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase tracking-wide text-slate-500">Nội dung chuyển khoản (bắt buộc)</dt>
                    <dd className="flex items-center gap-2 font-mono text-lg font-bold text-rose-700">
                      {order.code} <CopyButton value={order.code} />
                    </dd>
                  </div>
                </dl>
              ) : null}
              <p className="text-xs text-slate-500">
                Ghi đúng mã <strong>{order.code}</strong> và đủ số tiền để được tự xác nhận. Sai nội dung / thiếu tiền sẽ
                cần quản trị viên kiểm tra thủ công.
              </p>
            </>
          )}
        </section>

        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          {qr ? (
            <div className="flex flex-col items-center gap-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qr} alt="QR chuyển khoản" className="h-60 w-60 rounded-xl border border-slate-200 bg-white p-2" />
              <span className="text-[11px] text-slate-500">Quét bằng app ngân hàng — đã kèm số tiền & mã đơn</span>
            </div>
          ) : null}
          <OrderSummary order={order} />
          <p className="text-center text-xs text-slate-500">Trạng thái: {topupOrderStatusLabel(order)}</p>
          <button
            type="button"
            disabled={pending}
            onClick={cancel}
            className="w-full rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
          >
            Huỷ đơn
          </button>
        </section>
      </div>

      <TopupReviewForm order={order} onSubmitted={setOrder} defaultOpen={false} />
    </div>
  );
}
