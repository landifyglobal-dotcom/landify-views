'use client';

import {
  cancelMyTopupOrderAction,
  getMyTopupOrderAction,
} from '@/app/actions/package-billing.actions';
import { NotificationBanner } from '@/components/ui/NotificationToast';
import { canRequestTopupReview, formatDate, formatLand, formatVnd, type TopupOrder } from '@/lib/billing';
import { cn } from '@/lib/cn';
import { buildVietQrUrl, type PaymentMethod } from '@/lib/payment-methods';
import Link from 'next/link';
import { useCallback, useEffect, useId, useRef, useState, useTransition, type ReactNode } from 'react';

/** Hỏi lại trạng thái đơn mỗi 5 giây trong lúc chờ SePay báo tiền về */
const POLL_MS = 5000;
/** Đang chờ admin kiểm tra → hỏi lại thưa hơn */
const REVIEW_POLL_MS = 15000;

/** "14:05" — thời gian còn lại để thanh toán */
export function formatCountdown(totalSeconds: number) {
  const s = Math.max(0, Math.floor(totalSeconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Số giây còn lại tới `expiresAt` (cập nhật mỗi giây khi `active`). */
export function useCountdown(expiresAt: string | null, active: boolean) {
  const target = expiresAt ? new Date(expiresAt).getTime() : NaN;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active || !Number.isFinite(target)) return;
    setNow(Date.now());
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [active, target]);
  if (!Number.isFinite(target)) return null;
  return Math.max(0, Math.ceil((target - now) / 1000));
}

async function copyText(value: string) {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    // Clipboard có thể bị chặn (HTTP / quyền trình duyệt)
    return false;
  }
}

/** Vẽ ảnh (SVG) lên canvas nền trắng → PNG */
async function rasterizeToPng(blob: Blob, size = 1024): Promise<Blob> {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.decoding = 'async';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Không đọc được ảnh QR'));
      img.src = url;
    });
    const ratio = img.naturalWidth && img.naturalHeight ? img.naturalHeight / img.naturalWidth : 1;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = Math.round(size * ratio);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas không khả dụng');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Không tạo được PNG'))), 'image/png'),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function CopyButton({ value, label = 'Sao chép' }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      disabled={!value}
      onClick={async () => {
        if (await copyText(value)) {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 2000);
        }
      }}
      className="shrink-0 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-teal-700 hover:bg-teal-50 disabled:opacity-40"
    >
      {copied ? 'Đã chép' : label}
    </button>
  );
}

/**
 * Theo dõi đơn nạp: hỏi lại định kỳ (bỏ qua khi tab ẩn) cho tới khi đơn đổi trạng thái / quá hạn.
 * `justPaid` = đơn vừa chuyển sang PAID trong lúc đang xem.
 */
