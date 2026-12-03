import { CAN_THO_WARDS_NEW } from '@/lib/can-tho-admin-units';

/** Kiểu dữ liệu đối tác dịch vụ — khớp API Nest /service-partners, /admin/service-partners */

export type PartnerStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
export type PartnerType = 'CA_NHAN' | 'CUA_HANG' | 'CONG_TY';

export const PARTNER_STATUS_LABEL: Record<PartnerStatus, string> = {
  PENDING: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Từ chối',
  SUSPENDED: 'Tạm ngưng',
};

export const PARTNER_STATUS_TONE: Record<PartnerStatus, string> = {
  PENDING: 'bg-amber-100 text-amber-800',
  APPROVED: 'bg-emerald-100 text-emerald-800',
  REJECTED: 'bg-rose-100 text-rose-800',
  SUSPENDED: 'bg-slate-200 text-slate-700',
};

export const PARTNER_TYPE_OPTIONS: Array<{ value: PartnerType; label: string }> = [
  { value: 'CA_NHAN', label: 'Cá nhân / thợ tự do' },
  { value: 'CUA_HANG', label: 'Cửa hàng / hộ kinh doanh' },
  { value: 'CONG_TY', label: 'Công ty' },
];

/** Khớp PARTNER_LIMITS (apps/common/service-partner.constant.ts) */
export const PARTNER_LIMITS = {
  STORE_PHOTOS_MAX: 8,
  PROOF_DOCS_MAX: 5,
  LICENSE_DOCS_MAX: 3,
  CATEGORIES_MAX: 6,
  WARDS_MAX: 60,
  PHOTO_MAX_BYTES: 5 * 1024 * 1024,
  DOC_MAX_BYTES: 10 * 1024 * 1024,
} as const;

export type ServiceCategory = {
  id: number;
  code: string;
  name: string;
  icon: string | null;
  sortOrder: number;
  isActive: boolean;
};

export type ServicePartnerPlan = {
  id: number;
  name: string;
  months: number;
  priceLand: number;
  isActive: boolean;
  sortOrder: number;
};

export type PublicServicePartner = {
  id: number;
  businessName: string;
  partnerType: PartnerType;
  partnerTypeLabel: string;
  description: string | null;
  phone: string;
  zalo: string | null;
  address: string | null;
  categoryIds: number[];
  wardIds: number[];
  storePhotoUrls: string[];
  /** Lần kiểm duyệt gần nhất (null nếu chưa duyệt) */
  verifiedAt?: string | null;
};

export type MyServicePartner = PublicServicePartner & {
  taxCode: string | null;
  proofDocCount: number;
  /** CCCD 2 mặt — chỉ cá nhân */
  idCardFrontKey: string | null;
  idCardBackKey: string | null;
  /** Giấy phép kinh doanh / GCN hộ kinh doanh — chỉ cửa hàng / công ty */
  licenseKeys: string[];
  /** Giấy tờ bổ sung (không bắt buộc) */
  proofDocKeys: string[];
  status: PartnerStatus;
  reviewNote: string | null;
  reviewedAt: string | null;
  isFree: boolean;
  freeActive: boolean;
  /** Dịch vụ được admin cho hiển thị miễn phí */
  freeCategoryIds: number[];
  freeUntil: string | null;
  paidUntil: string | null;
  paidActive: boolean;
  /** Dịch vụ đang được giới thiệu cho người tìm trọ */
  visibleCategoryIds: number[];
  visible: boolean;
  createdAt: string;
  updatedAt: string;
};

export type AdminServicePartner = MyServicePartner & {
  accountId: number;
  freeNote: string | null;
  account: { id: number; fullname: string | null; phone: string | null; email: string | null; status: string } | null;
};

export type AdminServicePartnerRow = {
  id: number;
  accountId: number;
  businessName: string;
  partnerType: PartnerType;
  phone: string;
  status: PartnerStatus;
  isFree: boolean;
  freeCategoryIds: number[];
  freeUntil: string | null;
  paidUntil: string | null;
  categoryIds: number[];
  wardCount: number;
  wardIds?: number[];
  createdAt: string;
  updatedAt: string;
  accountName: string | null;
  accountEmail: string | null;
  visible: boolean;
};

/** Tổng quan trang quản lý đối tác (GET /admin/service-partners/stats) */
export type AdminServicePartnerStats = {
  total: number;
  byStatus: Record<PartnerStatus, number>;
  /** Đã duyệt + có ít nhất 1 dịch vụ đang được giới thiệu */
  visible: number;
  /** Đã duyệt nhưng không hiển thị (chưa mua gói / hết hạn / miễn phí sai dịch vụ) */
  hidden: number;
  paid: number;
  free: number;
  expiring: number;
  expiringDays: number;
  new30: number;
  coveredWards: number;
  categories: Array<{ id: number; approved: number; pending: number; visible: number }>;
  revenue: { land30: number; orders30: number; landTotal: number };
};

export type PartnerBillingFilter = 'visible' | 'hidden' | 'paid' | 'free' | 'expiring';

export const PARTNER_BILLING_OPTIONS: Array<{ value: PartnerBillingFilter; label: string }> = [
  { value: 'visible', label: 'Đang hiển thị' },
  { value: 'hidden', label: 'Đã duyệt nhưng đang ẩn' },
  { value: 'paid', label: 'Còn hạn gói duy trì' },
  { value: 'free', label: 'Đang miễn phí' },
  { value: 'expiring', label: 'Sắp hết hạn (7 ngày)' },
];

export const PARTNER_SORT_OPTIONS = [
  { value: 'updated', label: 'Cập nhật gần nhất' },
  { value: 'created', label: 'Đăng ký mới nhất' },
  { value: 'expiry', label: 'Sắp hết hạn trước' },
] as const;

/** Số ngày còn lại tới mốc (âm = đã qua); null nếu không có mốc */
export function daysUntil(iso: string | null | undefined, now = Date.now()): number | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  return Number.isFinite(t) ? Math.ceil((t - now) / 86_400_000) : null;
}

const WARD_NAME = new Map(CAN_THO_WARDS_NEW.map((w) => [Number(w.id), w.fullName]));

export function wardName(id: number | string): string {
  return WARD_NAME.get(Number(id)) ?? `Mã ${id}`;
}

export function wardSummary(ids: number[], max = 3): string {
  if (!ids.length) return '—';
  const names = ids.slice(0, max).map(wardName);
  return ids.length > max ? `${names.join(', ')} và ${ids.length - max} nơi khác` : names.join(', ');
}

export function categoryLabel(categories: ServiceCategory[], id: number): string {
  const c = categories.find((x) => x.id === id);
  return c ? `${c.icon ? `${c.icon} ` : ''}${c.name}` : `#${id}`;
}

export function formatDate(iso: string | null | undefined, withTime = false): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return '—';
  return withTime
    ? d.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })
    : d.toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
}

/** Cá nhân → bắt buộc CCCD 2 mặt; cửa hàng / công ty → bắt buộc giấy phép kinh doanh */
export function partnerRequiresIdCard(type: PartnerType | string | null | undefined): boolean {
  return type === 'CA_NHAN';
}

/** URL xem giấy tờ (chỉ admin) */
export function partnerDocUrl(key: string): string {
  return `/api/admin/kyc-files/${key}`;
}

export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, '')}`;
}

export function zaloHref(phone: string): string {
  return `https://zalo.me/${phone.replace(/\D/g, '')}`;
}
