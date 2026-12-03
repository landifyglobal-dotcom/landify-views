'use server';

import { nestJson } from '@/lib/server/nest-json';

const ADMIN_STATS_ONLY = 'Chỉ tài khoản ADMIN / MANAGER được xem thống kê người dùng.';

export type RegistrationBreakdown = Array<{ key: string; count: number }>;

export type RegistrationStats = {
  from: string;
  to: string;
  bucket: 'day' | 'month';
  totals: {
    newUsers: number;
    /** Số đăng ký kỳ liền trước cùng độ dài — so sánh tăng / giảm */
    previousNewUsers: number;
    allTimeUsers: number;
    verified: number;
    active: number;
    /** Đã chọn vai trò đăng tin (khác "Khách") */
    posters: number;
    /** Đã nạp LAND thành công ít nhất 1 lần */
    paid: number;
  };
  /** `bucket` = YYYY-MM-DD (đầu ngày / đầu tháng, giờ VN) */
  series: Array<{ bucket: string; count: number; verified: number }>;
  byProvider: RegistrationBreakdown;
  byAccountType: RegistrationBreakdown;
  byPosterRole: RegistrationBreakdown;
  byStatus: RegistrationBreakdown;
  recent: Array<{
    id: number;
    fullname: string | null;
    email: string | null;
    phone: string | null;
    status: string;
    authProvider: string;
    accountType: string;
    posterRole: string;
    verified: boolean;
    paid: boolean;
    createdAt: string | null;
  }>;
};

const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const str = (v: unknown) => (v == null ? '' : String(v));
const strOrNull = (v: unknown) => (v == null || v === '' ? null : String(v));
const rows = (v: unknown) => (Array.isArray(v) ? (v as Array<Record<string, unknown>>) : []);
const breakdown = (v: unknown): RegistrationBreakdown => rows(v).map((r) => ({ key: str(r.key), count: num(r.count) }));

/** Thống kê người đăng ký; không truyền from/to → 30 ngày gần nhất (mặc định của API). */
export async function getAdminRegistrationStatsAction(range: {
  from?: string;
  to?: string;
}): Promise<{ stats: RegistrationStats | null; forbidden: boolean; error: string | null }> {
  const qs = new URLSearchParams();
  if (range.from) qs.set('from', range.from);
  if (range.to) qs.set('to', range.to);
  const result = await nestJson<Record<string, unknown>>(
    `/account/admin/users/registration-stats${qs.toString() ? `?${qs.toString()}` : ''}`,
    { forbiddenMessage: ADMIN_STATS_ONLY },
  );
  if (!result.ok) return { stats: null, forbidden: result.status === 403, error: result.error };
  const d = result.data ?? {};
  const t = (d.totals ?? {}) as Record<string, unknown>;
  return {
    forbidden: false,
    error: null,
    stats: {
      from: str(d.from),
      to: str(d.to),
      bucket: d.bucket === 'month' ? 'month' : 'day',
      totals: {
        newUsers: num(t.newUsers),
        previousNewUsers: num(t.previousNewUsers),
        allTimeUsers: num(t.allTimeUsers),
        verified: num(t.verified),
        active: num(t.active),
        posters: num(t.posters),
        paid: num(t.paid),
      },
      series: rows(d.series).map((r) => ({ bucket: str(r.bucket), count: num(r.count), verified: num(r.verified) })),
      byProvider: breakdown(d.byProvider),
      byAccountType: breakdown(d.byAccountType),
      byPosterRole: breakdown(d.byPosterRole),
      byStatus: breakdown(d.byStatus),
      recent: rows(d.recent).map((r) => ({
        id: num(r.id),
        fullname: strOrNull(r.fullname),
        email: strOrNull(r.email),
        phone: strOrNull(r.phone),
        status: str(r.status),
        authProvider: str(r.authProvider),
        accountType: str(r.accountType),
        posterRole: str(r.posterRole),
        verified: r.verified === true,
        paid: r.paid === true,
        createdAt: strOrNull(r.createdAt),
      })),
    },
  };
}

