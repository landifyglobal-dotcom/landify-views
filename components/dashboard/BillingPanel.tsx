'use client';

import type { ReactNode } from 'react';
import {
  buySubscriptionByLandAction,
  createLandTopupPaymentAction,
  type BillingPacket,
  type LandTransactionItem,
  type LandWallet,
  type TopupPaymentItem,
  type TopupPaymentResult,
} from '@/app/actions/land.actions';
import { NotificationBanner, ToastNotification } from '@/components/ui/NotificationToast';
import { useEffect, useMemo, useState } from 'react';
import { useFormState } from 'react-dom';

const INITIAL = { error: null as string | null, message: null as string | null };

const DEFAULT_FEATURES = ['Web & Mobile', 'Quy hoạch', 'Tờ thửa'];

/** Thời gian hiển thị mã QR VietQR trước khi tự ẩn */
const QR_VISIBLE_SECONDS = 120;

function formatCountdownMmSs(totalSeconds: number) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
}

function formatNumber(value: number | string | null | undefined) {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n.toLocaleString('vi-VN') : '0';
}

function parseFeatureLines(description?: string | null): string[] {
  if (!description?.trim()) return DEFAULT_FEATURES;
  const lines = description
    .split(/\r?\n|<br\s*\/?>/i)
    .map((s) => s.trim())
    .filter(Boolean)
    .filter((line) => !/^HSD\s*:/i.test(line));
  return lines.length ? lines : DEFAULT_FEATURES;
}

function parseHsdLine(description?: string | null): string | null {
  if (!description?.trim()) return null;
  const m = description.match(/HSD\s*:\s*([^\n<]+)/i);
  return m ? m[1].trim() : null;
}

function buildVietQrUrl(params: {
  bankSlug?: string;
  accountNumber?: string;
  amount?: number;
  transferContent?: string;
  accountName?: string;
}) {
  const bankSlug = String(params.bankSlug || '').trim().toUpperCase();
  const accountNumber = String(params.accountNumber || '').trim();
  if (!bankSlug || !accountNumber) return null;

  const query = new URLSearchParams();
  if (params.amount && Number(params.amount) > 0) {
    query.set('amount', String(Math.round(Number(params.amount))));
  }
  if (params.transferContent) {
    query.set('addInfo', params.transferContent);
  }
  if (params.accountName) {
    query.set('accountName', params.accountName);
  }

  return `https://img.vietqr.io/image/${encodeURIComponent(bankSlug)}-${encodeURIComponent(accountNumber)}-compact2.png?${query.toString()}`;
}

function CopyableField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  const disabled = !value;

  const copy = async () => {
    if (disabled) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard có thể bị chặn (HTTP / quyền trình duyệt)
    }
  };

  return (
    <div className="space-y-1.5">
      <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</span>
      <div className="flex overflow-hidden rounded-xl border border-slate-200 bg-slate-50 shadow-sm">
        <p className="min-w-0 flex-1 select-all break-all px-3 py-2.5 font-mono text-sm leading-relaxed text-slate-900">
          {value || '—'}
        </p>
        <button
          type="button"
          disabled={disabled}
          onClick={copy}
          className="shrink-0 border-l border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {copied ? 'Đã chép' : 'Sao chép'}
        </button>
      </div>
    </div>
  );
}

