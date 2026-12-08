/**
 * Xác thực có mặt tại phòng (GPS check-in) — kiểu dữ liệu + ngưỡng dùng ở trình duyệt.
 * Ngưỡng PHẢI khớp apps/common/location-checkin.constant.ts bên Nest (server mới là nơi quyết định).
 */

export const CHECKIN_LIMITS = {
  /** Sai số GPS tối đa được gửi */
  MAX_ACCURACY_M: 100,
  /** ≤ 30 m: tín hiệu tốt */
  GOOD_ACCURACY_M: 30,
  /** Toạ độ quá 60 giây coi là cũ */
  MAX_FIX_AGE_MS: 60_000,
  STRICT_RADIUS_M: 50,
  BUFFER_RADIUS_M: 150,
  /** Ảnh sau khi nén */
  PROOF_MAX_BYTES: 5 * 1024 * 1024,
  PROOF_MAX_WIDTH: 1280,
  PROOF_JPEG_QUALITY: 0.8,
} as const;

export type CheckinStatus = 'APPROVED' | 'REJECTED' | 'FLAGGED';
export type CheckinFlag = 'VELOCITY' | 'LOW_PRECISION' | 'DEVTOOLS_ACCURACY' | 'FOREIGN_IP';
export type DistanceVerdict = 'STRICT' | 'BUFFER' | 'BUFFER_ACCURACY' | 'TOO_FAR';

export type VerifyLocationResult = {
  checkinId: string;
  listingId: string;
  status: CheckinStatus;
  verdict: DistanceVerdict;
  distanceM: number;
  accuracyM: number;
  flags: CheckinFlag[];
  rejectReason: string | null;
  isLocationVerified: boolean;
  locationVerifiedAt: string | null;
};

export type CheckinHistoryItem = {
  id: string;
  status: CheckinStatus;
  verdict: DistanceVerdict;
  distanceM: number;
  accuracyM: number;
  flags: CheckinFlag[];
  rejectReason: string | null;
  reviewedAt: string | null;
  createdAt: string;
};

export type ListingCheckinState = {
  listingId: string;
  isLocationVerified: boolean;
  locationVerifiedAt: string | null;
  hasLocation: boolean;
  pendingReview: boolean;
  items: CheckinHistoryItem[];
};

export type AdminCheckinItem = CheckinHistoryItem & {
  listingId: string;
  listingCode: string | null;
  listingTitle: string | null;
  userId: string;
  checkinLat: number;
  checkinLng: number;
  targetLat: number;
  targetLng: number;
  proofKey: string;
  proofUrl: string | null;
  clientIp: string | null;
  country: string | null;
  city: string | null;
  device: { altitude?: number | null; speed?: number | null; heading?: number | null; userAgent?: string | null } | null;
  reviewedBy: string | null;
  reviewNote: string | null;
  listingVerified: boolean;
};

export type AdminCheckinPage = {
  items: AdminCheckinItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  pending: number;
  error?: string;
};

export const CHECKIN_STATUS_LABEL: Record<CheckinStatus, string> = {
  APPROVED: 'Đã xác thực',
  REJECTED: 'Không đạt',
  FLAGGED: 'Chờ kiểm tra',
};

export const CHECKIN_FLAG_LABEL: Record<CheckinFlag, string> = {
  VELOCITY: 'Di chuyển bất thường',
  LOW_PRECISION: 'Toạ độ tròn số (nghi giả lập)',
  DEVTOOLS_ACCURACY: 'Sai số 0 / 1 m (nghi DevTools)',
  FOREIGN_IP: 'IP ngoài Việt Nam',
};

export const VERDICT_LABEL: Record<DistanceVerdict, string> = {
  STRICT: `≤ ${CHECKIN_LIMITS.STRICT_RADIUS_M} m`,
  BUFFER: `${CHECKIN_LIMITS.STRICT_RADIUS_M}–${CHECKIN_LIMITS.BUFFER_RADIUS_M} m (sai số GPS lớn)`,
  BUFFER_ACCURACY: `${CHECKIN_LIMITS.STRICT_RADIUS_M}–${CHECKIN_LIMITS.BUFFER_RADIUS_M} m, GPS chính xác`,
  TOO_FAR: `> ${CHECKIN_LIMITS.BUFFER_RADIUS_M} m`,
};

/** Mô tả chất lượng tín hiệu GPS cho người dùng */
export function accuracyHint(accuracy: number | null): { tone: 'good' | 'ok' | 'bad' | 'none'; text: string } {
  if (accuracy == null || !Number.isFinite(accuracy)) return { tone: 'none', text: 'Đang dò tín hiệu GPS…' };
  const m = Math.round(accuracy);
  if (accuracy <= CHECKIN_LIMITS.GOOD_ACCURACY_M) return { tone: 'good', text: `Độ chính xác GPS: ${m} m — Đạt chuẩn` };
  if (accuracy <= CHECKIN_LIMITS.MAX_ACCURACY_M) return { tone: 'ok', text: `Độ chính xác GPS: ${m} m — Dùng được` };
  return {
    tone: 'bad',
    text: `Tín hiệu yếu: ${m} m — Vui lòng di chuyển ra gần cửa sổ / ban công và bật "Vị trí chính xác"`,
  };
}
