'use client';

import { cancelMyBrokerRequestAction } from '@/app/actions/broker-verification.actions';
import { NotificationBanner, ToastNotification } from '@/components/ui/NotificationToast';
import { brokerLevelLabel, formatDateTime, type MyBrokerStatus } from '@/lib/broker-verification';
import { useDataRefresh } from '@/lib/use-data-refresh';
import { useEffect, useMemo, useState, useTransition } from 'react';

const inputClass =
  'h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-100 disabled:bg-slate-50';
/** Khớp KYC_MAX_BYTES (lib/server/private-storage.ts) */
export const MAX_BYTES = 8 * 1024 * 1024;
const ACCEPT = 'image/png,image/jpeg,image/webp';

function LevelBadge({ level }: { level: number }) {
  const tone =
    level >= 2
      ? 'bg-indigo-100 text-indigo-800'
      : level === 1
        ? 'bg-emerald-100 text-emerald-800'
        : 'bg-slate-100 text-slate-600';
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${tone}`}>{brokerLevelLabel(level)}</span>;
}

/** Ô chọn ảnh KYC có xem trước — dùng chung cho xác thực Chủ nhà */
export function ImagePicker({
  id,
  label,
  hint,
  file,
  onChange,
  invalid = false,
}: {
  id: string;
  label: string;
  hint: string;
  file: File | null;
  onChange: (file: File | null) => void;
  /** Ô đang bị báo lỗi → viền đỏ */
  invalid?: boolean;
}) {
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => (preview ? URL.revokeObjectURL(preview) : undefined), [preview]);
  return (
    <label className="block space-y-1.5 text-sm">
      <span className="font-medium text-slate-700">{label}</span>
      <div
        className={`flex aspect-[1.6] w-full items-center justify-center overflow-hidden rounded-xl border-2 border-dashed bg-slate-50 hover:border-teal-500 ${
          invalid ? 'border-rose-400 bg-rose-50/40' : 'border-slate-300'
        }`}
      >
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt={label} className="h-full w-full object-contain" />
        ) : (
          <span className="px-3 text-center text-xs text-slate-500">{hint}</span>
        )}
      </div>
      <input
        id={id}
        type="file"
        accept={ACCEPT}
        aria-invalid={invalid || undefined}
        className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-teal-50 file:px-3 file:py-1.5 file:font-semibold file:text-teal-700"
        onChange={(e) => onChange(e.target.files?.[0] ?? null)}
      />
    </label>
  );
}

export function BrokerVerificationPanel({ status }: { status: MyBrokerStatus }) {
  const refreshData = useDataRefresh();
  const level = status.brokerLevel;
  const pending = status.hasPending && status.latest?.status === 'PENDING' ? status.latest : null;
  const rejected = !pending && status.latest?.status === 'REJECTED' ? status.latest : null;

  // Hồ sơ bị từ chối → điền sẵn thông tin cũ để người dùng sửa theo lý do rồi nộp lại
  // (số CCCD chỉ có bản che, ảnh không trả về → phải nhập / tải lại)
  const [requestedLevel, setRequestedLevel] = useState<1 | 2>(() =>
    rejected && rejected.requestedLevel > level ? (rejected.requestedLevel === 2 ? 2 : 1) : level >= 1 ? 2 : 1,
  );
  const [idFullName, setIdFullName] = useState(rejected?.idFullName ?? '');
  const [idNumber, setIdNumber] = useState('');
  const [idFront, setIdFront] = useState<File | null>(null);
  const [idBack, setIdBack] = useState<File | null>(null);
  const [certificateNumber, setCertificateNumber] = useState(rejected?.certificateNumber ?? '');
  const [certificateIssuedDate, setCertificateIssuedDate] = useState(rejected?.certificateIssuedDate ?? '');
  const [certificateIssuedBy, setCertificateIssuedBy] = useState(rejected?.certificateIssuedBy ?? '');
  const [certificate, setCertificate] = useState<File | null>(null);
  const [note, setNote] = useState('');
  // Thông báo dạng toast (lỗi nhập liệu / lỗi gửi / thành công); key đổi mỗi lần để toast hiện lại
  const [toast, setToast] = useState<{ tone: 'error' | 'success'; text: string; key: number } | null>(null);
  /** id ô đang bị lỗi — viền đỏ + đưa con trỏ tới */
  const [invalidField, setInvalidField] = useState<string | null>(null);
  const notify = (tone: 'error' | 'success', text: string) => setToast({ tone, text, key: Date.now() });
  const setError = (text: string | null) => {
    if (text) notify('error', text);
  };
  const setMessage = (text: string | null) => {
    if (text) notify('success', text);
  };
  /** Báo lỗi nhập liệu: toast + đánh dấu ô + cuộn / focus vào ô đó */
  const fieldError = (fieldId: string, text: string) => {
    notify('error', text);
    setInvalidField(fieldId);
    window.setTimeout(() => {
      const el = document.getElementById(fieldId);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el?.focus({ preventScroll: true });
    }, 0);
  };
  const invalidClass = (fieldId: string) =>
    invalidField === fieldId ? 'border-rose-400 ring-2 ring-rose-100 focus:border-rose-500' : '';
  const [submitting, setSubmitting] = useState(false);
  const [cancelling, startCancel] = useTransition();

  // Đã cấp 1 → nộp cấp 2 chỉ cần chứng chỉ (dùng lại CCCD đã duyệt)
  const needId = requestedLevel === 1 || level < 1;
  const needCert = requestedLevel === 2;
  const canApply = !pending && level < 2;

  const submit = async () => {
    setInvalidField(null);
    // Kiểm tra theo thứ tự trên form — báo ô đầu tiên chưa hợp lệ
    const oversize = (
      [
        ['bv-id-front', needId ? idFront : null],
        ['bv-id-back', needId ? idBack : null],
        ['bv-cert-file', needCert ? certificate : null],
      ] as const
    ).find(([, f]) => f && f.size > MAX_BYTES);
    if (oversize) return fieldError(oversize[0], 'Ảnh vượt quá 8MB — chụp lại hoặc chọn ảnh nhỏ hơn.');
    if (needId) {
      if (!idFullName.trim()) return fieldError('bv-id-name', 'Nhập họ tên đúng như trên CCCD.');
      if (!/^\d{12}$/.test(idNumber.replace(/\s/g, ''))) return fieldError('bv-id-number', 'Số CCCD phải gồm đúng 12 chữ số.');
      if (!idFront) return fieldError('bv-id-front', 'Tải ảnh mặt trước CCCD.');
      if (!idBack) return fieldError('bv-id-back', 'Tải ảnh mặt sau CCCD.');
    }
    if (needCert) {
      if (!certificateNumber.trim()) return fieldError('bv-cert-number', 'Nhập số chứng chỉ hành nghề.');
      if (!certificateIssuedDate) return fieldError('bv-cert-date', 'Chọn ngày cấp chứng chỉ.');
      if (!certificateIssuedBy.trim()) return fieldError('bv-cert-by', 'Nhập nơi cấp chứng chỉ.');
      if (!certificate) return fieldError('bv-cert-file', 'Tải ảnh chứng chỉ hành nghề.');
    }

    const fd = new FormData();
    fd.set('requestedLevel', String(requestedLevel));
    if (needId) {
      fd.set('idFullName', idFullName);
      fd.set('idNumber', idNumber.replace(/\s/g, ''));
      fd.set('idFront', idFront!);
      fd.set('idBack', idBack!);
    }
    if (needCert) {
      fd.set('certificateNumber', certificateNumber);
      fd.set('certificateIssuedDate', certificateIssuedDate);
      fd.set('certificateIssuedBy', certificateIssuedBy);
      fd.set('certificate', certificate!);
    }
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
      setMessage('Đã gửi hồ sơ. Quản trị viên sẽ kiểm tra và báo kết quả qua thông báo.');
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
      <section className="space-y-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-slate-600">Cấp hiện tại:</span>
          <LevelBadge level={level} />
          {status.brokerVerifiedAt ? (
            <span className="text-xs text-slate-500">từ {formatDateTime(status.brokerVerifiedAt)}</span>
          ) : null}
        </div>
        <ul className="list-inside list-disc space-y-1 text-sm text-slate-600">
          <li>
            <b>Môi giới</b> — nộp CCCD 2 mặt. Bắt buộc để tin đăng của môi giới được hiển thị.
          </li>
          <li>
            <b>Môi giới chuyên nghiệp</b> — thêm Chứng chỉ hành nghề môi giới bất động sản do cơ quan nhà nước cấp; hiện
            huy hiệu riêng trên tin đăng.
          </li>
        </ul>
        {status.listingsBlocked ? (
          <NotificationBanner
            tone="error"
            message="Tài khoản môi giới chưa xác thực: tin đăng chưa được gửi duyệt / hiển thị cho tới khi hồ sơ CCCD được duyệt."
          />
        ) : null}
      </section>

      <ToastNotification
        message={toast?.text}
        tone={toast?.tone ?? 'error'}
        title={toast?.tone === 'success' ? 'Xác thực môi giới' : 'Chưa gửi được hồ sơ'}
        showKey={toast?.key}
        durationMs={toast?.tone === 'error' ? 5000 : 3600}
      />

      {pending ? (
        <section className="space-y-2 rounded-2xl border border-sky-200 bg-sky-50 p-5 text-sm text-sky-900">
          <p className="font-semibold">
            Hồ sơ “{pending.requestedLevelLabel}” đang chờ duyệt — gửi lúc {formatDateTime(pending.createdAt)}
          </p>
          <ul className="list-inside list-disc text-xs text-sky-800">
            <li>
              CCCD: {pending.idFullName} · {pending.idNumberMasked}
            </li>
            {pending.certificateNumber ? (
              <li>
                Chứng chỉ: {pending.certificateNumber} · cấp {pending.certificateIssuedDate} ·{' '}
                {pending.certificateIssuedBy}
              </li>
            ) : null}
          </ul>
          <button
            type="button"
            onClick={cancel}
            disabled={cancelling}
            className="rounded-lg border border-sky-300 bg-white px-3 py-1.5 text-xs font-semibold text-sky-800 hover:bg-sky-100 disabled:opacity-50"
          >
            {cancelling ? 'Đang huỷ…' : 'Huỷ hồ sơ để nộp lại'}
          </button>
        </section>
      ) : null}

      {rejected ? (
        <section className="space-y-3 rounded-2xl border border-rose-200 bg-rose-50 p-5" aria-live="polite">
          <div>
            <h2 className="font-semibold text-rose-900">Hồ sơ chưa được duyệt — cần cập nhật lại</h2>
            <p className="mt-0.5 text-xs text-rose-800">
              Hồ sơ “{rejected.requestedLevelLabel}” gửi lúc {formatDateTime(rejected.createdAt)}
              {rejected.reviewedAt ? ` · xử lý lúc ${formatDateTime(rejected.reviewedAt)}` : ''}
            </p>
          </div>
          <div className="rounded-xl border border-rose-200 bg-white p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-rose-700">Lý do từ chối</p>
            <p className="mt-1 whitespace-pre-line text-sm text-slate-800">
              {rejected.reviewNote || 'Quản trị viên không ghi lý do — vui lòng kiểm tra lại giấy tờ và thông tin khai.'}
            </p>
          </div>
          <p className="text-xs text-rose-800">
            Sửa đúng các mục trên rồi nộp lại. Thông tin đã khai được điền sẵn bên dưới — bạn cần{' '}
            <strong>nhập lại số CCCD</strong> và <strong>tải lại ảnh giấy tờ</strong>.
          </p>
          {canApply ? (
            <a
              href="#broker-verification-form"
              className="inline-flex rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
            >
              Cập nhật hồ sơ ↓
            </a>
          ) : null}
        </section>
      ) : null}

      {level >= 2 ? (
        <p className="rounded-2xl border border-indigo-200 bg-indigo-50 p-5 text-sm text-indigo-900">
          Tài khoản đã đạt cấp cao nhất: Môi giới chuyên nghiệp.
        </p>
      ) : null}

      {canApply ? (
        <form
          id="broker-verification-form"
          className="scroll-mt-4 space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <h2 className="text-base font-semibold text-slate-900">{rejected ? 'Cập nhật & nộp lại hồ sơ' : 'Nộp hồ sơ xác thực'}</h2>

          <div className="flex flex-wrap gap-2">
            {([1, 2] as const)
              .filter((l) => l > level)
              .map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setRequestedLevel(l)}
                  className={`rounded-xl border px-4 py-2 text-left text-sm ${
                    requestedLevel === l
                      ? 'border-teal-600 bg-teal-50 text-teal-900'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="block font-semibold">{brokerLevelLabel(l)}</span>
                  <span className="block text-xs text-slate-500">
                    {l === 1 ? 'CCCD 2 mặt' : level >= 1 ? 'Chứng chỉ hành nghề' : 'CCCD + chứng chỉ hành nghề'}
                  </span>
                </button>
              ))}
          </div>

          {needId ? (
            <fieldset className="space-y-3">
              <legend className="text-sm font-semibold text-slate-800">Căn cước công dân</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1.5 text-sm">
                  <span className="font-medium text-slate-700">Họ tên (đúng như trên CCCD)</span>
                  <input
                    id="bv-id-name"
                    value={idFullName}
                    maxLength={120}
                    aria-invalid={invalidField === 'bv-id-name' || undefined}
                    onChange={(e) => {
                      setIdFullName(e.target.value);
                      if (invalidField === 'bv-id-name') setInvalidField(null);
                    }}
                    className={`${inputClass} ${invalidClass('bv-id-name')}`}
                  />
                </label>
                <label className="block space-y-1.5 text-sm">
                  <span className="font-medium text-slate-700">Số CCCD (12 số)</span>
                  <input
                    id="bv-id-number"
                    value={idNumber}
                    inputMode="numeric"
                    maxLength={15}
                    aria-invalid={invalidField === 'bv-id-number' || undefined}
                    onChange={(e) => {
                      setIdNumber(e.target.value.replace(/[^\d\s]/g, ''));
                      if (invalidField === 'bv-id-number') setInvalidField(null);
                    }}
                    className={`${inputClass} ${invalidClass('bv-id-number')}`}
                  />
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <ImagePicker
                  id="bv-id-front"
                  label="Ảnh mặt trước"
                  hint="Chụp rõ 4 góc, không loá, không che thông tin"
                  file={idFront}
                  invalid={invalidField === 'bv-id-front'}
                  onChange={(f) => {
                    setIdFront(f);
                    if (invalidField === 'bv-id-front') setInvalidField(null);
                  }}
                />
                <ImagePicker
                  id="bv-id-back"
                  label="Ảnh mặt sau"
                  hint="Chụp rõ chip / mã QR và ngày cấp"
                  file={idBack}
                  invalid={invalidField === 'bv-id-back'}
                  onChange={(f) => {
                    setIdBack(f);
                    if (invalidField === 'bv-id-back') setInvalidField(null);
                  }}
                />
              </div>
            </fieldset>
          ) : (
            <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
              Dùng lại CCCD đã được duyệt — chỉ cần bổ sung chứng chỉ hành nghề.
            </p>
          )}

          {needCert ? (
            <fieldset className="space-y-3">
              <legend className="text-sm font-semibold text-slate-800">Chứng chỉ hành nghề môi giới bất động sản</legend>
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="block space-y-1.5 text-sm">
                  <span className="font-medium text-slate-700">Số chứng chỉ</span>
                  <input
                    id="bv-cert-number"
                    value={certificateNumber}
                    maxLength={60}
                    aria-invalid={invalidField === 'bv-cert-number' || undefined}
                    onChange={(e) => {
                      setCertificateNumber(e.target.value);
                      if (invalidField === 'bv-cert-number') setInvalidField(null);
                    }}
                    className={`${inputClass} ${invalidClass('bv-cert-number')}`}
                  />
                </label>
                <label className="block space-y-1.5 text-sm">
                  <span className="font-medium text-slate-700">Ngày cấp</span>
                  <input
                    id="bv-cert-date"
                    type="date"
                    value={certificateIssuedDate}
                    max={new Date().toISOString().slice(0, 10)}
                    aria-invalid={invalidField === 'bv-cert-date' || undefined}
                    onChange={(e) => {
                      setCertificateIssuedDate(e.target.value);
                      if (invalidField === 'bv-cert-date') setInvalidField(null);
                    }}
                    className={`${inputClass} ${invalidClass('bv-cert-date')}`}
                  />
                </label>
                <label className="block space-y-1.5 text-sm">
                  <span className="font-medium text-slate-700">Nơi cấp</span>
                  <input
                    id="bv-cert-by"
                    value={certificateIssuedBy}
                    maxLength={200}
                    placeholder="VD: Sở Xây dựng TP. Cần Thơ"
                    aria-invalid={invalidField === 'bv-cert-by' || undefined}
                    onChange={(e) => {
                      setCertificateIssuedBy(e.target.value);
                      if (invalidField === 'bv-cert-by') setInvalidField(null);
                    }}
                    className={`${inputClass} ${invalidClass('bv-cert-by')}`}
                  />
                </label>
              </div>
              <div className="sm:max-w-sm">
                <ImagePicker
                  id="bv-cert-file"
                  label="Ảnh chứng chỉ"
                  hint="Chụp toàn bộ mặt có số chứng chỉ và dấu"
                  file={certificate}
                  invalid={invalidField === 'bv-cert-file'}
                  onChange={(f) => {
                    setCertificate(f);
                    if (invalidField === 'bv-cert-file') setInvalidField(null);
                  }}
                />
              </div>
            </fieldset>
          ) : null}

          <label className="block space-y-1.5 text-sm">
            <span className="font-medium text-slate-700">Ghi chú (không bắt buộc)</span>
            <textarea
              value={note}
              maxLength={1000}
              rows={2}
              onChange={(e) => setNote(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-100"
            />
          </label>

          <p className="text-xs text-slate-500">
            Ảnh giấy tờ chỉ quản trị viên LANDIFY xem để xác thực, không hiển thị công khai. Khi hồ sơ được duyệt, vai
            trò người đăng của bạn chuyển thành <b>Môi giới</b> (áp dụng gói cước Môi giới). Ảnh png / jpg / webp, tối
            đa 8MB mỗi ảnh.
          </p>

          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
          >
            {submitting ? 'Đang gửi…' : 'Gửi hồ sơ'}
          </button>
        </form>
      ) : null}
    </div>
  );
}
