'use client';

import {
  approveBrokerVerificationAction,
  rejectBrokerVerificationAction,
  revokeBrokerVerificationAction,
} from '@/app/actions/broker-verification.actions';
import { NotificationBanner } from '@/components/ui/NotificationToast';
import { cn } from '@/lib/cn';
import {
  BROKER_STATUS_LABEL,
  BROKER_STATUS_TONE,
  brokerLevelLabel,
  verificationTargetLabel,
  formatDateTime,
  kycFileUrl,
  type AdminBrokerDetail,
} from '@/lib/broker-verification';
import { useRouter } from 'next/navigation';
import { useMemo, useState, useTransition, type ReactNode } from 'react';

/** Lý do từ chối thường gặp — admin chọn nhanh, người dùng nhận đúng các mục cần sửa */
const REJECT_REASONS: Array<{ id: string; text: string; level?: 2; landlord?: boolean }> = [
  { id: 'id-blur', text: 'Ảnh CCCD mờ, lóa sáng hoặc bị cắt góc — chụp lại rõ nét, đủ 4 góc.' },
  { id: 'id-side', text: 'Thiếu hoặc nhầm mặt trước / mặt sau CCCD — tải đúng từng mặt.' },
  { id: 'id-name', text: 'Họ tên khai báo không khớp với họ tên trên CCCD — nhập đúng như trên thẻ.' },
  { id: 'id-number', text: 'Số CCCD khai báo không khớp với số trên ảnh — kiểm tra lại 12 chữ số.' },
  { id: 'id-expired', text: 'CCCD đã hết hạn hoặc không còn hiệu lực — dùng thẻ còn hạn.' },
  { id: 'id-owner', text: 'Giấy tờ không phải của chủ tài khoản — dùng CCCD của chính bạn.' },
  { id: 'cert-blur', text: 'Ảnh chứng chỉ hành nghề mờ hoặc thiếu thông tin — chụp lại toàn bộ chứng chỉ.', level: 2 },
  { id: 'cert-info', text: 'Số / ngày cấp / nơi cấp chứng chỉ không khớp với ảnh — nhập lại đúng thông tin.', level: 2 },
  { id: 'cert-invalid', text: 'Chứng chỉ không phải chứng chỉ hành nghề môi giới BĐS hoặc đã hết hiệu lực.', level: 2 },
  { id: 'prop-blur', text: 'Ảnh giấy tờ nhà / hợp đồng mờ hoặc thiếu thông tin — chụp lại rõ nét.', landlord: true },
  { id: 'prop-owner', text: 'Giấy tờ nhà không đứng tên bạn và không kèm hợp đồng / uỷ quyền cho thuê.', landlord: true },
  { id: 'prop-need', text: 'Cần bổ sung giấy tờ chứng minh quyền cho thuê (sổ hồng, hợp đồng thuê, giấy phép kinh doanh nhà trọ).', landlord: true },
];

const REASON_MAX = 1000;

