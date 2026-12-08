'use client';

import { cancelMyBrokerRequestAction } from '@/app/actions/broker-verification.actions';
import { ImagePicker, MAX_BYTES } from '@/components/dashboard/BrokerVerificationPanel';
import { NotificationBanner, ToastNotification } from '@/components/ui/NotificationToast';
import { BROKER_STATUS_LABEL, BROKER_STATUS_TONE, formatDateTime, type MyBrokerStatus } from '@/lib/broker-verification';
import { useDataRefresh } from '@/lib/use-data-refresh';
import { useState, useTransition } from 'react';

const inputClass =
  'h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-100 aria-[invalid=true]:border-rose-400';

/**
 * Xác thực Chủ nhà (trang quản lý riêng): người đăng mặc định là Khách lẻ (miễn phí 1 tin);
 * muốn đăng với vai trò Chủ nhà → nộp CCCD (bắt buộc) + địa chỉ + giấy tờ đất / giấy chứng nhận kinh doanh (bắt buộc) → admin duyệt.
 * Dùng chung API / bảng hồ sơ với xác thực môi giới (targetRole = 'chu_nha').
 */
export function LandlordVerificationPanel({ status }: { status: MyBrokerStatus }) {
  const refreshData = useDataRefresh();
  const [idFullName, setIdFullName] = useState('');
  const [idNumber, setIdNumber] = useState('');
  const [idFront, setIdFront] = useState<File | null>(null);
  const [idBack, setIdBack] = useState<File | null>(null);
  const [propertyAddress, setPropertyAddress] = useState('');
  const [propertyDoc, setPropertyDoc] = useState<File | null>(null);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [invalidField, setInvalidField] = useState<string | null>(null);
  const [cancelling, startCancel] = useTransition();

  const latest = status.latest;
  const latestIsLandlord = latest?.targetRole === 'chu_nha';
  const pendingLandlord = status.hasPending && status.pendingTargetRole === 'chu_nha';
  const pendingOther = status.hasPending && status.pendingTargetRole !== 'chu_nha';
  const isLandlord = status.isLandlord === true || status.posterRole === 'chu_nha';

  const fieldError = (id: string, msg: string) => {
    setInvalidField(id);
    setError(msg);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const submit = async () => {
    setInvalidField(null);
    setError(null);
    const oversize = (
      [
        ['ll-id-front', idFront],
        ['ll-id-back', idBack],
        ['ll-property-doc', propertyDoc],
      ] as const
    ).find(([, f]) => f && f.size > MAX_BYTES);
    if (oversize) return fieldError(oversize[0], 'Ảnh vượt quá 8MB — chụp lại hoặc chọn ảnh nhỏ hơn.');
    if (!idFullName.trim()) return fieldError('ll-id-name', 'Nhập họ tên đúng như trên CCCD.');
    if (!/^\d{12}$/.test(idNumber.replace(/\s/g, ''))) return fieldError('ll-id-number', 'Số CCCD phải gồm đúng 12 chữ số.');
    if (!idFront) return fieldError('ll-id-front', 'Tải ảnh mặt trước CCCD.');
    if (!idBack) return fieldError('ll-id-back', 'Tải ảnh mặt sau CCCD.');
    if (!propertyDoc) {
      return fieldError('ll-property-doc', 'Tải giấy tờ đất hoặc giấy chứng nhận kinh doanh để được gắn nhãn Chủ nhà.');
    }

    const fd = new FormData();
    fd.set('targetRole', 'chu_nha');
    fd.set('requestedLevel', '1');
    fd.set('idFullName', idFullName);
    fd.set('idNumber', idNumber.replace(/\s/g, ''));
    fd.set('idFront', idFront);
    fd.set('idBack', idBack);
    if (propertyAddress.trim()) fd.set('propertyAddress', propertyAddress);
    if (propertyDoc) fd.set('propertyDoc', propertyDoc);
    if (note.trim()) fd.set('note', note);

    setSubmitting(true);
    try {
      const res = await fetch('/api/broker-verification', { method: 'POST', body: fd });
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setError(
          res.status === 413
            ? 'Máy chủ từ chối file quá lớn (413) — hãy chụp lại ảnh nhỏ hơn.'
            : body?.error || `Gửi hồ sơ thất bại (${res.status}).`,
        );
        return;
      }
      setMessage('Đã gửi hồ sơ Chủ nhà. Quản trị viên sẽ kiểm tra và báo kết quả qua thông báo.');
      refreshData();
    } catch {
      setError('Mất kết nối khi gửi hồ sơ, vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  const cancel = () => {
    startCancel(async () => {
      const r = await cancelMyBrokerRequestAction();
      if (r.error) setError(r.error);
      else {
        setMessage('Đã huỷ hồ sơ đang chờ duyệt.');
        refreshData();
      }
    });
  };

  return (
    <div className="space-y-4">
      <ToastNotification message={error} tone="error" title="Chưa gửi được hồ sơ" durationMs={5000} />
      <ToastNotification message={message} tone="success" title="Xác thực Chủ nhà" />

      <section className="space-y-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-slate-600">Vai trò hiện tại:</span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              isLandlord ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
            }`}
          >
            {isLandlord ? 'Chủ nhà (đã xác thực)' : status.posterRole === 'moi_gioi' ? 'Môi giới' : 'Khách lẻ'}
          </span>
          {isLandlord && status.landlordVerifiedAt ? (
            <span className="text-xs text-slate-500">từ {formatDateTime(status.landlordVerifiedAt)}</span>
          ) : null}
        </div>
        <p className="text-sm text-slate-600">
          Mặc định bạn đăng tin với vai trò <b>Khách lẻ</b> (miễn phí 1 tin). Xác thực <b>Chủ nhà</b> để tin hiển thị
          nhãn Chủ nhà, đăng <b>cơ sở nhiều khu</b> và dùng các gói đăng tin dành cho chủ nhà. Khi được duyệt, các tin đã
          đăng trước đó cũng được đổi nhãn sang Chủ nhà.
        </p>
      </section>

      {isLandlord ? (
        <NotificationBanner tone="success" message="Tài khoản đã được xác thực Chủ nhà." />
      ) : pendingLandlord ? (
        <section className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50/60 p-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${BROKER_STATUS_TONE.PENDING}`}>
              {BROKER_STATUS_LABEL.PENDING}
            </span>
            <span className="text-sm font-semibold text-slate-800">Hồ sơ Chủ nhà đang chờ duyệt</span>
          </div>
          {latest && latestIsLandlord ? (
            <dl className="grid gap-1 text-sm text-slate-700 sm:grid-cols-2">
              <div>
                Họ tên: <b>{latest.idFullName}</b>
              </div>
              <div>
                CCCD: <b>{latest.idNumberMasked}</b>
              </div>
              {latest.propertyAddress ? <div className="sm:col-span-2">Địa chỉ nhà trọ: {latest.propertyAddress}</div> : null}
              <div className="text-xs text-slate-500 sm:col-span-2">Nộp lúc {formatDateTime(latest.createdAt)}</div>
            </dl>
          ) : null}
          <button
            type="button"
            disabled={cancelling}
            onClick={cancel}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            {cancelling ? 'Đang huỷ…' : 'Huỷ hồ sơ'}
          </button>
        </section>
      ) : pendingOther ? (
        <NotificationBanner
          tone="info"
          message="Bạn đang có hồ sơ xác thực Môi giới chờ duyệt — chờ kết quả hoặc huỷ hồ sơ đó trước khi nộp hồ sơ Chủ nhà."
        />
      ) : (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          {latest && latestIsLandlord && latest.status === 'REJECTED' ? (
            <NotificationBanner
              tone="error"
              message={`Hồ sơ trước bị từ chối${latest.reviewNote ? `: ${latest.reviewNote}` : ''}. Bạn có thể bổ sung và nộp lại.`}
            />
          ) : null}

          <h2 className="text-base font-semibold text-slate-900">Hồ sơ xác thực Chủ nhà</h2>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-slate-700">
                Họ tên theo CCCD <span className="text-rose-500">*</span>
              </span>
              <input
                id="ll-id-name"
                value={idFullName}
                onChange={(e) => setIdFullName(e.target.value)}
                aria-invalid={invalidField === 'll-id-name' || undefined}
                className={inputClass}
                autoComplete="name"
              />
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-slate-700">
                Số CCCD <span className="text-rose-500">*</span>
              </span>
              <input
                id="ll-id-number"
                value={idNumber}
                inputMode="numeric"
                maxLength={15}
                onChange={(e) => setIdNumber(e.target.value.replace(/[^\d\s]/g, ''))}
                aria-invalid={invalidField === 'll-id-number' || undefined}
                className={`${inputClass} tabular-nums`}
                placeholder="12 chữ số"
              />
            </label>
            <ImagePicker
              id="ll-id-front"
              label="Ảnh mặt trước CCCD *"
              hint="Chụp rõ 4 góc, không loá"
              file={idFront}
              onChange={setIdFront}
              invalid={invalidField === 'll-id-front'}
            />
            <ImagePicker
              id="ll-id-back"
              label="Ảnh mặt sau CCCD *"
              hint="Chụp rõ 4 góc, không loá"
              file={idBack}
              onChange={setIdBack}
              invalid={invalidField === 'll-id-back'}
            />
          </div>

          <div className="space-y-3 border-t border-slate-100 pt-4">
            <p className="text-sm font-semibold text-slate-800">
              Thông tin nhà trọ <span className="font-normal text-slate-500">(giấy tờ bắt buộc để được gắn nhãn Chủ nhà)</span>
            </p>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-slate-700">Địa chỉ nhà trọ</span>
              <input
                value={propertyAddress}
                maxLength={300}
                onChange={(e) => setPropertyAddress(e.target.value)}
                className={inputClass}
                placeholder="VD: 12 Đường 3/2, P. Ninh Kiều, Cần Thơ"
              />
            </label>
            <div className="sm:w-1/2">
              <ImagePicker
                id="ll-property-doc"
                label="Giấy tờ đất / Giấy chứng nhận kinh doanh *"
                hint="Sổ hồng / giấy chứng nhận quyền sử dụng đất hoặc giấy chứng nhận đăng ký kinh doanh nhà trọ — che thông tin không cần thiết"
                file={propertyDoc}
                onChange={setPropertyDoc}
                invalid={invalidField === 'll-property-doc'}
              />
            </div>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-slate-700">Ghi chú cho quản trị viên</span>
              <textarea
                value={note}
                maxLength={1000}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-100"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
            <p className="text-xs text-slate-500">Ảnh CCCD / giấy tờ được lưu riêng tư, chỉ quản trị viên xem để duyệt.</p>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void submit()}
              className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
            >
              {submitting ? 'Đang gửi…' : 'Gửi hồ sơ Chủ nhà'}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
