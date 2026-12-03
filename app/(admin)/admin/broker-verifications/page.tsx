import {
  getAdminBrokerVerificationStatsAction,
  getAdminBrokerVerificationsAction,
} from '@/app/actions/broker-verification.actions';
import { BrokerVerificationStats } from '@/components/admin/BrokerVerificationStats';
import { AdminBrokerVerificationModal } from '@/components/admin/AdminBrokerVerificationModal';
import { NotificationBanner } from '@/components/ui/NotificationToast';
import {
  BROKER_STATUS_LABEL,
  BROKER_STATUS_TONE,
  brokerLevelLabel,
  verificationTargetLabel,
  formatDateTime,
  type BrokerVerificationStatus,
} from '@/lib/broker-verification';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

const TABS: Array<{ value: string; label: string }> = [
  { value: 'PENDING', label: 'Chờ duyệt' },
  { value: 'APPROVED', label: 'Đã duyệt' },
  { value: 'REJECTED', label: 'Từ chối' },
  { value: '', label: 'Tất cả' },
];

export default async function AdminBrokerVerificationsPage({
  searchParams,
}: {
  searchParams: { status?: string; q?: string; page?: string; from?: string; to?: string; role?: string };
}) {
  const status = searchParams.status ?? 'PENDING';
  const q = (searchParams.q || '').trim();
  // Lọc theo vai trò xin xác thực: chu_nha | moi_gioi | '' (tất cả)
  const role = searchParams.role === 'chu_nha' || searchParams.role === 'moi_gioi' ? searchParams.role : '';
  const page = Math.max(1, Number(searchParams.page) || 1);
  // Khoảng thống kê (ISO); không có → API mặc định 7 ngày gần nhất
  const isoParam = (v?: string) => {
    if (!v) return '';
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? '' : d.toISOString();
  };
  const from = isoParam(searchParams.from);
  const to = isoParam(searchParams.to);
  const range = { ...(from ? { from } : {}), ...(to ? { to } : {}), ...(role ? { role } : {}) };
  const [data, statsRes] = await Promise.all([
    getAdminBrokerVerificationsAction({ status, q, page, targetRole: role || undefined }),
    getAdminBrokerVerificationStatsAction({ from, to }),
  ]);
  const pages = Math.max(1, Math.ceil(data.total / data.limit));
  const href = (p: Record<string, string | number>) => {
    const sp = new URLSearchParams({ status, ...(q ? { q } : {}), ...range });
    for (const [k, v] of Object.entries(p)) sp.set(k, String(v));
    return `/admin/broker-verifications?${sp.toString()}`;
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Xác thực Chủ nhà / Môi giới</h1>
        <p className="text-sm text-slate-600">
          Đối chiếu ảnh CCCD / giấy tờ nhà / chứng chỉ hành nghề với thông tin khai. Duyệt xong, tài khoản chuyển sang vai
          trò đã xin (Chủ nhà hoặc Môi giới), tin Khách lẻ cũ đổi nhãn theo; tin môi giới tạm ẩn do chờ xác thực tự hiện lại.
        </p>
      </div>

      <BrokerVerificationStats stats={statsRes.stats} error={statsRes.error} from={from} to={to} status={status} q={q} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav className="flex flex-wrap gap-1">
          {TABS.map((t) => (
            <Link
              key={t.value || 'all'}
              href={`/admin/broker-verifications?${new URLSearchParams({ status: t.value, ...(q ? { q } : {}), ...range }).toString()}`}
              className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${
                status === t.value ? 'bg-teal-700 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50'
              }`}
            >
              {t.label}
            </Link>
          ))}
        </nav>
        <nav className="flex flex-wrap gap-1" aria-label="Lọc theo vai trò">
          {(
            [
              ['', 'Tất cả vai trò'],
              ['chu_nha', 'Chủ nhà'],
              ['moi_gioi', 'Môi giới'],
            ] as const
          ).map(([value, label]) => {
            const sp = new URLSearchParams({ status, ...(q ? { q } : {}), ...(from ? { from } : {}), ...(to ? { to } : {}) });
            if (value) sp.set('role', value);
            return (
              <Link
                key={value || 'all-roles'}
                href={`/admin/broker-verifications?${sp.toString()}`}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                  role === value ? 'bg-slate-800 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
                }`}
              >
                {label}
              </Link>
            );
          })}
        </nav>
        <form className="flex gap-2" action="/admin/broker-verifications">
          <input type="hidden" name="status" value={status} />
          {role ? <input type="hidden" name="role" value={role} /> : null}
          {from ? <input type="hidden" name="from" value={from} /> : null}
          {to ? <input type="hidden" name="to" value={to} /> : null}
          <input
            name="q"
            defaultValue={q}
            placeholder="Tên, số CCCD, SĐT, email, ID"
            className="h-9 w-64 rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-teal-600 focus:outline-none"
          />
          <button className="rounded-lg bg-slate-800 px-3 text-sm font-semibold text-white">Tìm</button>
        </form>
      </div>

      <NotificationBanner tone="error" message={data.error} />

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-3 py-2">#</th>
              <th className="px-3 py-2">Tài khoản</th>
              <th className="px-3 py-2">Họ tên CCCD</th>
              <th className="px-3 py-2">Đăng ký</th>
              <th className="px-3 py-2">Cấp hiện tại</th>
              <th className="px-3 py-2">Trạng thái</th>
              <th className="px-3 py-2">Gửi lúc</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.items.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-3 py-8 text-center text-slate-500">
                  Không có hồ sơ.
                </td>
              </tr>
            ) : (
              data.items.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="px-3 py-2 tabular-nums text-slate-500">{r.id}</td>
                  <td className="px-3 py-2">
                    <div className="font-medium text-slate-900">{r.accountName || `#${r.accountId}`}</div>
                    <div className="text-xs text-slate-500">{[r.accountPhone, r.accountEmail].filter(Boolean).join(' · ')}</div>
                  </td>
                  <td className="px-3 py-2">{r.idFullName}</td>
                  <td className="px-3 py-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                        r.targetRole === 'chu_nha' ? 'bg-amber-100 text-amber-800' : 'bg-indigo-50 text-indigo-700'
                      }`}
                    >
                      {verificationTargetLabel(r.targetRole, r.requestedLevel)}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-xs">{brokerLevelLabel(r.brokerLevel)}</td>
                  <td className="px-3 py-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${BROKER_STATUS_TONE[r.status as BrokerVerificationStatus] ?? ''}`}
                    >
                      {BROKER_STATUS_LABEL[r.status as BrokerVerificationStatus] ?? r.status}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-xs text-slate-500">{formatDateTime(r.createdAt)}</td>
                  <td className="px-3 py-2 text-right">
                    <AdminBrokerVerificationModal id={r.id} status={r.status} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {pages > 1 ? (
        <div className="flex items-center justify-end gap-2 text-sm">
          {page > 1 ? (
            <Link href={href({ page: page - 1 })} className="rounded-lg px-3 py-1 ring-1 ring-slate-200 hover:bg-slate-50">
              ← Trước
            </Link>
          ) : null}
          <span className="text-slate-500">
            Trang {page}/{pages} · {data.total} hồ sơ
          </span>
          {page < pages ? (
            <Link href={href({ page: page + 1 })} className="rounded-lg px-3 py-1 ring-1 ring-slate-200 hover:bg-slate-50">
              Sau →
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