// ---------- Khách truy cập (không đăng nhập) ----------

export type VisitorDeviceType = 'mobile' | 'tablet' | 'desktop';

export type VisitorStats = {
  /** YYYY-MM-DD theo giờ VN, gồm cả 2 đầu */
  fromDay: string;
  toDay: string;
  days: number;
  previous: { fromDay: string; toDay: string };
  totals: {
    /** Lượt khách: mỗi thiết bị tính 1 lần / ngày */
    visitors: number;
    /** Thiết bị ghé lần đầu */
    newVisitors: number;
    returningVisitors: number;
    previousVisitors: number;
    previousNewVisitors: number;
    avgPerDay: number;
    /** Số thiết bị khách đang lưu (mọi thời điểm, trừ thiết bị đã quá hạn lưu) */
    allTimeDevices: number;
  };
  today: { visitors: number; newVisitors: number };
  series: Array<{ day: string; visitors: number; newVisitors: number }>;
  byDeviceType: Array<{ key: VisitorDeviceType; visitors: number; newVisitors: number }>;
  byOs: Array<{ key: string; devices: number; newDevices: number }>;
  byBrowser: Array<{ key: string; devices: number; newDevices: number }>;
};

/** Thống kê khách truy cập; không truyền from/to → 30 ngày gần nhất. */
export async function getAdminVisitorStatsAction(range: {
  from?: string;
  to?: string;
}): Promise<{ stats: VisitorStats | null; forbidden: boolean; error: string | null }> {
  const qs = new URLSearchParams();
  if (range.from) qs.set('from', range.from);
  if (range.to) qs.set('to', range.to);
  const result = await nestJson<Record<string, unknown>>(
    `/admin/stats/visitors${qs.toString() ? `?${qs.toString()}` : ''}`,
    { forbiddenMessage: ADMIN_STATS_ONLY },
  );
  if (!result.ok) return { stats: null, forbidden: result.status === 403, error: result.error };
  const d = result.data ?? {};
  const t = (d.totals ?? {}) as Record<string, unknown>;
  const today = (d.today ?? {}) as Record<string, unknown>;
  const prev = (d.previous ?? {}) as Record<string, unknown>;
  const deviceTypes: VisitorDeviceType[] = ['mobile', 'tablet', 'desktop'];
  const byType = new Map(rows(d.byDeviceType).map((r) => [str(r.key), r]));
  const devices = (v: unknown) =>
    rows(v).map((r) => ({ key: str(r.key) || 'Khác', devices: num(r.devices), newDevices: num(r.newDevices) }));
  return {
    forbidden: false,
    error: null,
    stats: {
      fromDay: str(d.fromDay),
      toDay: str(d.toDay),
      days: num(d.days),
      previous: { fromDay: str(prev.fromDay), toDay: str(prev.toDay) },
      totals: {
        visitors: num(t.visitors),
        newVisitors: num(t.newVisitors),
        returningVisitors: num(t.returningVisitors),
        previousVisitors: num(t.previousVisitors),
        previousNewVisitors: num(t.previousNewVisitors),
        avgPerDay: num(t.avgPerDay),
        allTimeDevices: num(t.allTimeDevices),
      },
      today: { visitors: num(today.visitors), newVisitors: num(today.newVisitors) },
      series: rows(d.series).map((r) => ({
        day: str(r.day),
        visitors: num(r.visitors),
        newVisitors: num(r.newVisitors),
      })),
      byDeviceType: deviceTypes.map((key) => ({
        key,
        visitors: num(byType.get(key)?.visitors),
        newVisitors: num(byType.get(key)?.newVisitors),
      })),
      byOs: devices(d.byOs),
      byBrowser: devices(d.byBrowser),
    },
  };
}
