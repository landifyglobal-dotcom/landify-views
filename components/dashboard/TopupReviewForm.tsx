'use client';

import {
  requestTopupReviewAction,
  uploadTopupProofAction,
} from '@/app/actions/package-billing.actions';
import { NotificationBanner } from '@/components/ui/NotificationToast';
import { canRequestTopupReview, formatDate, formatVnd, type TopupOrder } from '@/lib/billing';
import { useRef, useState, useTransition } from 'react';

const inputClass =
  'h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-100 disabled:bg-slate-50';
/** Khớp giới hạn phía server (lib/listing-media.server.ts) */
const MAX_PROOF_BYTES = 1_000_000;

/**
 * Yêu cầu kiểm tra khi đã chuyển khoản nhưng SePay chưa tự xác nhận
 * (lỗi webhook, sai nội dung, tiền về sau khi đơn bị huỷ…). Admin đối chiếu rồi cộng LAND.
 */
export function TopupReviewForm({
  order,
  onSubmitted,
  defaultOpen = true,
}: {
  order: TopupOrder;
  onSubmitted: (order: TopupOrder) => void;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [reference, setReference] = useState('');
  const [paidAmount, setPaidAmount] = useState(String(order.priceVnd));
  const [message, setMessage] = useState('');
  const [proofUrl, setProofUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploading, startUpload] = useTransition();
  const [pending, startSubmit] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  // ---------- Đang chờ / đã xử lý ----------
  if (order.reviewStatus === 'REQUESTED') {
    return (
      <section id="yeu-cau-kiem-tra" className="space-y-2 rounded-2xl border border-sky-200 bg-sky-50 p-5 text-sm text-sky-900">
        <p className="font-semibold">Đã gửi yêu cầu kiểm tra lúc {formatDate(order.reviewRequestedAt, true)}</p>
        <p>
          Quản trị viên đang đối chiếu giao dịch. Nếu đã nhận đúng tiền, LAND sẽ được cộng và trang này tự cập nhật.
        </p>
        <ul className="list-inside list-disc text-xs text-sky-800">
          {order.reviewReference ? <li>Mã giao dịch: {order.reviewReference}</li> : null}
          {order.reviewPaidAmount ? <li>Số tiền khai: {formatVnd(order.reviewPaidAmount)}</li> : null}
          {order.reviewProofUrl ? <li>Đã đính kèm ảnh biên lai</li> : null}
        </ul>
      </section>
    );
  }
  if (!canRequestTopupReview(order)) return null;

  const pickProof = (file: File | undefined) => {
    if (!file) return;
    setError(null);
    if (file.size > MAX_PROOF_BYTES) {
      setError('Ảnh vượt quá 1MB — hãy cắt / nén ảnh chụp màn hình.');
      return;
    }
    const fd = new FormData();
    fd.set('file', file);
    startUpload(async () => {
      const result = await uploadTopupProofAction(fd);
      if (result.error || !result.url) {
        setError(result.error || 'Tải ảnh thất bại.');
        return;
      }
      setProofUrl(result.url);
    });
  };

  const submit = () => {
    setError(null);
    if (!reference.trim() && !proofUrl) {
      setError('Nhập mã giao dịch ngân hàng hoặc tải ảnh biên lai.');
      return;
    }
    startSubmit(async () => {
      const result = await requestTopupReviewAction(order.code, {
        reference,
        paidAmount: Number(paidAmount) || null,
        proofUrl,
        message,
      });
      if (result.error || !result.order) {
        setError(result.error || 'Không gửi được yêu cầu.');
        return;
      }
      onSubmitted(result.order);
    });
  };

  return (
    <section id="yeu-cau-kiem-tra" className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-2 text-left"
        aria-expanded={open}
      >
        <span>
          <span className="block text-base font-semibold text-slate-900">Đã chuyển khoản nhưng chưa nhận LAND?</span>
          <span className="block text-xs text-slate-500">
            Gửi yêu cầu kiểm tra — quản trị viên đối chiếu sao kê và cộng LAND nếu đã nhận đúng tiền.
          </span>
        </span>
        <span className="text-sm font-semibold text-teal-700">{open ? 'Thu gọn' : 'Yêu cầu kiểm tra'}</span>
      </button>

      {open ? (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          {order.reviewStatus === 'REJECTED' ? (
            <NotificationBanner
              tone="error"
              message={`Yêu cầu trước bị từ chối${order.reviewResponse ? `: ${order.reviewResponse}` : ''}. Bạn có thể bổ sung chứng từ và gửi lại.`}
            />
          ) : null}
          <NotificationBanner tone="error" message={error} />

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-slate-700">Mã giao dịch ngân hàng</span>
              <input
                value={reference}
                maxLength={100}
                onChange={(e) => setReference(e.target.value)}
                placeholder="VD: FT24335123456"
                className={inputClass}
              />
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-slate-700">Số tiền đã chuyển (₫)</span>
              <input
                type="number"
                min={1000}
                value={paidAmount}
                onChange={(e) => setPaidAmount(e.target.value)}
                className={inputClass}
              />
            </label>
          </div>

          <div className="space-y-1.5 text-sm">
            <span className="font-medium text-slate-700">Ảnh biên lai / chụp màn hình giao dịch</span>
            <div className="flex flex-wrap items-center gap-3">
              {proofUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={proofUrl} alt="Biên lai" className="h-20 w-20 rounded-lg border border-slate-200 object-cover" />
              ) : null}
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  pickProof(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                {uploading ? 'Đang tải…' : proofUrl ? 'Đổi ảnh' : 'Tải ảnh lên'}
              </button>
              {proofUrl ? (
                <button
                  type="button"
                  onClick={() => setProofUrl(null)}
                  className="text-xs font-semibold text-rose-700 hover:underline"
                >
                  Gỡ ảnh
                </button>
              ) : null}
              <span className="text-xs text-slate-500">png, jpg, webp ≤ 1MB</span>
            </div>
          </div>

          <label className="block space-y-1.5 text-sm">
            <span className="font-medium text-slate-700">Ghi chú</span>
            <textarea
              value={message}
              maxLength={1000}
              rows={3}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="VD: Chuyển lúc 10:05 từ Vietcombank, ghi nhầm nội dung…"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-100"
            />
          </label>

          <p className="text-xs text-slate-500">
            Cần ít nhất <strong>mã giao dịch</strong> hoặc <strong>ảnh biên lai</strong>. Mỗi đơn gửi yêu cầu trong 7 ngày kể
            từ khi tạo.
          </p>
          <button
            type="submit"
            disabled={pending || uploading}
            className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
          >
            {pending ? 'Đang gửi…' : 'Gửi yêu cầu kiểm tra'}
          </button>
        </form>
      ) : null}
    </section>
  );
}