function TopupPaymentModalContent({
  payment,
  vietQrUrl,
  qrHidden,
  qrSecondsLeft,
}: {
  payment: TopupPaymentResult;
  vietQrUrl: string | null;
  qrHidden: boolean;
  qrSecondsLeft: number | null;
}) {
  const packetTitle = payment.packetName?.trim() || 'Gói nạp LAND';
  const bonusPct =
    payment.bonusPercent != null && Number.isFinite(payment.bonusPercent)
      ? Number(payment.bonusPercent)
      : null;
  const stk = String(payment.bankAccount?.account_number ?? '').trim();
  const transferContent = String(payment.transferContent ?? '').trim();

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-emerald-100 bg-gradient-to-br from-emerald-50 to-white px-4 py-3">
        <p className="text-base font-bold text-emerald-950">{packetTitle}</p>
        <p className="mt-1 text-sm text-emerald-900">
          Chuyển khoản <strong>{formatNumber(payment.totalPayment)}</strong> ₫ → nhận{' '}
          <strong className="text-teal-800">{formatNumber(payment.totalLand)} LAND</strong>
          {bonusPct != null && bonusPct > 0 ? (
            <span className="font-semibold text-red-600"> (+{formatNumber(bonusPct)}%)</span>
          ) : null}
        </p>
        <p className="mt-2 text-xs text-slate-600">
          Mã lệnh: <span className="font-mono font-semibold text-slate-800">{payment.code}</span>
        </p>
      </div>

      {vietQrUrl ? (
        <div className="rounded-2xl border-2 border-emerald-200 bg-gradient-to-b from-white to-emerald-50/60 px-4 py-6 text-center shadow-inner">
          <p className="text-sm font-semibold text-emerald-900">Quét mã VietQR để thanh toán</p>
          {!qrHidden ? (
            <>
              {qrSecondsLeft != null && qrSecondsLeft > 0 ? (
                <p className="mt-1 text-xs font-medium text-amber-800">
                  Ẩn mã sau{' '}
                  <span className="tabular-nums font-semibold">{formatCountdownMmSs(qrSecondsLeft)}</span>
                </p>
              ) : null}
              <div className="mt-4 flex justify-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={vietQrUrl}
                  alt="VietQR nạp LAND"
                  className="h-64 w-64 max-w-full rounded-xl border border-white bg-white p-2 shadow-md sm:h-72 sm:w-72"
                />
              </div>
            </>
          ) : (
            <p className="mt-4 px-2 text-sm text-slate-600">
              Mã QR đã ẩn sau 2 phút. Dùng thông tin sao chép bên dưới để chuyển khoản thủ công.
            </p>
          )}
        </div>
      ) : (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-center text-xs text-amber-900">
          Không tạo được mã QR (thiếu cấu hình ngân hàng). Vui lòng chuyển khoản theo STK và nội dung bên dưới.
        </p>
      )}

      <div className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Chuyển khoản thủ công</p>
        <CopyableField label="Số tài khoản" value={stk} />
        <CopyableField label="Nội dung chuyển khoản" value={transferContent} />
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs text-slate-600">
        <span>
          Ngân hàng: <strong className="text-slate-800">{payment.bankAccount?.name_bank ?? '—'}</strong>
        </span>
        <span className="hidden sm:inline" aria-hidden>
          |
        </span>
        <span>
          Thụ hưởng: <strong className="text-slate-800">{payment.bankAccount?.account_name ?? '—'}</strong>
        </span>
      </div>
    </div>
  );
}

function TabHint() {
  return (
    <span className="ml-0.5 inline-flex h-4 w-4 items-center justify-center rounded-full bg-amber-100 text-[10px] font-bold text-amber-700">
      ?
    </span>
  );
}

function txTypeLabel(typeRaw: string) {
  const type = String(typeRaw || '').toUpperCase();
  if (type === 'TOPUP') return 'Nạp LAND';
  if (type === 'BUY_SUBSCRIPTION') return 'Mua gói dịch vụ';
  if (type === 'SUBSCRIPTION_EXTENSION') return 'Gia hạn gói';
  if (type === 'PERSONAL_QUOTA_CONSUME') return 'Tiêu hao quota cá nhân';
  if (type === 'ORG_QUOTA_CONSUME') return 'Tiêu hao quota tổ chức';
  return type || 'Khác';
}