/** So khớp tên không phân biệt dấu / hoa thường / khoảng trắng */
function normalizeName(s: string | null | undefined) {
  return String(s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function Field({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="font-medium text-slate-900">{value || '—'}</dd>
    </div>
  );
}

function KycImage({ label, fileKey }: { label: string; fileKey: string | null }) {
  const url = kycFileUrl(fileKey);
  return (
    <figure className="space-y-1">
      <figcaption className="flex items-center justify-between text-xs font-semibold text-slate-600">
        {label}
        {url ? (
          <a href={url} target="_blank" rel="noreferrer" className="font-medium text-teal-700 hover:underline">
            Mở ảnh gốc ↗
          </a>
        ) : null}
      </figcaption>
      {url ? (
        <a href={url} target="_blank" rel="noreferrer" title="Mở ảnh gốc để phóng to">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={url}
            alt={label}
            referrerPolicy="no-referrer"
            className="aspect-[1.6] w-full rounded-xl border border-slate-200 bg-slate-50 object-contain transition hover:border-teal-400"
          />
        </a>
      ) : (
        <div className="flex aspect-[1.6] items-center justify-center rounded-xl border border-dashed border-slate-300 text-xs text-slate-400">
          Không có ảnh
        </div>
      )}
    </figure>
  );
}

/** Dòng đối chiếu: thông tin khai ↔ dữ liệu hệ thống, kèm kết quả khớp / cần kiểm tra */
function CheckRow({ label, declared, system, ok }: { label: string; declared: ReactNode; system: ReactNode; ok: boolean | null }) {
  return (
    <tr className="align-top">
      <td className="py-1.5 pr-3 text-xs text-slate-500">{label}</td>
      <td className="py-1.5 pr-3 font-medium text-slate-900">{declared || '—'}</td>
      <td className="py-1.5 pr-3 text-slate-700">{system || '—'}</td>
      <td className="py-1.5 text-xs font-semibold">
        {ok === null ? (
          <span className="text-slate-400">Xem ảnh</span>
        ) : ok ? (
          <span className="text-emerald-700">✓ Khớp</span>
        ) : (
          <span className="text-amber-700">⚠ Cần kiểm tra</span>
        )}
      </td>
    </tr>
  );
}

export function AdminBrokerVerificationDetail({
  item,
  variant = 'page',
  onDone,
}: {
  item: AdminBrokerDetail;
  /** `modal` = trong modal kiểm tra ở trang danh sách (không tiêu đề lớn, xong thì gọi onDone) */
  variant?: 'page' | 'modal';
  onDone?: (message: string | null) => void;
}) {
  const router = useRouter();
  const [note, setNote] = useState('');
  const [reasonIds, setReasonIds] = useState<string[]>([]);
  const [reasonExtra, setReasonExtra] = useState('');
  const [revokeReason, setRevokeReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const isPending = item.status === 'PENDING';
  const canRevoke = item.account.brokerLevel > 0;
  const isModal = variant === 'modal';

  const isLandlord = item.targetRole === 'chu_nha';
  // "Chủ nhà" / "Môi giới" / "Môi giới chuyên nghiệp"
  const targetLabel = item.targetLabel || verificationTargetLabel(item.targetRole, item.requestedLevel);
  const reasons = REJECT_REASONS.filter((r) =>
    isLandlord ? !r.level : !r.landlord && (!r.level || r.level === item.requestedLevel),
  );

  // Nội dung lý do gửi người dùng: các mục đã chọn + hướng dẫn thêm
  const composedReason = useMemo(() => {
    const lines = reasons.filter((r) => reasonIds.includes(r.id)).map((r) => `• ${r.text}`);
    const extra = reasonExtra.trim();
    if (extra) lines.push(lines.length ? `Ghi chú thêm: ${extra}` : extra);
    return lines.join('\n');
  }, [reasons, reasonIds, reasonExtra]);
  const reasonTooLong = composedReason.length > REASON_MAX;

  const nameMatch = normalizeName(item.idFullName) === normalizeName(item.account.fullname);
  const rejectedBefore = item.history.filter((h) => h.status === 'REJECTED').length;

  const run = (fn: () => Promise<{ ok: boolean; error: string | null; message: string | null }>) => {
    setError(null);
    setMessage(null);
    start(async () => {
      const r = await fn();
      if (!r.ok) {
        setError(r.error);
        return;
      }
      setReasonIds([]);
      setReasonExtra('');
      setRevokeReason('');
      if (onDone) onDone(r.message);
      else {
        setMessage(r.message);
        router.refresh();
      }
    });
  };

  return (
    <div className="space-y-4">
      {!isModal ? (
        <header className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-semibold text-slate-900">
            Hồ sơ #{item.id} — {targetLabel}
          </h1>
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${BROKER_STATUS_TONE[item.status]}`}>
            {BROKER_STATUS_LABEL[item.status]}
          </span>
        </header>
      ) : null}

      <NotificationBanner tone="error" message={error} />
      <NotificationBanner tone="success" message={message} />

      {/* ---------- Đối chiếu nhanh ---------- */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Đối chiếu nhanh</h2>
          {rejectedBefore > 0 ? (
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
              Đã bị từ chối {rejectedBefore} lần trước
            </span>
          ) : null}
        </div>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-[11px] uppercase tracking-wide text-slate-400">
              <tr>
                <th className="pb-1 pr-3 font-semibold">Mục</th>
                <th className="pb-1 pr-3 font-semibold">Khai trong hồ sơ</th>
                <th className="pb-1 pr-3 font-semibold">Dữ liệu tài khoản</th>
                <th className="pb-1 font-semibold">Kết quả</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <CheckRow label="Họ tên" declared={item.idFullName} system={item.account.fullname} ok={nameMatch} />
              <CheckRow
                label="Số CCCD"
                declared={<span className="tabular-nums">{item.idNumber}</span>}
                system="So với ảnh CCCD bên dưới"
                ok={null}
              />
              {item.requestedLevel === 2 ? (
                <CheckRow
                  label="Chứng chỉ"
                  declared={
                    <>
                      {item.certificateNumber}
                      <span className="block text-xs font-normal text-slate-500">
                        {item.certificateIssuedDate || '—'} · {item.certificateIssuedBy || '—'}
                      </span>
                    </>
                  }
                  system="So với ảnh chứng chỉ bên dưới"
                  ok={null}
                />
              ) : null}
              <CheckRow
                label="Vai trò / cấp"
                declared={targetLabel}
                system={`${item.account.posterRole ?? '—'} · ${item.account.brokerLevelLabel}`}
                ok={isLandlord ? item.account.posterRole !== 'chu_nha' : item.requestedLevel > item.account.brokerLevel}
              />
            </tbody>
          </table>
        </div>
      </section>

      <section className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:grid-cols-3">
        <dl className="grid content-start gap-3 text-sm">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Tài khoản</h2>
          <Field label="Họ tên tài khoản" value={`${item.account.fullname ?? ''} (#${item.account.id})`} />
          <Field label="SĐT / Email" value={[item.account.phone, item.account.email].filter(Boolean).join(' · ')} />
          <Field label="Gửi lúc" value={formatDateTime(item.createdAt)} />
          {item.note ? <Field label="Ghi chú người nộp" value={item.note} /> : null}
          {item.reviewNote ? (
            <Field label="Ghi chú / lý do đã gửi" value={<span className="whitespace-pre-line">{item.reviewNote}</span>} />
          ) : null}
          {item.reviewedAt ? <Field label="Xử lý lúc" value={formatDateTime(item.reviewedAt)} /> : null}
        </dl>

        <div className="space-y-3 lg:col-span-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Căn cước công dân</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <KycImage label="Mặt trước" fileKey={item.idFrontKey} />
            <KycImage label="Mặt sau" fileKey={item.idBackKey} />
          </div>

          {isLandlord ? (
            <>
              <h2 className="pt-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Nhà trọ</h2>
              <dl className="grid gap-2 text-sm sm:grid-cols-2">
                <Field label="Địa chỉ nhà trọ" value={item.propertyAddress || '— (không khai)'} />
              </dl>
              {item.propertyDocKey ? (
                <div className="sm:max-w-md">
                  <KycImage label="Giấy tờ nhà / hợp đồng" fileKey={item.propertyDocKey} />
                </div>
              ) : (
                <p className="text-xs text-slate-500">Hồ sơ cũ không có giấy tờ đất / giấy chứng nhận kinh doanh — nên từ chối hoặc yêu cầu bổ sung.</p>
              )}
            </>
          ) : null}

          {!isLandlord && item.requestedLevel === 2 ? (
            <>
              <h2 className="pt-2 text-sm font-semibold uppercase tracking-wide text-slate-500">
                Chứng chỉ hành nghề môi giới BĐS
              </h2>
              <div className="sm:max-w-md">
                <KycImage label="Ảnh chứng chỉ" fileKey={item.certificateKey} />
              </div>
            </>
          ) : null}
        </div>
      </section>

      {isPending ? (
        <section className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-2">
          <div className="space-y-2">
            <h2 className="font-semibold text-slate-900">Duyệt</h2>
            <p className="text-xs text-slate-500">
              {isLandlord
                ? 'Tài khoản chuyển vai trò thành Chủ nhà; các tin Khách lẻ đã đăng đổi nhãn sang Chủ nhà.'
                : `Tài khoản lên “${brokerLevelLabel(item.requestedLevel)}”, vai trò chuyển thành Môi giới, tin tạm ẩn do chờ xác thực được hiện lại.`}
            </p>
            <input
              value={note}
              maxLength={1000}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ghi chú nội bộ (không bắt buộc)"
              className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-teal-600 focus:outline-none"
            />
            <button
              type="button"
              disabled={pending}
              onClick={() => run(() => approveBrokerVerificationAction(item.id, note))}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {pending ? 'Đang xử lý…' : 'Duyệt hồ sơ'}
            </button>
          </div>

          <div className="space-y-2">
            <h2 className="font-semibold text-slate-900">Từ chối — nêu rõ lý do</h2>
            <p className="text-xs text-slate-500">Người dùng nhận đúng nội dung này để sửa và nộp lại.</p>
            <div className="space-y-1.5">
              {reasons.map((r) => (
                <label key={r.id} className="flex cursor-pointer items-start gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={reasonIds.includes(r.id)}
                    onChange={(e) =>
                      setReasonIds((prev) => (e.target.checked ? [...prev, r.id] : prev.filter((x) => x !== r.id)))
                    }
                    className="mt-0.5 h-3.5 w-3.5 accent-rose-600"
                  />
                  <span>{r.text}</span>
                </label>
              ))}
            </div>
            <textarea
              value={reasonExtra}
              maxLength={REASON_MAX}
              rows={2}
              onChange={(e) => setReasonExtra(e.target.value)}
              placeholder="Hướng dẫn thêm cho người dùng (VD: ảnh mặt trước bị che số, cần chụp lại ngoài trời…)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-rose-500 focus:outline-none"
            />
            {composedReason ? (
              <div
                className={cn(
                  'rounded-lg border px-3 py-2 text-xs',
                  reasonTooLong ? 'border-rose-300 bg-rose-50 text-rose-800' : 'border-slate-200 bg-slate-50 text-slate-700',
                )}
              >
                <p className="mb-1 font-semibold text-slate-500">Người dùng sẽ nhận:</p>
                <p className="whitespace-pre-line">{composedReason}</p>
                {reasonTooLong ? (
                  <p className="mt-1 font-semibold">Quá {REASON_MAX} ký tự ({composedReason.length}) — rút gọn bớt.</p>
                ) : null}
              </div>
            ) : null}
            <button
              type="button"
              disabled={pending || !composedReason || reasonTooLong}
              onClick={() => {
                if (window.confirm('Từ chối hồ sơ và gửi lý do cho người dùng?')) {
                  run(() => rejectBrokerVerificationAction(item.id, composedReason));
                }
              }}
              className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
            >
              Từ chối & gửi lý do
            </button>
          </div>
        </section>
      ) : canRevoke ? (
        <section className="space-y-2 rounded-2xl border border-rose-200 bg-rose-50 p-4">
          <h2 className="font-semibold text-rose-900">Thu hồi xác thực</h2>
          <p className="text-xs text-rose-800">
            Dùng khi phát hiện giấy tờ không hợp lệ. Tài khoản về “Chưa xác thực” và mọi tin đang hiển thị bị tạm ẩn.
          </p>
          <textarea
            value={revokeReason}
            maxLength={REASON_MAX}
            rows={2}
            onChange={(e) => setRevokeReason(e.target.value)}
            placeholder="Lý do thu hồi (gửi cho người dùng)"
            className="w-full rounded-lg border border-rose-300 bg-white px-3 py-2 text-sm focus:outline-none"
          />
          <button
            type="button"
            disabled={pending || !revokeReason.trim()}
            onClick={() => {
              if (window.confirm('Thu hồi xác thực môi giới và tạm ẩn tin của tài khoản này?')) {
                run(() => revokeBrokerVerificationAction(item.accountId, revokeReason, item.id));
              }
            }}
            className="rounded-lg bg-rose-700 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-800 disabled:opacity-50"
          >
            Thu hồi xác thực
          </button>
        </section>
      ) : null}

      {item.history.length > 0 ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 text-sm">
          <h2 className="mb-2 font-semibold text-slate-900">Các lần nộp khác</h2>
          <ul className="divide-y divide-slate-100">
            {item.history.map((h) => (
              <li key={h.id} className="flex flex-wrap items-start gap-2 py-1.5">
                <a
                  href={`/admin/broker-verifications/${h.id}`}
                  {...(isModal ? { target: '_blank', rel: 'noreferrer' } : {})}
                  className="font-semibold text-teal-700 hover:underline"
                >
                  #{h.id}
                </a>
                <span>{verificationTargetLabel(h.targetRole, h.requestedLevel)}</span>
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${BROKER_STATUS_TONE[h.status]}`}>
                  {BROKER_STATUS_LABEL[h.status]}
                </span>
                <span className="text-xs text-slate-500">{formatDateTime(h.createdAt)}</span>
                {h.reviewNote ? (
                  <span className="w-full whitespace-pre-line pl-6 text-xs text-slate-600">{h.reviewNote}</span>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