export function useTopupOrderWatch(initialOrder: TopupOrder, initialBalance: number | null = null) {
  const [order, setOrder] = useState(initialOrder);
  const [balance, setBalance] = useState<number | null>(initialBalance);
  const [justPaid, setJustPaid] = useState(false);
  const inFlight = useRef(false);
  const waiting = order.status === 'PENDING' && !order.expired;
  /** Người dùng đã yêu cầu kiểm tra → theo dõi tới khi admin xử lý */
  const reviewing = order.status !== 'PAID' && order.reviewStatus === 'REQUESTED';
  const secondsLeft = useCountdown(order.expiresAt, waiting);

  // Hết 15 phút ở phía trình duyệt → hiện ngay trạng thái tự huỷ (server huỷ trong ≤30 giây)
  useEffect(() => {
    if (waiting && secondsLeft === 0) {
      setOrder((prev) => (prev.status === 'PENDING' ? { ...prev, expired: true } : prev));
    }
  }, [waiting, secondsLeft]);

  useEffect(() => {
    if (!waiting && !reviewing) return;
    const tick = async () => {
      if (document.hidden || inFlight.current) return;
      inFlight.current = true;
      try {
        const result = await getMyTopupOrderAction(order.code);
        if (result.order) {
          if (result.order.status === 'PAID') {
            setJustPaid(true);
            setBalance(result.balance);
          }
          setOrder(result.order);
        }
      } finally {
        inFlight.current = false;
      }
    };
    const timer = window.setInterval(tick, waiting ? POLL_MS : REVIEW_POLL_MS);
    const onVisible = () => {
      if (!document.hidden) void tick();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [waiting, reviewing, order.code]);

  return { order, setOrder, balance, justPaid, waiting, reviewing, secondsLeft };
}

/** Chọn tài khoản nhận + dựng QR VietQR kèm số tiền & mã đơn */
export function useTopupQr(
  order: TopupOrder,
  methods: PaymentMethod[],
  enabled: boolean,
  template: 'compact' | 'compact2' = 'compact2',
) {
  const [selectedId, setSelectedId] = useState<number | null>(methods[0]?.id ?? null);
  const selected = methods.find((m) => m.id === selectedId) ?? methods[0] ?? null;
  const qr =
    enabled && selected
      ? buildVietQrUrl({
          bankCode: selected.code,
          accountNumber: selected.accountNumber,
          accountName: selected.accountName,
          amount: order.priceVnd,
          addInfo: order.code,
          template,
        })
      : null;
  return { selected, setSelectedId, qr };
}

export function MethodPicker({
  methods,
  selectedId,
  onSelect,
  className,
}: {
  methods: PaymentMethod[];
  selectedId: number | null;
  onSelect: (id: number) => void;
  className?: string;
}) {
  if (methods.length < 2) return null;
  return (
    <div className={cn('flex flex-wrap gap-2', className)}>
      {methods.map((m) => (
        <button
          key={m.id}
          type="button"
          onClick={() => onSelect(m.id)}
          className={cn(
            'flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-semibold',
            m.id === selectedId
              ? 'border-teal-700 bg-teal-50 text-teal-900'
              : 'border-slate-200 text-slate-700 hover:bg-slate-50',
          )}
        >
          {m.iconUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={m.iconUrl} alt="" className="h-5 w-5 rounded object-contain" />
          ) : null}
          {m.code}
        </button>
      ))}
    </div>
  );
}

// ---------- Icon (inline SVG, kế thừa màu chữ) ----------

function Svg({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn('h-5 w-5 shrink-0', className)}
    >
      {children}
    </svg>
  );
}

const Icons = {
  bank: (c?: string) => (
    <Svg className={c}>
      <path d="M3 10h18M5 10v8m4.67-8v8m4.66-8v8M19 10v8M3 21h18M12 3 3 8h18l-9-5Z" />
    </Svg>
  ),
  qr: (c?: string) => (
    <Svg className={c}>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3" />
    </Svg>
  ),
  copy: (c?: string) => (
    <Svg className={c}>
      <rect x="9" y="9" width="12" height="12" rx="2" />
      <path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" />
    </Svg>
  ),
  check: (c?: string) => (
    <Svg className={c}>
      <path d="m5 12 5 5L20 7" />
    </Svg>
  ),
  download: (c?: string) => (
    <Svg className={c}>
      <path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
    </Svg>
  ),
  share: (c?: string) => (
    <Svg className={c}>
      <circle cx="18" cy="5" r="3" />
      <circle cx="6" cy="12" r="3" />
      <circle cx="18" cy="19" r="3" />
      <path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" />
    </Svg>
  ),
  warning: (c?: string) => (
    <Svg className={c}>
      <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
      <path d="M12 9v4M12 17h.01" />
    </Svg>
  ),
  close: (c?: string) => (
    <Svg className={c}>
      <path d="M18 6 6 18M6 6l12 12" />
    </Svg>
  ),
  clock: (c?: string) => (
    <Svg className={c}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </Svg>
  ),
};

function CopyIconButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      disabled={!value}
      aria-label={copied ? `Đã sao chép ${label}` : `Sao chép ${label}`}
      title={copied ? 'Đã sao chép' : 'Sao chép'}
      onClick={async () => {
        if (await copyText(value)) {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 2000);
        }
      }}
      className={cn(
        'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition disabled:opacity-40',
        copied ? 'bg-emerald-50 text-emerald-600' : 'text-slate-400 hover:bg-teal-50 hover:text-teal-700',
      )}
    >
      {copied ? Icons.check('h-4 w-4') : Icons.copy('h-4 w-4')}
    </button>
  );
}

