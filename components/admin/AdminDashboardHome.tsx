import { SCRAPED_LISTINGS_ENABLED } from '@/lib/admin-features';
import { formatBytes } from '@/lib/format-bytes';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { AdminDashboardCharts } from '@/components/admin/AdminDashboardCharts';
import { AdminListingEngagementPanel } from '@/components/admin/AdminListingEngagementPanel';
import type { AdminListingEngagementStats } from '@/app/actions/admin-listings.actions';

function StatCard({
  title,
  value,
  sub,
  borderClass,
  icon,
}: {
  title: string;
  value: string;
  sub?: string;
  borderClass: string;
  icon: ReactNode;
}) {
  return (
    <div className={`relative rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm ${borderClass}`}>
      <div className="flex items-center justify-between gap-4">
        <div className="flex-1">
          <p className="text-[15px] font-semibold text-slate-800">{title}</p>
          <p className="mt-2 text-[38px] font-bold leading-none tabular-nums text-slate-900">{value}</p>
          {sub ? <p className="mt-2 text-xs text-slate-500">{sub}</p> : null}
        </div>
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-slate-50 text-slate-500">
          {icon}
        </div>
      </div>
    </div>
  );
}

export function AdminDashboardHome({
  data,
  engagementStats,
  engagementError,
}: {
  data: {
    totalUsers: number;
    newUsers7Days: number;
    activeUsers: number;
    totalUploadBytes: number;
    totalUploadFiles: number;
    usersByDay: { label: string; value: number }[];
  };
  engagementStats: AdminListingEngagementStats;
  engagementError?: string | null;
}) {
  return (
    <section className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Admin Dashboard</h1>
        <p className="mt-1 text-sm text-slate-600">
          Tổng quan người dùng, tin đăng và dung lượng upload hệ thống.
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          title="Tổng số người dùng"
          value={data.totalUsers.toLocaleString('vi-VN')}
          sub={`${data.activeUsers.toLocaleString('vi-VN')} ACTIVE`}
          borderClass="border-l-4 border-l-teal-700"
          icon={
            <svg className="h-8 w-8 text-teal-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
          }
        />
        <StatCard
          title="Đăng ký mới 7 ngày"
          value={data.newUsers7Days.toLocaleString('vi-VN')}
          sub="lọc newWithinDays=7"
          borderClass="border-l-4 border-l-emerald-500"
          icon={
            <svg className="h-8 w-8 text-emerald-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M12 5v14M5 12h14" />
              <path d="M21 12a9 9 0 1 1-9-9" />
            </svg>
          }
        />
        <StatCard
          title="Tổng dung lượng upload"
          value={formatBytes(data.totalUploadBytes)}
          sub={`${data.totalUploadFiles.toLocaleString('vi-VN')} file`}
          borderClass="border-l-4 border-l-teal-500"
          icon={
            <svg className="h-8 w-8 text-cyan-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M20 16.5a4.5 4.5 0 0 0-1.28-8.81A6 6 0 1 0 4 13.5" />
              <path d="M12 12v8" />
              <path d="m8.5 15.5 3.5-3.5 3.5 3.5" />
            </svg>
          }
        />
      </div>

      {engagementError ? (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          {engagementError}
        </p>
      ) : null}

      <AdminListingEngagementPanel
        stats={engagementStats}
        variant="compact"
        showLinkToFull
      />

      <AdminDashboardCharts usersByDay={data.usersByDay} />

      <div className="flex flex-wrap gap-3 text-sm">
        <Link href="/admin/listing-stats" className="rounded-lg border border-slate-300 bg-white px-3 py-2 hover:bg-slate-50">
          Đi tới thống kê tin đăng
        </Link>
        <Link href="/admin/users" className="rounded-lg border border-slate-300 bg-white px-3 py-2 hover:bg-slate-50">
          Đi tới quản lý user
        </Link>
        <Link href="/admin/listing-users" className="rounded-lg border border-slate-300 bg-white px-3 py-2 hover:bg-slate-50">
          Đi tới user đăng tin
        </Link>
        <Link href="/admin/listings" className="rounded-lg border border-slate-300 bg-white px-3 py-2 hover:bg-slate-50">
          Tin đăng người dùng
        </Link>
        {SCRAPED_LISTINGS_ENABLED ? (
          <Link
            href="/admin/listings-scraped"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 hover:bg-slate-50"
          >
            Tin thu thập (cào)
          </Link>
        ) : null}
        <Link href="/admin/reports" className="rounded-lg border border-slate-300 bg-white px-3 py-2 hover:bg-slate-50">
          Đi tới báo cáo từ người dùng
        </Link>
        <Link href="/admin/nearby-places" className="rounded-lg border border-slate-300 bg-white px-3 py-2 hover:bg-slate-50">
          Đi tới địa điểm lân cận
        </Link>
        <Link href="/admin/road-names" className="rounded-lg border border-slate-300 bg-white px-3 py-2 hover:bg-slate-50">
          Đi tới tên đường / hẻm
        </Link>
        <Link href="/admin/amenities" className="rounded-lg border border-slate-300 bg-white px-3 py-2 hover:bg-slate-50">
          Đi tới tiện ích trọ
        </Link>
        <Link href="/admin/room-types" className="rounded-lg border border-slate-300 bg-white px-3 py-2 hover:bg-slate-50">
          Đi tới loại phòng
        </Link>
        <Link href="/admin/settings" className="rounded-lg border border-slate-300 bg-white px-3 py-2 hover:bg-slate-50">
          Đi tới cấu hình hệ thống
        </Link>
      </div>
    </section>
  );
}
