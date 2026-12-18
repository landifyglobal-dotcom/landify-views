const API_PREFIX = '/v1';

/** Gốc URL dịch vụ quy hoạch (QUYHOACH_LANDIFY_MAIN), đã gắn /v1. null = chưa cấu hình / tắt. */
export function getPlanningApiBaseUrl(): string | null {
  const raw = process.env.PLANNING_API_URL?.trim();
  if (!raw) return null;
  const base = raw.replace(/\/+$/, '');
  return base.endsWith(API_PREFIX) ? base : `${base}${API_PREFIX}`;
}

/** Số vị trí tối đa mỗi lần hẹn lịch build (khớp BATCH_MAX của dịch vụ quy hoạch) */
export const CADASTRAL_BATCH_MAX = 300;
