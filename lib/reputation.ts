/**
 * Điểm uy tín người đăng — kiểu dữ liệu + nhãn hiển thị.
 * Khớp nestjs-gis-ms GET /users/me/reputation-logs (luật & bảng điểm do backend trả về, không ghi cứng ở đây).
 */

export type ReputationRole = 'BROKER' | 'LANDLORD';

export type ReputationLogItem = {
  id: string;
  actionCode: string;
  listingId: string | null;
  pointsDelta: number;
  scoreBefore: number;
  scoreAfter: number;
  reason: string;
  byAdmin: boolean;
  createdAt: string;
};

export type ReputationEventRule = {
  code: string;
  label: string;
  points: number;
  weeklyCap: number | null;
  weeklyCount: number | null;
  once: boolean;
  repeatDoubleWithinDays: number | null;
  postingLockDays: number | null;
  warnAccountLock: boolean;
};

export type ReputationRules = {
  enabled: boolean;
  timeDecayEnabled: boolean;
  initialScore: number;
  decayInactiveDays: number;
  decayDailyPoints: number;
  decayFloor: number;
  elasticityThreshold: number;
  elasticityFactor: number;
  highQualityThreshold: number;
};

export type MyReputation = {
  score: number;
  role: ReputationRole;
  postingLockedUntil: string | null;
  rules: ReputationRules;
  events: ReputationEventRule[];
  items: ReputationLogItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

/** Sự kiện hệ thống đã tự ghi nhận được; còn lại chưa có nguồn dữ liệu → "Sắp có" */
export const LIVE_EVENTS = new Set([
  'KYC_VERIFIED',
  'HIGH_QUALITY_LISTING',
  'VIOLATION_FAKE_INFO',
  'VIOLATION_HIDDEN_FEE',
  'VIOLATION_GHOST_LISTING',
  'VIOLATION_IMPERSONATION',
  'VIOLATION_REPOST_ABUSE',
]);

/** Nhãn cho mã chỉ xuất hiện trong lịch sử (không nằm trong bảng điểm) */
export const SYSTEM_EVENT_LABELS: Record<string, string> = {
  TIME_DECAY: 'Giảm điểm do không hoạt động',
  ADMIN_ADJUST: 'Quản trị viên điều chỉnh',
};

export const ROLE_LABELS: Record<ReputationRole, string> = {
  BROKER: 'Môi giới',
  LANDLORD: 'Chủ nhà / người đăng tin',
};


const numberFmt = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });

export function formatPoints(n: number, signed = false): string {
  const s = numberFmt.format(Math.abs(n));
  if (!signed) return numberFmt.format(n);
  return n > 0 ? `+${s}` : n < 0 ? `−${s}` : '0';
}

const dateFmt = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : dateFmt.format(d);
}

/** Giới hạn tần suất của 1 sự kiện, viết cho người đọc */
export function eventLimitText(e: ReputationEventRule): string | null {
  const parts: string[] = [];
  if (e.weeklyCap != null) parts.push(`tối đa ${formatPoints(e.weeklyCap, true)} điểm / tuần`);
  if (e.weeklyCount != null) parts.push(`${e.weeklyCount} lần / tuần`);
  if (e.once) {
    if (e.code === 'KYC_VERIFIED') parts.push('1 lần');
    else if (e.code === 'VERIFIED_5_STAR') parts.push('1 lần mỗi người thuê');
    else if (e.code === 'VIEWING_CONFIRMED') parts.push('1 lần mỗi lịch hẹn');
    else parts.push('1 lần mỗi tin');
  }
  if (e.repeatDoubleWithinDays) parts.push(`tái phạm trong ${e.repeatDoubleWithinDays} ngày: trừ gấp đôi`);
  if (e.postingLockDays) parts.push(`khoá quyền đăng tin ${e.postingLockDays} ngày`);
  if (e.warnAccountLock) parts.push('có thể bị khoá tài khoản');
  return parts.length ? parts.join(' · ') : null;
}
