'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import type {
  PlanningDgnJob,
  PlanningDgnJobStatus,
  PlanningServiceStatus,
} from '@/lib/planning-types';

type JobsResult =
  | { success: true; data: PlanningDgnJob[] }
  | { success: false; error: string; status: number };

const STATUS_TABS: Array<{ value: string; label: string }> = [
  { value: '', label: 'Tất cả' },
  { value: 'running', label: 'Đang chạy' },
  { value: 'queued', label: 'Chờ' },
  { value: 'done', label: 'Xong' },
  { value: 'failed', label: 'Lỗi' },
];

const STATUS_STYLE: Record<PlanningDgnJobStatus, { label: string; cls: string }> = {
  queued: { label: 'Chờ', cls: 'bg-slate-100 text-slate-700' },
  running: { label: 'Đang chạy', cls: 'bg-sky-100 text-sky-800' },
  done: { label: 'Xong', cls: 'bg-emerald-100 text-emerald-800' },
  failed: { label: 'Lỗi', cls: 'bg-rose-100 text-rose-800' },
};

const card =
  'rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_2px_12px_rgba(15,23,42,0.04)] sm:p-5';

function formatBytes(n: number) {
  if (!Number.isFinite(n) || n <= 0) return '—';
  const units = ['B', 'KB', 'MB', 'GB'];
  let v = n;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i += 1;
  }
  return `${v >= 100 || i === 0 ? Math.round(v) : v.toFixed(1)} ${units[i]}`;
}

function formatTime(iso: string | null | undefined) {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5">
      <p className="text-[11px] font-semibold tracking-wide text-slate-400 uppercase">{label}</p>
      <p className="mt-0.5 text-lg font-semibold text-slate-900 tabular-nums">{value}</p>
      {hint ? <p className="text-xs text-slate-500">{hint}</p> : null}
    </div>
  );
}

export function AdminPlanningPanel({
  service,
  jobs,
  status,
}: {
  service: PlanningServiceStatus;
  jobs: JobsResult;
  status: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Dữ liệu quy hoạch</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Cấu hình upload DGN và các job chuyển file DGN thành dữ liệu quy hoạch.
          </p>
        </div>
        <button
          type="button"
          disabled={pending}
          onClick={() => startTransition(() => router.refresh())}
          className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
        >
          {pending ? 'Đang tải…' : '↻ Làm mới'}
        </button>
      </header>

      <section className={card}>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-semibold text-slate-900">Dịch vụ quy hoạch</h2>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              service.online ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${service.online ? 'bg-emerald-500' : 'bg-rose-500'}`}
            />
            {service.online ? 'Đang hoạt động' : 'Không kết nối được'}
          </span>
        </div>

        {!service.online ? (
          <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800">
            {service.error ?? 'Không kết nối được dịch vụ quy hoạch.'}
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Stat
              label="Upload DGN"
              value={service.dgn ? (service.dgn.enabled ? 'Bật' : 'Tắt') : '—'}
              hint={service.dgn ? `Tối đa ${formatBytes(service.dgn.maxBytes)} · ${service.dgn.accept.join(', ')}` : undefined}
            />
            <Stat
              label="Thư mục lưu"
              value={service.dgn?.defaultFolder ?? '—'}
              hint={service.dgn ? `Cho phép: ${service.dgn.folders.join(', ')}` : undefined}
            />
            <Stat
              label="Level mặc định"
              value={service.dgn?.levels ?? '—'}
              hint={service.dgn ? `Thứ tự chồng lớp: ${service.dgn.levelOrder}` : undefined}
            />
            <Stat label="KTT mặc định" value={service.dgn?.ktt ?? '—'} />
          </div>
        )}
      </section>

      <section className={card}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-slate-900">Job upload DGN</h2>
          <nav className="flex flex-wrap gap-1" aria-label="Lọc trạng thái">
            {STATUS_TABS.map((t) => {
              const active = t.value === status;
              return (
                <Link
                  key={t.value || 'all'}
                  href={t.value ? `/admin/planning?status=${t.value}` : '/admin/planning'}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    active ? 'bg-[#115E59] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {t.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {!jobs.success ? (
          <div className="rounded-xl bg-amber-50 px-3 py-3 text-sm text-amber-900">
            <p className="font-semibold">Chưa lấy được danh sách job</p>
            <p className="mt-0.5">{jobs.error}</p>
            {jobs.status === 401 ? (
              <p className="mt-1 text-xs text-amber-800">
                Dịch vụ quy hoạch đang yêu cầu xác thực. Landify gọi dịch vụ này như dịch vụ ngoài, không gửi token —
                cần đặt UPLOAD_AUTH_MODE=off ở dịch vụ rồi khởi động lại.
              </p>
            ) : null}
          </div>
        ) : jobs.data.length === 0 ? (
          <p className="rounded-xl bg-slate-50 px-3 py-6 text-center text-sm text-slate-500">
            Chưa có job nào{status ? ' ở trạng thái này' : ''}.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-semibold tracking-wide text-slate-400 uppercase">
                  <th className="py-2 pr-3">File</th>
                  <th className="py-2 pr-3">Trạng thái</th>
                  <th className="py-2 pr-3">Bước</th>
                  <th className="py-2 pr-3 text-right">Dung lượng</th>
                  <th className="py-2 pr-3 text-right">Vùng</th>
                  <th className="py-2">Tạo lúc</th>
                </tr>
              </thead>
              <tbody>
                {jobs.data.map((j) => {
                  const st = STATUS_STYLE[j.status] ?? STATUS_STYLE.queued;
                  return (
                    <tr key={j.id} className="border-b border-slate-50 align-top last:border-0">
                      <td className="py-2.5 pr-3">
                        <p className="max-w-[260px] truncate font-medium text-slate-900" title={j.filename}>
                          {j.filename}
                        </p>
                        <p className="text-xs text-slate-500">
                          {j.folder}
                          {j.planningId ? ` · quy hoạch #${j.planningId}` : ''}
                        </p>
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${st.cls}`}>
                          {st.label}
                        </span>
                        {j.status === 'failed' && j.error?.message ? (
                          <p className="mt-1 max-w-[240px] text-xs text-rose-700">{j.error.message}</p>
                        ) : null}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-600">
                        {j.status === 'failed' && j.failedStage ? `Lỗi ở: ${j.failedStage}` : j.stage || '—'}
                      </td>
                      <td className="py-2.5 pr-3 text-right tabular-nums text-slate-600">
                        {formatBytes(j.size)}
                      </td>
                      <td className="py-2.5 pr-3 text-right tabular-nums text-slate-600">
                        {j.extract ? j.extract.count.toLocaleString('vi-VN') : '—'}
                      </td>
                      <td className="py-2.5 whitespace-nowrap text-slate-600">{formatTime(j.createdAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