function InfoRow({
  label,
  children,
  copyValue,
}: {
  label: string;
  children: ReactNode;
  copyValue?: string;
}) {
  return (
    <div className="flex items-center gap-3 py-2.5">
      <dt className="w-28 shrink-0 text-xs text-slate-500">{label}</dt>
      <dd className="min-w-0 flex-1 break-words text-sm font-semibold text-slate-900">{children}</dd>
      {copyValue != null ? <CopyIconButton value={copyValue} label={label.toLowerCase()} /> : <span className="w-8 shrink-0" />}
    </div>
  );
}

/** Thanh đầu modal: biểu tượng nhỏ + tiêu đề, nút đóng nằm cùng hàng */
function ModalHeader({
  titleId,
  icon,
  title,
  subtitle,
  tone,
  onClose,
}: {
  titleId: string;
  icon: ReactNode;
  title: string;
  subtitle: ReactNode;
  tone: 'teal' | 'emerald' | 'slate';
  onClose: () => void;
}) {
  const badge = {
    teal: 'bg-teal-50 text-teal-700',
    emerald: 'bg-emerald-50 text-emerald-600',
    slate: 'bg-slate-100 text-slate-500',
  }[tone];
  return (
    <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4">
      <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-full', badge)}>{icon}</span>
      <div className="min-w-0 flex-1">
        <h2 id={titleId} className="text-base font-bold text-slate-900">
          {title}
        </h2>
        <p className="text-xs text-slate-500">{subtitle}</p>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Đóng"
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-800"
      >
        {Icons.close('h-5 w-5')}
      </button>
    </div>
  );
}

/**
 * Modal thanh toán đơn nạp — ưu tiên QR: quét là xong, tự cập nhật khi SePay xác nhận.
 * Đóng modal không huỷ đơn; người dùng mở lại từ "Đơn nạp gần đây".
 */