export function BillingPanel({
  wallet,
  topupPackets,
  servicePackages,
  topupPayments,
  landTransactions,
  accountType,
  historyPagination,
}: {
  wallet: LandWallet | null;
  topupPackets: BillingPacket[];
  servicePackages: BillingPacket[];
  topupPayments: TopupPaymentItem[];
  landTransactions: LandTransactionItem[];
  accountType: 'INDIVIDUAL' | 'ORGANIZATION';
  /** Phân trang API nạp (hiện trong lịch sử khi mở) */
  historyPagination?: ReactNode;
}) {
  const [topupState, topupAction] = useFormState(createLandTopupPaymentAction, {
    ...INITIAL,
    payment: null,
  });
  const [buyState, buyAction] = useFormState(buySubscriptionByLandAction, INITIAL);
  const [topupTab, setTopupTab] = useState<'basic' | 'advanced'>('basic');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [qrHidden, setQrHidden] = useState(false);
  const [qrSecondsLeft, setQrSecondsLeft] = useState<number | null>(null);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [selectedServicePackage, setSelectedServicePackage] = useState<BillingPacket | null>(null);

  const paymentQrKey =
    topupState.payment != null
      ? `${topupState.payment.paymentId}-${topupState.payment.code}`
      : null;

  useEffect(() => {
    if (!paymentQrKey) {
      setQrHidden(false);
      setQrSecondsLeft(null);
      return;
    }

    setQrHidden(false);
    setQrSecondsLeft(QR_VISIBLE_SECONDS);

    const started = Date.now();
    const tick = () => {
      const elapsedSec = Math.floor((Date.now() - started) / 1000);
      const left = QR_VISIBLE_SECONDS - elapsedSec;
      if (left <= 0) {
        setQrSecondsLeft(0);
        setQrHidden(true);
        return false;
      }
      setQrSecondsLeft(left);
      return true;
    };

    const id = window.setInterval(() => {
      if (!tick()) {
        window.clearInterval(id);
      }
    }, 1000);

    tick();

    return () => window.clearInterval(id);
  }, [paymentQrKey]);

  useEffect(() => {
    if (paymentQrKey) {
      setPaymentModalOpen(true);
    } else {
      setPaymentModalOpen(false);
    }
  }, [paymentQrKey]);

  useEffect(() => {
    if (!paymentModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPaymentModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [paymentModalOpen]);

  useEffect(() => {
    if (!paymentModalOpen || !topupState.payment) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [paymentModalOpen, topupState.payment]);

  useEffect(() => {
    if (buyState.message && !buyState.error) {
      setSelectedServicePackage(null);
    }
  }, [buyState.message, buyState.error]);

  const successfulTopups = useMemo(
    () => topupPayments.filter((row) => String(row.status).toUpperCase() === 'PAID'),
    [topupPayments],
  );

  const vietQrUrl = useMemo(
    () =>
      topupState.payment
        ? buildVietQrUrl({
            bankSlug: topupState.payment.bankAccount?.name_slug,
            accountNumber: topupState.payment.bankAccount?.account_number,
            amount: topupState.payment.totalPayment,
            transferContent: topupState.payment.transferContent,
            accountName: topupState.payment.bankAccount?.account_name,
          })
        : null,
    [topupState.payment],
  );

  const categorizedTopupPackets = useMemo(() => {
    const isAdvancedPacket = (packet: BillingPacket) => {
      const text = `${packet.name ?? ''} ${packet.description ?? ''}`.toLowerCase();
      return /(nang cao|nâng cao|advanced|pro|premium|vip)/i.test(text);
    };
    return {
      basic: topupPackets.filter((packet) => !isAdvancedPacket(packet)),
      advanced: topupPackets.filter((packet) => isAdvancedPacket(packet)),
    };
  }, [topupPackets]);
  const activeTopupPackets =
    topupTab === 'advanced'
      ? categorizedTopupPackets.advanced
      : categorizedTopupPackets.basic.length > 0
        ? categorizedTopupPackets.basic
        : topupPackets;

  return (
    <>
    <div className="space-y-8">
      <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Số dư hiện tại</p>
        <p className="mt-1 text-3xl font-bold text-teal-800">{formatNumber(wallet?.landBalance)} LAND</p>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-center text-xl font-semibold text-red-600 sm:text-2xl">Chọn gói nạp phù hợp</h2>
        <p className="mt-1 text-center text-xs text-slate-500">Nạp LAND qua chuyển khoản — khác hoàn toàn với mua gói dịch vụ bên dưới</p>

        <div className="mx-auto mt-5 flex max-w-lg flex-wrap justify-center gap-2 rounded-full border border-slate-200 bg-slate-50 p-1">
          <button
            type="button"
            onClick={() => setTopupTab('basic')}
            className={`rounded-full px-4 py-2 text-sm font-medium transition ${
              topupTab === 'basic' ? 'bg-teal-700 text-white shadow' : 'text-slate-600 hover:bg-white'
            }`}
          >
            Cơ bản
          </button>
          <button
            type="button"
            onClick={() => setTopupTab('advanced')}
            className={`flex items-center rounded-full px-4 py-2 text-sm font-medium transition ${
              topupTab === 'advanced' ? 'bg-teal-700 text-white shadow' : 'text-slate-500 hover:bg-white'
            }`}
          >
            Nâng cao
          </button>
        </div>
        <p className="mt-2 text-center text-xs text-slate-500">Tính phí theo gói nạp đã chọn</p>

        {topupTab === 'advanced' && activeTopupPackets.length === 0 ? (
          <p className="mt-8 rounded-xl border border-dashed border-slate-200 bg-slate-50 py-10 text-center text-sm text-slate-600">
            Chưa có gói <strong>Nâng cao</strong>. Vui lòng chọn tab <strong>Cơ bản</strong>.
          </p>
        ) : activeTopupPackets.length === 0 ? (
          <p className="mt-8 text-center text-sm text-amber-700">
            Chưa có gói nạp ACTIVE. Tạo gói tại Admin → Billing (loại TOPUP).
          </p>
        ) : (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {activeTopupPackets.map((packet) => {
              const bonusPct = Number(packet.bonusPercent ?? 0);
              const features = parseFeatureLines(packet.description);
              const hsd = parseHsdLine(packet.description);
              return (
                <div
                  key={packet.id}
                  className="flex flex-col overflow-hidden rounded-xl border-2 border-teal-600 bg-white shadow-sm"
                >
                  <div className="border-b border-teal-100 px-4 py-5 text-center">
                    <p className="text-sm font-semibold text-slate-800">{packet.name}</p>
                    <p className="mt-2 text-2xl font-bold text-slate-900">{formatNumber(packet.topupAmount)} VNĐ</p>
                    <p className="mt-2 text-base">
                      <span className="font-semibold text-teal-700">{formatNumber(packet.totalLand)} LAND</span>{' '}
                      {bonusPct > 0 ? (
                        <span className="font-semibold text-red-600">+{formatNumber(bonusPct)}%</span>
                      ) : null}
                    </p>
                    {hsd ? (
                      <p className="mt-1 text-xs text-slate-600">HSD: {hsd}</p>
                    ) : (
                      <p className="mt-1 text-xs text-slate-400">Theo chính sách gói</p>
                    )}
                    <form action={topupAction} className="mt-4">
                      <input type="hidden" name="packetId" value={packet.id} />
                      <input type="hidden" name="amount" value={Number(packet.topupAmount)} />
                      <button
                        type="submit"
                        className="w-full rounded-lg border-2 border-teal-700 bg-white py-2.5 text-sm font-semibold text-teal-700 transition hover:bg-teal-50"
                      >
                        Tiếp tục
                      </button>
                    </form>
                  </div>
                  <ul className="flex flex-1 flex-col gap-2 px-4 py-4 text-left text-sm text-slate-700">
                    {features.map((line) => (
                      <li key={line} className="flex gap-2">
                        <span className="text-emerald-600">✓</span>
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        )}

        {topupState.payment && !paymentModalOpen ? (
          <div className="mt-6 flex flex-col gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-emerald-900">
              Đã tạo lệnh nạp <strong>{topupState.payment.code}</strong>
              <span className="text-emerald-700"> — xem STK, nội dung CK và QR trong cửa sổ thanh toán.</span>
            </p>
            <button
              type="button"
              onClick={() => setPaymentModalOpen(true)}
              className="shrink-0 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              Mở thông tin chuyển khoản
            </button>
          </div>
        ) : null}

        <NotificationBanner message={topupState.error} tone="error" />
        <ToastNotification message={topupState.message} tone="success" title="Đã tạo yêu cầu nạp LAND" />

        <p className="mt-6 text-center text-xs text-slate-500">
          Bằng việc tiếp tục thanh toán, bạn đồng ý với chính sách hoạt động và quy định nạp LAND của hệ thống.
        </p>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-center text-lg font-semibold text-slate-900">Mua gói dịch vụ (trừ LAND)</h2>
        <p className="mt-1 text-center text-xs text-slate-500">
          Loại tài khoản hiện tại:{' '}
          <strong>{accountType === 'ORGANIZATION' ? 'Tổ chức' : 'Cá nhân'}</strong>. Khi thanh
          toán, ví sẽ bị trừ đúng LAND theo giá gói đã chọn.
        </p>

        {servicePackages.length === 0 ? (
          <p className="mt-6 text-center text-sm text-amber-700">Chưa có gói dịch vụ ACTIVE.</p>
        ) : (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {servicePackages.map((pkg) => {
              const features = parseFeatureLines(pkg.description);
              return (
                <div
                  key={pkg.id}
                  className="flex flex-col overflow-hidden rounded-xl border-2 border-teal-500 bg-white shadow-sm"
                >
                  <div className="border-b border-teal-100 px-4 py-5 text-center">
                    <p className="text-lg font-semibold text-slate-900">{pkg.name}</p>
                    <p className="mt-2 text-2xl font-bold text-teal-800">{formatNumber(pkg.totalLand)} LAND</p>
                    <p className="mt-1 text-xs text-slate-600">
                      Áp dụng:{' '}
                      <strong>
                        {String(pkg.targetType || '').toUpperCase() === 'ORGANIZATION'
                          ? 'Tổ chức'
                          : 'Cá nhân'}
                      </strong>
                    </p>
                    <p className="mt-1 text-xs text-rose-700">
                      Thanh toán sẽ trừ <strong>{formatNumber(pkg.totalLand)} LAND</strong> khỏi ví
                      hiện tại.
                    </p>
                    <div className="mt-4">
                      <button
                        type="button"
                        onClick={() => setSelectedServicePackage(pkg)}
                        className="w-full rounded-lg bg-teal-700 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
                      >
                        Thanh toán gói
                      </button>
                    </div>
                  </div>
                  <ul className="flex flex-1 flex-col gap-2 px-4 py-4 text-left text-sm text-slate-700">
                    {features.map((line) => (
                      <li key={line} className="flex gap-2">
                        <span className="text-teal-700">✓</span>
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        )}

        <NotificationBanner message={buyState.error} tone="error" />
        <ToastNotification message={buyState.message} tone="success" title="Mua gói thành công" />
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <button
          type="button"
          onClick={() => setHistoryOpen((o) => !o)}
          className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition hover:bg-slate-50"
          aria-expanded={historyOpen}
        >
          <span className="text-sm font-semibold text-slate-900">
            Lịch sử nạp thành công
            <span className="ml-2 font-normal text-slate-500">
              ({successfulTopups.length} trên trang này)
            </span>
          </span>
          <span className="text-slate-500">{historyOpen ? '▲' : '▼'}</span>
        </button>

        {historyOpen ? (
          <div className="border-t border-slate-100 px-5 pb-5">
            {successfulTopups.length === 0 ? (
              <p className="pt-4 text-center text-sm text-slate-500">Chưa có giao dịch nạp thành công.</p>
            ) : (
              <div className="overflow-x-auto pt-4">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead>
                    <tr className="text-left text-slate-500">
                      <th className="px-2 py-2">Mã</th>
                      <th className="px-2 py-2">Số tiền (₫)</th>
                      <th className="px-2 py-2">LAND nhận</th>
                      <th className="px-2 py-2">Thời gian</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {successfulTopups.map((row) => (
                      <tr key={row.id}>
                        <td className="px-2 py-2 text-slate-700">{row.code}</td>
                        <td className="px-2 py-2 text-slate-700">{formatNumber(row.total_payment)}</td>
                        <td className="px-2 py-2 font-medium text-emerald-700">+{formatNumber(row.total_land)}</td>
                        <td className="px-2 py-2 text-slate-600">
                          {row.created_at ? new Date(row.created_at).toLocaleString('vi-VN') : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {historyPagination ? <div className="mt-4 flex justify-end">{historyPagination}</div> : null}
              </div>
            )}
          </div>
        ) : null}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4">
          <h3 className="text-sm font-semibold text-slate-900">Biến động số dư LAND</h3>
          <p className="mt-1 text-xs text-slate-500">
            Bao gồm nạp LAND, mua gói dịch vụ, gia hạn và tiêu hao quota.
          </p>
        </div>
        {landTransactions.length === 0 ? (
          <p className="px-5 py-6 text-center text-sm text-slate-500">
            Chưa có biến động LAND.
          </p>
        ) : (
          <div className="overflow-x-auto px-5 py-4">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead>
                <tr className="text-left text-slate-500">
                  <th className="px-2 py-2">Loại giao dịch</th>
                  <th className="px-2 py-2">Biến động</th>
                  <th className="px-2 py-2">Số dư sau GD</th>
                  <th className="px-2 py-2">Ghi chú</th>
                  <th className="px-2 py-2">Thời gian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {landTransactions.map((tx, idx) => {
                  const amount = Number(tx.amount || 0);
                  const after = Number(tx.balanceAfter ?? 0);
                  return (
                    <tr key={String(tx.id ?? tx.transactionId ?? `${tx.createdAt}-${idx}`)}>
                      <td className="whitespace-nowrap px-2 py-2 text-slate-700">{txTypeLabel(tx.type)}</td>
                      <td
                        className={`whitespace-nowrap px-2 py-2 font-medium ${
                          amount >= 0 ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {amount >= 0 ? '+' : ''}
                        {formatNumber(amount)}
                      </td>
                      <td className="whitespace-nowrap px-2 py-2 text-slate-700">{formatNumber(after)}</td>
                      <td className="max-w-[260px] truncate px-2 py-2 text-slate-600" title={tx.note || ''}>
                        {tx.note || '—'}
                      </td>
                      <td className="whitespace-nowrap px-2 py-2 text-slate-600">
                        {tx.createdAt ? new Date(tx.createdAt).toLocaleString('vi-VN') : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>

    {topupState.payment && paymentModalOpen ? (
      <div
        className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 p-4"
        role="presentation"
        onClick={() => setPaymentModalOpen(false)}
      >
        <div
          className="relative flex max-h-[min(90vh,800px)] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200"
          role="dialog"
          aria-modal="true"
          aria-labelledby="topup-payment-modal-title"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <h3 id="topup-payment-modal-title" className="text-lg font-semibold text-slate-900">
              Thanh toán chuyển khoản
            </h3>
            <button
              type="button"
              onClick={() => setPaymentModalOpen(false)}
              className="shrink-0 rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              aria-label="Đóng"
            >
              <span aria-hidden className="text-xl leading-none">
                ×
              </span>
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
            <TopupPaymentModalContent
              payment={topupState.payment}
              vietQrUrl={vietQrUrl}
              qrHidden={qrHidden}
              qrSecondsLeft={qrSecondsLeft}
            />
          </div>
          <div className="shrink-0 border-t border-slate-100 px-5 py-3">
            <button
              type="button"
              onClick={() => setPaymentModalOpen(false)}
              className="w-full rounded-lg bg-emerald-700 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              Đóng
            </button>
          </div>
        </div>
      </div>
    ) : null}

    {selectedServicePackage ? (
      <div
        className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 p-4"
        role="presentation"
        onClick={() => setSelectedServicePackage(null)}
      >
        <div
          className="relative w-full max-w-md rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200"
          role="dialog"
          aria-modal="true"
          aria-labelledby="service-buy-confirm-title"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h3 id="service-buy-confirm-title" className="text-lg font-semibold text-slate-900">
              Xác nhận thanh toán gói
            </h3>
            <button
              type="button"
              onClick={() => setSelectedServicePackage(null)}
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              aria-label="Đóng"
            >
              <span aria-hidden className="text-xl leading-none">×</span>
            </button>
          </div>

          <div className="space-y-3 px-5 py-4 text-sm">
            <p className="font-semibold text-slate-900">{selectedServicePackage.name}</p>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="flex justify-between py-1">
                <span className="text-slate-600">LAND hiện có</span>
                <strong className="text-teal-800">{formatNumber(wallet?.landBalance)} LAND</strong>
              </p>
              <p className="flex justify-between py-1">
                <span className="text-slate-600">LAND cần để mua gói</span>
                <strong className="text-rose-700">-{formatNumber(selectedServicePackage.totalLand)} LAND</strong>
              </p>
              <p className="flex justify-between border-t border-slate-200 py-1.5">
                <span className="text-slate-700">LAND còn lại sau mua</span>
                <strong
                  className={
                    Number(wallet?.landBalance || 0) - Number(selectedServicePackage.totalLand || 0) >= 0
                      ? 'text-emerald-700'
                      : 'text-rose-700'
                  }
                >
                  {formatNumber(Number(wallet?.landBalance || 0) - Number(selectedServicePackage.totalLand || 0))} LAND
                </strong>
              </p>
            </div>
            {Number(wallet?.landBalance || 0) - Number(selectedServicePackage.totalLand || 0) < 0 ? (
              <p className="text-xs text-rose-700">
                Số dư LAND không đủ để thanh toán gói này. Vui lòng nạp thêm LAND.
              </p>
            ) : null}
          </div>

          <form action={buyAction} className="flex items-center justify-end gap-2 border-t border-slate-100 px-5 py-4">
            <input type="hidden" name="packageId" value={selectedServicePackage.id} />
            <button
              type="button"
              onClick={() => setSelectedServicePackage(null)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={Number(wallet?.landBalance || 0) - Number(selectedServicePackage.totalLand || 0) < 0}
              className="rounded-lg bg-teal-700 px-3 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Xác nhận thanh toán
            </button>
          </form>
        </div>
      </div>
    ) : null}
    </>
  );
}
