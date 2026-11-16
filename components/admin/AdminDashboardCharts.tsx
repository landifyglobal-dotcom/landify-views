'use client';

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

type Point = { label: string; value: number };

export function AdminDashboardCharts({ usersByDay }: { usersByDay: Point[] }) {
  return (
    <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
      <h2 className="mb-1 text-[34px] font-extrabold uppercase tracking-tight text-slate-900">
        Biến động user đăng ký
      </h2>
      <p className="mb-4 text-xs text-slate-500">7 ngày gần nhất</p>
      <div className="h-[280px] w-full min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={usersByDay} margin={{ top: 8, right: 10, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="adminUsersFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#14b8a6" stopOpacity={0.32} />
                <stop offset="100%" stopColor="#14b8a6" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke="#94a3b8" />
            <YAxis tick={{ fontSize: 11 }} stroke="#94a3b8" width={44} />
            <Tooltip formatter={(v: number) => [v.toLocaleString('vi-VN'), 'người dùng']} />
            <Area
              type="monotone"
              dataKey="value"
              stroke="#0d9488"
              strokeWidth={1.8}
              fill="url(#adminUsersFill)"
              dot={{ r: 3, fill: '#ffffff', stroke: '#0d9488', strokeWidth: 1.6 }}
              activeDot={{ r: 4.2, fill: '#0d9488' }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
