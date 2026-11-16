'use client';

import { useCallback, useEffect, useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import {
  fetchUploadStatistics,
  type UploadStatisticsPayload,
  type UploadStatsSummary,
} from '@/components/dashboard/upload-statistics/fetch-upload-statistics';

function nf(n: number) {
  return n.toLocaleString('vi-VN');
}

function formatGeneratedAt(iso: string) {
  try {
    return new Date(iso).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
  } catch {
    return iso;
  }
}

function toDateInputValue(value: Date) {
  const y = value.getFullYear();
  const m = String(value.getMonth() + 1).padStart(2, '0');
  const d = String(value.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getDefaultDateRange() {
  const now = new Date();
  const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
  return {
    fromDate: toDateInputValue(firstDay),
    toDate: toDateInputValue(now),
  };
}

function StatCard({
  title,
  value,
  hint,
  accent,
}: {
  title: string;
  value: string;
  hint?: string;
  accent: 'slate' | 'blue' | 'amber' | 'rose';
}) {
  const border =
    accent === 'blue'
      ? 'border-teal-200/80'
      : accent === 'amber'
        ? 'border-amber-200/80'
        : accent === 'rose'
          ? 'border-rose-200/80'
          : 'border-slate-200/80';
  return (
    <div className={`rounded-xl border bg-white p-4 shadow-sm ${border}`}>
      <p className="text-xs font-medium text-slate-500">{title}</p>
      <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900">{value}</p>
      {hint ? <p className="mt-1 text-xs text-slate-400">{hint}</p> : null}
    </div>
  );
}

function SummaryGrid({ summary, scopeLabel }: { summary: UploadStatsSummary; scopeLabel: string }) {
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Tổng file đã upload" value={nf(summary.totalUploads)} hint={scopeLabel} accent="blue" />
        <StatCard title="Upload trong kỳ" value={nf(summary.uploadsThisMonth)} hint="Theo khoảng ngày đã chọn" accent="slate" />
        <StatCard title="File đã xóa" value={nf(summary.deletedCount)} hint="Đã gỡ khỏi hệ thống" accent="rose" />
        <StatCard title="Thành viên có upload" value={nf(summary.uploadersCount)} hint="Đã từng tải lên ít nhất 1 file" accent="amber" />
      </div>
    </div>
  );
}

const PIE_COLORS = ['#2563eb', '#0ea5e9', '#14b8a6', '#22c55e', '#f59e0b', '#ef4444', '#8b5cf6'];

function UploadFormatPieChart({ summary }: { summary: UploadStatsSummary }) {
  const total = summary.formatBreakdown.reduce((acc, item) => acc + item.totalUploads, 0);
  const chartData = summary.formatBreakdown
    .filter((item) => item.totalUploads > 0)
    .map((item) => ({
      name: item.fileExt === 'unknown' ? 'Không rõ' : item.fileExt.toUpperCase(),
      value: item.totalUploads,
    }));

  if (!chartData.length || total === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-500 shadow-sm">
        Chưa có dữ liệu tỷ trọng định dạng file trong kỳ lọc.
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <h3 className="text-sm font-semibold text-slate-800">Tỷ trọng format upload</h3>
      <p className="mt-1 text-xs text-slate-500">Dựa theo số item trong bảng item_file_uploads theo kỳ lọc ngày.</p>
      <div className="mt-3 grid gap-4 md:grid-cols-[minmax(0,260px)_1fr]">
        <div className="h-52 w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={chartData} dataKey="value" nameKey="name" innerRadius={48} outerRadius={78} paddingAngle={2}>
                {chartData.map((item, idx) => (
                  <Cell key={`${item.name}-${idx}`} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip
                formatter={(value: number, _name, item) => {
                  const pct = total > 0 ? (Number(value) / total) * 100 : 0;
                  return [`${nf(Number(value))} (${pct.toFixed(1)}%)`, item?.payload?.name ?? 'Format'];
                }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="space-y-1.5 text-xs text-slate-700">
          {chartData.map((item, idx) => {
            const pct = total > 0 ? (item.value / total) * 100 : 0;
            return (
              <div key={item.name} className="flex items-center justify-between gap-3 rounded-md border border-slate-200 px-2.5 py-1.5">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }} />
                  <span className="truncate font-medium">{item.name}</span>
                </div>
                <span className="shrink-0 tabular-nums text-slate-600">
                  {nf(item.value)} ({pct.toFixed(1)}%)
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function MemberUploadPieChart({ summary }: { summary: UploadStatsSummary }) {
  const total = summary.memberUploadBreakdown.reduce((acc, item) => acc + item.totalUploads, 0);
  const chartData = summary.memberUploadBreakdown
    .filter((item) => item.totalUploads > 0)
    .map((item) => ({
      name: item.fullname,
      value: item.totalUploads,
    }));

  if (!chartData.length || total === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-500 shadow-sm">
        Chưa có dữ liệu tỷ trọng thành viên upload trong kỳ lọc.
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <h3 className="text-sm font-semibold text-slate-800">Tỷ trọng thành viên upload</h3>
      <p className="mt-1 text-xs text-slate-500">Dựa theo số file upload trong bảng file_uploads theo kỳ lọc ngày.</p>
      <div className="mt-3 grid gap-4 md:grid-cols-[minmax(0,260px)_1fr]">
        <div className="h-52 w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={chartData} dataKey="value" nameKey="name" innerRadius={48} outerRadius={78} paddingAngle={2}>
                {chartData.map((item, idx) => (
                  <Cell key={`${item.name}-${idx}`} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip
                formatter={(value: number, _name, item) => {
                  const pct = total > 0 ? (Number(value) / total) * 100 : 0;
                  return [`${nf(Number(value))} (${pct.toFixed(1)}%)`, item?.payload?.name ?? 'Thành viên'];
                }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="space-y-1.5 text-xs text-slate-700">
          {chartData.map((item, idx) => {
            const pct = total > 0 ? (item.value / total) * 100 : 0;
            return (
              <div key={item.name} className="flex items-center justify-between gap-3 rounded-md border border-slate-200 px-2.5 py-1.5">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }} />
                  <span className="truncate font-medium">{item.name}</span>
                </div>
                <span className="shrink-0 tabular-nums text-slate-600">
                  {nf(item.value)} ({pct.toFixed(1)}%)
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function MembersTable({ summary }: { summary: UploadStatsSummary }) {
  if (summary.members.length === 0) {
    return <p className="text-sm text-slate-500">Chưa có dữ liệu thành viên.</p>;
  }
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
      <table className="min-w-full text-left text-sm">
        <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
          <tr>
            <th className="px-4 py-3">Thành viên</th>
            <th className="px-4 py-3">Email</th>
            <th className="px-4 py-3 text-right">Tổng upload</th>
            <th className="px-4 py-3 text-right">Trong kỳ</th>
            <th className="px-4 py-3 text-right">Đã xóa</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {summary.members.map((m) => (
            <tr key={`${m.accountId}-${m.email}`} className="text-slate-800">
              <td className="px-4 py-3 font-medium">{m.fullname}</td>
              <td className="px-4 py-3 text-slate-600">{m.email || '—'}</td>
              <td className="px-4 py-3 text-right tabular-nums">{nf(m.totalUploads)}</td>
              <td className="px-4 py-3 text-right tabular-nums">{nf(m.uploadsThisMonth)}</td>
              <td className="px-4 py-3 text-right tabular-nums text-rose-700">{nf(m.deletedCount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SectionBlock({
  title,
  description,
  summary,
  compactCharts = false,
}: {
  title: string;
  description: string;
  summary: UploadStatsSummary;
  compactCharts?: boolean;
}) {
  return (
    <section className="space-y-4 rounded-2xl border border-slate-200/90 bg-slate-50/60 p-5 shadow-sm">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
        <p className="mt-1 text-sm text-slate-600">{description}</p>
      </div>
      <SummaryGrid summary={summary} scopeLabel={title} />
      <div className={compactCharts ? 'grid gap-4 xl:grid-cols-2' : 'space-y-4'}>
        <UploadFormatPieChart summary={summary} />
        <MemberUploadPieChart summary={summary} />
      </div>
      <div>
        <h3 className="mb-2 text-sm font-semibold text-slate-800">Chi tiết theo thành viên</h3>
        <MembersTable summary={summary} />
      </div>
    </section>
  );
}

export type UploadStatisticsClientProps = {
  viewerDisplayName: string;
  viewerEmail: string;
  showOrganizationSection: boolean;
  organizationTitle: string | null;
};

export function UploadStatisticsClient({
  viewerDisplayName,
  viewerEmail,
  showOrganizationSection,
  organizationTitle,
}: UploadStatisticsClientProps) {
  const defaultDateRange = getDefaultDateRange();
  const [fromDate, setFromDate] = useState(defaultDateRange.fromDate);
  const [toDate, setToDate] = useState(defaultDateRange.toDate);
  const [appliedFromDate, setAppliedFromDate] = useState(defaultDateRange.fromDate);
  const [appliedToDate, setAppliedToDate] = useState(defaultDateRange.toDate);
  const [data, setData] = useState<UploadStatisticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (appliedFromDate && appliedToDate && appliedFromDate > appliedToDate) {
      setError('Khoảng ngày không hợp lệ: "Từ ngày" phải nhỏ hơn hoặc bằng "Đến ngày".');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const payload = await fetchUploadStatistics({
        viewerDisplayName,
        viewerEmail,
        includeOrganization: showOrganizationSection,
        fromDate: appliedFromDate,
        toDate: appliedToDate,
      });
      setData(payload);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không tải được thống kê.');
    } finally {
      setLoading(false);
    }
  }, [appliedFromDate, appliedToDate, showOrganizationSection, viewerDisplayName, viewerEmail]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Thống kê upload</h1>
          <p className="mt-1 text-sm text-slate-600">
            Tổng quan số file tải lên theo phạm vi cá nhân
            {showOrganizationSection ? ' và tổ chức' : ''}.
          </p>
        </div>
        <div className="grid gap-2 sm:grid-cols-[minmax(140px,1fr)_minmax(140px,1fr)_auto] sm:items-end">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-600">Từ ngày</span>
            <input
              type="date"
              value={fromDate}
              onChange={(event) => setFromDate(event.target.value)}
              className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-700 outline-none focus:border-teal-300"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-600">Đến ngày</span>
            <input
              type="date"
              value={toDate}
              onChange={(event) => setToDate(event.target.value)}
              className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-700 outline-none focus:border-teal-300"
            />
          </label>
          <button
            type="button"
            onClick={() => {
              if (fromDate && toDate && fromDate > toDate) {
                setError('Khoảng ngày không hợp lệ: "Từ ngày" phải nhỏ hơn hoặc bằng "Đến ngày".');
                return;
              }
              setAppliedFromDate(fromDate);
              setAppliedToDate(toDate);
            }}
            disabled={loading}
            className="inline-flex h-9 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-800 shadow-sm hover:bg-slate-50 disabled:opacity-50"
          >
            {loading ? 'Đang tải…' : 'Áp dụng'}
          </button>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>
      ) : null}

      {loading && !data ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Đang tải thống kê…</div>
      ) : null}

      {data ? (
        <>
          <p className="text-xs text-slate-500">Cập nhật: {formatGeneratedAt(data.generatedAt)}</p>

          {!showOrganizationSection || !data.organization ? (
            <SectionBlock
              title="Phạm vi cá nhân"
              description="Các file do tài khoản của bạn tải lên theo kỳ lọc ngày."
              summary={data.individual}
            />
          ) : null}

          {showOrganizationSection && data.organization ? (
            <SectionBlock
              title={`Phạm vi tổ chức${organizationTitle ? ` — ${organizationTitle}` : ''}`}
              description="Tổng hợp trên toàn tổ chức và phân bổ theo từng thành viên."
              summary={data.organization}
              compactCharts
            />
          ) : null}

          {!showOrganizationSection ? (
            <p className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
              Thống kê theo tổ chức (tổng và từng thành viên) chỉ hiển thị với chủ tài khoản tổ chức hoặc quản trị / trưởng nhóm có quyền quản lý.
            </p>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