export function TopupPaymentModal({
  initialOrder,
  methods,
  onClose,
}: {
  initialOrder: TopupOrder;
  methods: PaymentMethod[];
  onClose: () => void;
}) {
  const titleId = useId();
  const { order, setOrder, balance, justPaid, waiting, secondsLeft } = useTopupOrderWatch(initialOrder);
  // Thông tin đã liệt kê bên cạnh → QR gọn (chỉ mã + logo), giống app ngân hàng
  const { selected, setSelectedId, qr } = useTopupQr(order, methods, waiting, 'compact');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [qrBusy, setQrBusy] = useState(false);

  const close = useCallback(() => onClose(), [onClose]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [close]);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 2500);
    return () => window.clearTimeout(t);
  }, [notice]);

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

  const qrFileName = `QR-${order.code}.png`;
  /** Tải ảnh QR (img.vietqr.io trả SVG) → đổi sang PNG để app ngân hàng / thư viện ảnh nhận được */
  const fetchQrFile = async () => {
    if (!qr) return null;
    const res = await fetch(qr);
    if (!res.ok) throw new Error(`QR ${res.status}`);
    const blob = await res.blob();
    const png = blob.type.includes('svg') ? await rasterizeToPng(blob) : blob;
    return new File([png], qrFileName, { type: 'image/png' });
  };

  const downloadQr = async () => {
    if (!qr) return;
    setQrBusy(true);
    try {
      const file = await fetchQrFile();
      if (!file) return;
      const url = URL.createObjectURL(file);
      const a = document.createElement('a');
      a.href = url;
      a.download = qrFileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      // Không tải được blob (CORS / mạng) → mở ảnh ở tab mới để người dùng tự lưu
      window.open(qr, '_blank', 'noopener,noreferrer');
    } finally {
      setQrBusy(false);
    }
  };

  const shareText = selected
    ? [
        `Ngân hàng: ${selected.name} (${selected.code})`,
        `Số tài khoản: ${selected.accountNumber}`,
        `Chủ tài khoản: ${selected.accountName}`,
        `Số tiền: ${formatVnd(order.priceVnd)}`,
        `Nội dung CK: ${order.code}`,
      ].join('\n')
    : '';

  const shareQr = async () => {
    if (!shareText) return;
    setQrBusy(true);
    try {
      if (typeof navigator.share === 'function') {
        let file: File | null = null;
        try {
          file = await fetchQrFile();
        } catch {
          file = null;
        }
        const data: ShareData =
          file && navigator.canShare?.({ files: [file] })
            ? { title: `Chuyển khoản ${order.code}`, text: shareText, files: [file] }
            : { title: `Chuyển khoản ${order.code}`, text: shareText };
        await navigator.share(data);
        return;
      }
      if (await copyText(shareText)) setNotice('Đã sao chép thông tin chuyển khoản.');
    } catch (e) {
      // Người dùng tự đóng bảng chia sẻ → bỏ qua
      if (!(e instanceof DOMException && e.name === 'AbortError')) {
        if (await copyText(shareText)) setNotice('Đã sao chép thông tin chuyển khoản.');
      }
    } finally {
      setQrBusy(false);
    }
  };

  let content: ReactNode;

  if (order.status === 'PAID') {
    content = (
      <>
        <ModalHeader
          titleId={titleId}
          tone="emerald"
          icon={Icons.check()}
          title={justPaid ? 'Thanh toán thành công!' : 'Đơn nạp đã hoàn tất'}
          subtitle={`Đơn ${order.code}`}
          onClose={close}
        />
        <div className="space-y-4 px-5 py-6 text-center">
          <p className="text-sm text-slate-600">
            Đã cộng <strong className="text-emerald-700">{formatLand(order.totalLand)}</strong> vào ví.
          </p>
          {balance != null ? (
            <p className="text-2xl font-bold text-teal-800">Số dư: {formatLand(balance)}</p>
          ) : null}
          <button
            type="button"
            onClick={close}
            className="w-full rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
          >
            Xong
          </button>
        </div>
      </>
    );
  } else if (!waiting) {
    content = (
      <>
        <ModalHeader
          titleId={titleId}
          tone="slate"
          icon={Icons.clock()}
          title={order.status === 'CANCELLED' ? 'Đơn đã huỷ' : 'Đơn đã tự huỷ (quá hạn)'}
          subtitle={`Đơn ${order.code}`}
          onClose={close}
        />
        <div className="space-y-4 px-5 py-6 text-center">
          <p className="text-sm text-slate-600">
            {order.status === 'CANCELLED'
              ? `Đơn đã huỷ${order.note ? ` (${order.note})` : ''}.`
              : 'Quá thời gian thanh toán nên đơn đã tự huỷ. Nếu bạn đã chuyển khoản đúng mã, LAND vẫn được cộng tự động.'}
          </p>
          {order.reviewStatus === 'REQUESTED' ? (
            <p className="rounded-lg bg-sky-50 px-3 py-2 text-xs text-sky-900">
              Bạn đã gửi yêu cầu kiểm tra — quản trị viên sẽ đối chiếu và cộng LAND nếu đã nhận đúng tiền.
            </p>
          ) : canRequestTopupReview(order) ? (
            <Link
              href={`/dashboard/billing/nap/${encodeURIComponent(order.code)}#yeu-cau-kiem-tra`}
              className="block w-full rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-sm font-semibold text-teal-800 hover:bg-teal-100"
            >
              Đã chuyển khoản nhưng chưa nhận LAND? Yêu cầu kiểm tra
            </Link>
          ) : null}
          <button
            type="button"
            onClick={close}
            className="w-full rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
          >
            Đóng
          </button>
        </div>
      </>
    );
  } else {
    content = (
      <>
        <ModalHeader
          titleId={titleId}
          tone="teal"
          icon={Icons.bank()}
          title="Thông tin chuyển khoản"
          subtitle={
            <>
              Nạp <strong className="text-teal-800">{formatLand(order.totalLand)}</strong> · đơn {order.code}
            </>
          }
          onClose={close}
        />

        {error ? (
          <div className="px-5 pt-3">
            <NotificationBanner tone="error" message={error} />
          </div>
        ) : null}

        {methods.length === 0 ? (
          <div className="px-5 py-5">
            <NotificationBanner
              tone="info"
              message="Hệ thống chưa cấu hình tài khoản nhận thanh toán. Vui lòng liên hệ hỗ trợ."
            />
          </div>
        ) : (
          <div className="grid gap-5 px-5 py-4 sm:grid-cols-[220px_minmax(0,1fr)] sm:items-start">
            {/* QR */}
            <section className="flex flex-col items-center">
              <div className="w-full max-w-[220px] rounded-2xl border border-slate-200 bg-white p-2">
                {qr ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={qr}
                    alt={`QR chuyển khoản ${formatVnd(order.priceVnd)} — nội dung ${order.code}`}
                    className="aspect-square w-full object-contain"
                  />
                ) : (
                  <p className="flex aspect-square items-center justify-center px-3 text-center text-xs text-amber-800">
                    Không tạo được QR — vui lòng chuyển khoản theo thông tin bên cạnh.
                  </p>
                )}
              </div>
              {qr ? (
                <>
                  <p className="mt-2 flex items-center gap-1 text-[11px] text-slate-500">
                    {Icons.qr('h-3.5 w-3.5')} Quét bằng app ngân hàng
                  </p>
                  <div className="mt-2 flex w-full max-w-[220px] gap-2">
                    <button
                      type="button"
                      disabled={qrBusy}
                      onClick={downloadQr}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                    >
                      {Icons.download('h-3.5 w-3.5')} Tải QR
                    </button>
                    <button
                      type="button"
                      disabled={qrBusy}
                      onClick={shareQr}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                    >
                      {Icons.share('h-3.5 w-3.5')} Chia sẻ
                    </button>
                  </div>
                </>
              ) : null}
              {notice ? <p className="mt-1.5 text-[11px] font-medium text-emerald-700">{notice}</p> : null}
            </section>

            {/* Thông tin chuyển khoản thủ công */}
            <section className="min-w-0">
              <MethodPicker
                methods={methods}
                selectedId={selected?.id ?? null}
                onSelect={setSelectedId}
                className="mb-2"
              />
              {selected ? (
                <dl className="divide-y divide-slate-100">
                  <InfoRow label="Ngân hàng">
                    {selected.code} <span className="font-normal text-slate-500">· {selected.name}</span>
                  </InfoRow>
                  <InfoRow label="Số tài khoản" copyValue={selected.accountNumber}>
                    <span className="font-mono tracking-wide">{selected.accountNumber}</span>
                  </InfoRow>
                  <InfoRow label="Chủ tài khoản">
                    <span className="uppercase">{selected.accountName}</span>
                  </InfoRow>
                  <InfoRow label="Số tiền" copyValue={String(order.priceVnd)}>
                    <span className="text-base text-rose-600">{formatVnd(order.priceVnd)}</span>
                  </InfoRow>
                  <InfoRow label="Nội dung CK" copyValue={order.code}>
                    <span className="font-mono text-base tracking-wide text-rose-600">{order.code}</span>
                  </InfoRow>
                </dl>
              ) : null}
              <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-amber-50 px-2.5 py-2 text-[11px] leading-relaxed text-amber-900">
                {Icons.warning('mt-px h-3.5 w-3.5 text-amber-600')}
                <span>Ghi đúng số tiền và nội dung để được cộng LAND tự động. Đóng cửa sổ không huỷ đơn.</span>
              </p>
            </section>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-100 px-5 py-3 text-xs">
          <span className="flex items-center gap-2 text-slate-600">
            <span className="relative flex h-2 w-2 shrink-0">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sky-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-sky-500" />
            </span>
            Đang chờ thanh toán ·{' '}
            {secondsLeft != null ? (
              <>
                còn <strong className="tabular-nums text-slate-900">{formatCountdown(secondsLeft)}</strong>, quá hạn đơn tự huỷ
              </>
            ) : (
              <>hạn {formatDate(order.expiresAt, true)}</>
            )}
          </span>
          <span className="ml-auto flex items-center gap-4">
            <button
              type="button"
              disabled={pending}
              onClick={cancel}
              className="font-semibold text-rose-700 hover:underline disabled:opacity-50"
            >
              Huỷ đơn
            </button>
            <Link
              href={`/dashboard/billing/nap/${encodeURIComponent(order.code)}`}
              className="font-semibold text-slate-500 hover:text-teal-700 hover:underline"
            >
              Chi tiết đơn →
            </Link>
          </span>
        </div>
      </>
    );
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center p-3 sm:items-center sm:p-6">
      <button type="button" className="absolute inset-0 bg-slate-900/50" aria-label="Đóng" onClick={close} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          'relative z-10 max-h-[calc(100dvh-1.5rem)] w-full overflow-y-auto rounded-2xl bg-white shadow-[0_24px_64px_rgba(15,23,42,0.25)] sm:max-h-[calc(100dvh-3rem)]',
          waiting ? 'max-w-2xl' : 'max-w-sm',
        )}
      >
        {content}
      </div>
    </div>
  );
}
