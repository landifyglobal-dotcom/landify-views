import {
  BROKER_STATUS_LABEL,
  BROKER_STATUS_TONE,
  formatDateTime,
  lockedVerifyRole,
  verificationTargetLabel,
  type MyBrokerStatus,
} from '@/lib/broker-verification';

/** Quyền lợi theo vai trò — khớp logic hiện có (nhãn tin, cơ sở nhiều khu, gói cước, hồ sơ công khai) */
const ROLE_BENEFITS: Record<'chu_nha' | 'moi_gioi', string[]> = {
  chu_nha: [
    'Tin đăng hiển thị nhãn “Chủ nhà”.',
    'Đăng cơ sở nhiều khu (A, B, C…), quản lý phòng trống / có người ở.',
    'Dùng các gói đăng tin dành cho Chủ nhà.',
  ],
  moi_gioi: [
    'Tin đăng hiển thị nhãn “Môi giới” và được hiển thị công khai.',
    'Đăng cơ sở nhiều khu (A, B, C…).',
    'Có trang hồ sơ công khai môi giới; dùng các gói đăng tin dành cho Môi giới.',
  ],
};

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-slate-100 py-1.5 last:border-b-0">
      <dt className="shrink-0 text-[12.5px] text-slate-500">{label}</dt>
      <dd className="min-w-0 text-right text-[13px] font-medium text-slate-800">{value}</dd>
    </div>
  );
}

/**
 * Nội dung "Thông tin vai trò" — vai trò đã xác thực (Chủ nhà HOẶC Môi giới), ngày xác thực,
 * hồ sơ đã duyệt (họ tên, CCCD đã che, địa chỉ nhà / chứng chỉ), quyền lợi, hồ sơ nâng cấp đang chờ.
 */
export function RoleInfoContent({ status }: { status: MyBrokerStatus }) {
  const role = lockedVerifyRole(status);
  if (!role) {
    return (
      <p className="text-sm text-slate-600">
        Tài khoản đang ở vai trò <b>Khách lẻ</b> (chưa xác thực Chủ nhà / Môi giới).
      </p>
    );
  }
  const roleLabel = role === 'chu_nha' ? 'Chủ nhà' : status.brokerLevelLabel || 'Môi giới';
  const verifiedAt = role === 'chu_nha' ? status.landlordVerifiedAt : status.brokerVerifiedAt;
  const approved = status.approved && (status.approved.targetRole ?? 'moi_gioi') === role ? status.approved : null;
  const pending = status.hasPending && status.latest?.status === 'PENDING' ? status.latest : null;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3">
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M12 3.5 5 6.5v5c0 4.4 3 7.9 7 9 4-1.1 7-4.6 7-9v-5l-7-3Z" strokeLinejoin="round" />
            <path d="m9 12 2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        <div className="min-w-0">
          <p className="text-[15px] font-bold text-emerald-900">{roleLabel}</p>
          <p className="text-[12px] text-emerald-800">
            Đã xác thực{verifiedAt ? ` · ${formatDateTime(verifiedAt)}` : ''}
          </p>
        </div>
      </div>

      <section>
        <h3 className="pb-1 text-[11px] font-bold tracking-[0.12em] text-slate-400 uppercase">Hồ sơ đã duyệt</h3>
        {approved ? (
          <dl className="rounded-xl border border-slate-200 px-3">
            <Row label="Họ tên (CCCD)" value={approved.idFullName} />
            <Row label="Số CCCD" value={<span className="tabular-nums">{approved.idNumberMasked}</span>} />
            {role === 'chu_nha' ? (
              <Row label="Địa chỉ nhà trọ" value={approved.propertyAddress || '—'} />
            ) : approved.certificateNumber ? (
              <>
                <Row label="Chứng chỉ hành nghề" value={approved.certificateNumber} />
                <Row label="Nơi cấp" value={approved.certificateIssuedBy || '—'} />
              </>
            ) : null}
            <Row label="Duyệt lúc" value={formatDateTime(approved.reviewedAt)} />
          </dl>
        ) : (
          <p className="rounded-xl border border-slate-200 px-3 py-2 text-[12.5px] text-slate-500">
            Vai trò được gán trước khi có quy trình xác thực — không có hồ sơ kèm theo.
          </p>
        )}
      </section>

      <section>
        <h3 className="pb-1 text-[11px] font-bold tracking-[0.12em] text-slate-400 uppercase">Quyền lợi</h3>
        <ul className="space-y-1 text-[13px] text-slate-700">
          {ROLE_BENEFITS[role].map((b) => (
            <li key={b} className="flex gap-2">
              <span className="text-emerald-600">✓</span>
              {b}
            </li>
          ))}
        </ul>
      </section>

      {pending ? (
        <section className="rounded-xl border border-amber-200 bg-amber-50/60 px-3 py-2">
          <p className="flex flex-wrap items-center gap-2 text-[12.5px] text-slate-700">
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${BROKER_STATUS_TONE.PENDING}`}>
              {BROKER_STATUS_LABEL.PENDING}
            </span>
            Hồ sơ {verificationTargetLabel(pending.targetRole, pending.requestedLevel)} nộp lúc{' '}
            {formatDateTime(pending.createdAt)}
          </p>
        </section>
      ) : null}

      <p className="text-[12px] leading-relaxed text-slate-500">
        Mỗi tài khoản chỉ được xác thực <b>một vai trò</b> — Chủ nhà hoặc Môi giới. Cần đổi vai trò, vui lòng liên hệ
        quản trị viên.
      </p>
    </div>
  );
}
