/** Kiểu dữ liệu xác thực môi giới — khớp API Nest /broker-verification, /admin/broker-verifications */

export type BrokerVerificationStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

export const BROKER_STATUS_LABEL: Record<BrokerVerificationStatus, string> = {
  PENDING: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Từ chối',
  CANCELLED: 'Đã huỷ',
};

export const BROKER_STATUS_TONE: Record<BrokerVerificationStatus, string> = {
  PENDING: 'bg-amber-100 text-amber-800',
  APPROVED: 'bg-emerald-100 text-emerald-800',
  REJECTED: 'bg-rose-100 text-rose-800',
  CANCELLED: 'bg-slate-100 text-slate-600',
};

export const BROKER_LEVEL_LABEL: Record<number, string> = {
  0: 'Chưa xác thực',
  1: 'Môi giới xác minh',
  2: 'Môi giới chuyên nghiệp',
};

export function brokerLevelLabel(level: unknown): string {
  return BROKER_LEVEL_LABEL[Number(level)] ?? BROKER_LEVEL_LABEL[0];
}

/** Vai trò xin xác thực: môi giới (cấp 1/2) hoặc chủ nhà */
export type VerifyTargetRole = 'moi_gioi' | 'chu_nha';

export const VERIFY_TARGET_LABEL: Record<VerifyTargetRole, string> = {
  moi_gioi: 'Môi giới',
  chu_nha: 'Chủ nhà',
};

/** Vai trò đã khoá của tài khoản (API mới trả verifiedRole; dự phòng suy từ posterRole / cấp môi giới) */
export function lockedVerifyRole(status: {
  verifiedRole?: VerifyTargetRole | null;
  posterRole?: string | null;
  brokerLevel?: number;
  isLandlord?: boolean;
}): VerifyTargetRole | null {
  if (status.verifiedRole !== undefined) return status.verifiedRole ?? null;
  if (status.isLandlord || status.posterRole === 'chu_nha') return 'chu_nha';
  if (status.posterRole === 'moi_gioi' || (status.brokerLevel ?? 0) > 0) return 'moi_gioi';
  return null;
}

/** Nhãn hồ sơ: "Chủ nhà" hoặc theo cấp môi giới */
export function verificationTargetLabel(targetRole: unknown, requestedLevel?: unknown): string {
  return targetRole === 'chu_nha' ? 'Chủ nhà' : brokerLevelLabel(requestedLevel ?? 1);
}

/** Hồ sơ dạng rút gọn cho chính chủ (số CCCD đã che) */
export type MyBrokerRequest = {
  id: number;
  /** Hồ sơ cũ không có → coi là môi giới */
  targetRole?: VerifyTargetRole;
  propertyAddress?: string | null;
  requestedLevel: number;
  requestedLevelLabel: string;
  status: BrokerVerificationStatus;
  idFullName: string;
  idNumberMasked: string;
  certificateNumber: string | null;
  certificateIssuedDate: string | null;
  certificateIssuedBy: string | null;
  note: string | null;
  reviewNote: string | null;
  reviewedAt: string | null;
  createdAt: string;
};

export type MyBrokerStatus = {
  posterRole: string;
  brokerLevel: number;
  brokerLevelLabel: string;
  brokerVerifiedAt: string | null;
  listingsBlocked: boolean;
  /** Đã được duyệt xác thực Chủ nhà */
  isLandlord?: boolean;
  landlordVerifiedAt?: string | null;
  hasPending: boolean;
  /** Vai trò của hồ sơ đang chờ duyệt (mỗi tài khoản chỉ 1 hồ sơ chờ) */
  pendingTargetRole?: VerifyTargetRole | null;
  /** Vai trò đã xác thực — mỗi tài khoản chỉ được 1 (Chủ nhà HOẶC Môi giới); null = chưa xác thực */
  verifiedRole?: VerifyTargetRole | null;
  /** Hồ sơ đã duyệt của vai trò hiện tại (modal "Thông tin vai trò") */
  approved?: MyBrokerRequest | null;
  latest: MyBrokerRequest | null;
};

export type AdminBrokerRow = {
  id: number;
  accountId: number;
  targetRole?: VerifyTargetRole;
  propertyAddress?: string | null;
  requestedLevel: number;
  status: BrokerVerificationStatus;
  idFullName: string;
  idNumber: string;
  certificateNumber: string | null;
  createdAt: string;
  reviewedAt: string | null;
  accountName: string | null;
  accountPhone: string | null;
  accountEmail: string | null;
  brokerLevel: number;
  posterRole: string | null;
};

export type AdminBrokerDetail = {
  id: number;
  accountId: number;
  targetRole?: VerifyTargetRole;
  /** "Chủ nhà" / "Môi giới" / "Môi giới chuyên nghiệp" */
  targetLabel?: string;
  propertyAddress?: string | null;
  propertyDocKey?: string | null;
  requestedLevel: number;
  status: BrokerVerificationStatus;
  idFullName: string;
  idNumber: string;
  idFrontKey: string;
  idBackKey: string;
  certificateNumber: string | null;
  certificateIssuedDate: string | null;
  certificateIssuedBy: string | null;
  certificateKey: string | null;
  note: string | null;
  reviewNote: string | null;
  reviewedBy: number | null;
  reviewedAt: string | null;
  createdAt: string;
  account: {
    id: number;
    fullname: string | null;
    phone: string | null;
    email: string | null;
    posterRole: string | null;
    brokerLevel: number;
    brokerLevelLabel: string;
    brokerVerifiedAt: string | null;
    landlordVerifiedAt?: string | null;
  };
  history: Array<{
    id: number;
    targetRole?: VerifyTargetRole;
    requestedLevel: number;
    status: BrokerVerificationStatus;
    reviewNote: string | null;
    createdAt: string;
    reviewedAt: string | null;
  }>;
};

/** URL xem ảnh KYC (chỉ admin; route kiểm quyền rồi đọc từ đĩa riêng) */
export function kycFileUrl(key: string | null | undefined): string | null {
  return key ? `/api/admin/kyc-files/${key}` : null;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return '—';
  return d.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
}
