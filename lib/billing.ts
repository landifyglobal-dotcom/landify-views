/** Gói cước dịch vụ & ví LAND — đồng bộ API Nest `/admin/service-packages`, `/admin/land-wallets`, `/billing`. */

export type PackageGroup = 'CHU_NHA' | 'MOI_GIOI';

export const PACKAGE_GROUPS: PackageGroup[] = ['CHU_NHA', 'MOI_GIOI'];

export const PACKAGE_GROUP_LABELS: Record<PackageGroup, string> = {
  CHU_NHA: 'Chủ nhà',
  MOI_GIOI: 'Môi giới',
};

export const PACKAGE_GROUP_HINTS: Record<PackageGroup, string> = {
  CHU_NHA:
    'Chủ nhà / đang thuê / khách. Miễn phí 1 tin không thời hạn; gói 3 – 5 – 10 tin trả phí duy trì mỗi 30 ngày.',
  MOI_GIOI: 'Môi giới. Trả LAND theo số ngày hoạt động, kèm số tin tối đa trong thời gian đó.',
};

/** Gói chủ nhà luôn 30 ngày (phí duy trì tháng) — khớp backend */
export const LANDLORD_PACKAGE_DAYS = 30;

export type ServicePackage = {
  id: number;
  name: string;
  targetRole: PackageGroup;
  maxListings: number;
  durationDays: number;
  priceLand: number;
  isActive: boolean;
  createdBy: number | null;
  createdAt: string | null;
};

export type ServicePackageInput = {
  name: string;
  targetRole: PackageGroup;
  maxListings: number;
  durationDays: number;
  priceLand: number;
  isActive: boolean;
};

export type Entitlement = {
  group: PackageGroup;
  posterRole: string;
  isFree: boolean;
  maxListings: number;
  expiresAt: string | null;
  packageId: number | null;
  packageName: string | null;
};

export type LandWallet = {
  accountId: number;
  balance: number;
  totalTopup: number;
  totalSpent: number;
};

export type LandTxType = 'TOPUP' | 'PURCHASE' | 'ADJUST';

export const LAND_TX_LABELS: Record<string, string> = {
  TOPUP: 'Nạp LAND',
  PURCHASE: 'Mua gói',
  ADJUST: 'Điều chỉnh',
};

/** Nhãn giao dịch LAND: phân biệt gia hạn tin / hoàn LAND (ghi chung loại PURCHASE / ADJUST) */
export function landTxLabel(t: { type: string; note?: string | null }): string {
  const note = t.note?.trim() ?? '';
  if (t.type === 'PURCHASE' && /^Gia hạn tin\b/.test(note)) return 'Gia hạn tin';
  if (t.type === 'ADJUST' && note.startsWith('[hoàn #')) return 'Hoàn LAND';
  return LAND_TX_LABELS[t.type] ?? t.type;
}

export type LandTransaction = {
  id: number;
  type: string;
  amount: number;
  balanceAfter: number;
  packageId: number | null;
  note: string | null;
  createdBy: number | null;
  createdAt: string | null;
};

export type MyBilling = {
  wallet: LandWallet;
  entitlement: Entitlement;
  packages: ServicePackage[];
  landVndRate: number;
  transferContent: string;
  usedListings: number;
};

export type AccountSubscription = {
  id: number;
  packageId: number;
  packageName: string | null;
  targetRole: PackageGroup;
  maxListings: number;
  priceLand: number;
  startsAt: string | null;
  expiresAt: string | null;
  createdAt: string | null;
};

export type WalletRow = {
  accountId: number;
  fullname: string;
  email: string | null;
  phone: string | null;
  publicCode: string | null;
  posterRole: string;
  group: PackageGroup;
  balance: number;
};

export type AccountBilling = {
  account: {
    id: number;
    fullname: string;
    email: string | null;
    phone: string | null;
    publicCode: string | null;
    posterRole: string;
  };
  transferContent: string;
  wallet: LandWallet;
  entitlement: Entitlement;
  transactions: LandTransaction[];
  subscriptions: AccountSubscription[];
};

export type Pagination = { page: number; limit: number; total: number; totalPages: number };

const POSTER_ROLE_LABELS: Record<string, string> = {
  khach: 'Khách',
  chu_nha: 'Chủ nhà',
  moi_gioi: 'Môi giới',
  dang_thue: 'Đang thuê',
};

export function posterRoleLabel(role?: string | null) {
  return POSTER_ROLE_LABELS[String(role ?? '').toLowerCase()] ?? 'Khách';
}

export function formatLand(value: number | null | undefined) {
  const n = Number(value ?? 0);
  return `${(Number.isFinite(n) ? n : 0).toLocaleString('vi-VN')} LAND`;
}

export function formatVnd(value: number) {
  return `${Math.round(value).toLocaleString('vi-VN')} ₫`;
}

export function formatDate(value: string | null | undefined, withTime = false) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return withTime ? d.toLocaleString('vi-VN') : d.toLocaleDateString('vi-VN');
}

/** "30 ngày" / "1 năm" … cho gọn khi hiển thị */
export function formatDuration(days: number) {
  if (days % 365 === 0) return `${days / 365} năm`;
  if (days === 30) return '1 tháng';
  return `${days} ngày`;
}

function num(value: unknown, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function str(value: unknown): string | null {
  if (value == null) return null;
  const s = String(value).trim();
  return s ? s : null;
}

function group(value: unknown): PackageGroup {
  return String(value ?? '').toUpperCase() === 'MOI_GIOI' ? 'MOI_GIOI' : 'CHU_NHA';
}

function itemsOf(raw: unknown): unknown[] {
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw === 'object' && Array.isArray((raw as { items?: unknown }).items)) {
    return (raw as { items: unknown[] }).items;
  }
  return [];
}

export function normalizePackage(raw: unknown): ServicePackage | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const id = num(r.id, NaN);
  if (!Number.isFinite(id)) return null;
  return {
    id,
    name: str(r.name) ?? `Gói #${id}`,
    targetRole: group(r.targetRole),
    maxListings: num(r.maxListings),
    durationDays: num(r.durationDays, LANDLORD_PACKAGE_DAYS),
    priceLand: num(r.priceLand),
    isActive: r.isActive !== false,
    createdBy: str(r.createdBy) ? num(r.createdBy) : null,
    createdAt: str(r.createdAt),
  };
}

export function normalizePackages(raw: unknown): ServicePackage[] {
  return itemsOf(raw)
    .map(normalizePackage)
    .filter((p): p is ServicePackage => p != null);
}

export function normalizeEntitlement(raw: unknown): Entitlement {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    group: group(r.group),
    posterRole: String(r.posterRole ?? 'khach'),
    isFree: r.isFree !== false,
    maxListings: num(r.maxListings),
    expiresAt: str(r.expiresAt),
    packageId: str(r.packageId) ? num(r.packageId) : null,
    packageName: str(r.packageName),
  };
}

export function normalizeWallet(raw: unknown): LandWallet {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    accountId: num(r.accountId),
    balance: num(r.balance),
    totalTopup: num(r.totalTopup),
    totalSpent: num(r.totalSpent),
  };
}

export function normalizeTransactions(raw: unknown): LandTransaction[] {
  return itemsOf(raw)
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const r = item as Record<string, unknown>;
      return {
        id: num(r.id),
        type: String(r.type ?? ''),
        amount: num(r.amount),
        balanceAfter: num(r.balanceAfter),
        packageId: str(r.packageId) ? num(r.packageId) : null,
        note: str(r.note),
        createdBy: str(r.createdBy) ? num(r.createdBy) : null,
        createdAt: str(r.createdAt),
      } satisfies LandTransaction;
    })
    .filter((t): t is LandTransaction => t != null);
}

export function normalizePagination(raw: unknown, fallbackLimit = 20): Pagination {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const p = (r.pagination && typeof r.pagination === 'object' ? r.pagination : {}) as Record<
    string,
    unknown
  >;
  return {
    page: Math.max(1, num(p.page, 1)),
    limit: Math.max(1, num(p.limit, fallbackLimit)),
    total: num(p.total),
    totalPages: Math.max(1, num(p.totalPages, 1)),
  };
}

export function toPackageInput(p: ServicePackage): ServicePackageInput {
  return {
    name: p.name,
    targetRole: p.targetRole,
    maxListings: p.maxListings,
    durationDays: p.durationDays,
    priceLand: p.priceLand,
    isActive: p.isActive,
  };
}

/** Mô tả quyền lợi đăng tin hiện tại — dùng ở trang thanh toán và danh sách tin. */
export function describeEntitlement(ent: Entitlement) {
  if (ent.isFree) {
    if (ent.maxListings <= 0) return 'Chưa có gói — cần mua gói để đăng tin';
    return ent.expiresAt
      ? `Miễn phí ${ent.maxListings} tin`
      : `Miễn phí ${ent.maxListings} tin, không thời hạn`;
  }
  return `${ent.packageName ?? 'Gói'} · tối đa ${ent.maxListings} tin · đến ${formatDate(ent.expiresAt)}`;
}

// ================= Nạp LAND theo gói =================

export type TopupTier = 'CO_BAN' | 'NANG_CAO';
export const TOPUP_TIERS: TopupTier[] = ['CO_BAN', 'NANG_CAO'];
export const TOPUP_TIER_LABELS: Record<TopupTier, string> = {
  CO_BAN: 'Cơ bản',
  NANG_CAO: 'Nâng cao',
};

export type CampaignScope = 'ALL' | TopupTier;
export const CAMPAIGN_SCOPE_LABELS: Record<CampaignScope, string> = {
  ALL: 'Mọi gói nạp',
  CO_BAN: 'Gói Cơ bản',
  NANG_CAO: 'Gói Nâng cao',
};

export type CampaignStatus = 'RUNNING' | 'UPCOMING' | 'ENDED' | 'OFF';
export const CAMPAIGN_STATUS_LABELS: Record<CampaignStatus, string> = {
  RUNNING: 'Đang chạy',
  UPCOMING: 'Sắp diễn ra',
  ENDED: 'Đã kết thúc',
  OFF: 'Đã tắt',
};

export type TopupReward = {
  landAmount: number;
  bonusLand: number;
  campaign: {
    id: number;
    name: string;
    bonusPercent: number;
    bonusLand: number;
    endsAt: string | null;
    /** Banner laptop / điện thoại của chương trình (null = chưa có) */
    desktopImageUrl: string | null;
    mobileImageUrl: string | null;
  } | null;
  totalLand: number;
};

export type TopupPackage = {
  id: number;
  name: string;
  tier: TopupTier;
  priceVnd: number;
  landAmount: number;
  bonusLand: number;
  isActive: boolean;
  reward: TopupReward;
};

export type TopupPackageInput = {
  name: string;
  tier: TopupTier;
  priceVnd: number;
  landAmount: number;
  bonusLand: number;
  isActive: boolean;
};

export type TopupCampaign = {
  id: number;
  name: string;
  bonusPercent: number;
  appliesTo: CampaignScope;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
  status: CampaignStatus;
  /** Banner hiển thị trên laptop / màn hình rộng */
  desktopImageUrl: string | null;
  /** Banner hiển thị trên điện thoại */
  mobileImageUrl: string | null;
};

export type TopupCampaignInput = {
  name: string;
  bonusPercent: number;
  appliesTo: CampaignScope;
  /** giá trị input datetime-local (giờ máy người dùng) */
  startsAt: string;
  endsAt: string;
  isActive: boolean;
  desktopImageUrl: string | null;
  mobileImageUrl: string | null;
};

export type TopupOrderStatus = 'PENDING' | 'PAID' | 'CANCELLED' | 'EXPIRED';

/** Yêu cầu kiểm tra khi SePay không tự xác nhận */
export type TopupReviewStatus = 'NONE' | 'REQUESTED' | 'APPROVED' | 'REJECTED';
export const REVIEW_STATUS_LABELS: Record<TopupReviewStatus, string> = {
  NONE: '',
  REQUESTED: 'Đang chờ kiểm tra',
  APPROVED: 'Đã kiểm tra',
  REJECTED: 'Bị từ chối',
};

export type TopupReviewInput = {
  reference: string;
  paidAmount: number | null;
  proofUrl: string | null;
  message: string;
};

export type TopupOrder = {
  id: number;
  code: string;
  accountId: number;
  packageId: number;
  packageName: string;
  tier: TopupTier;
  priceVnd: number;
  landAmount: number;
  bonusLand: number;
  campaignName: string | null;
  campaignBonusLand: number;
  totalLand: number;
  status: TopupOrderStatus;
  expired: boolean;
  expiresAt: string | null;
  handledBy: number | null;
  handledAt: string | null;
  note: string | null;
  createdAt: string | null;
  reviewStatus: TopupReviewStatus;
  reviewRequestedAt: string | null;
  reviewReference: string | null;
  reviewPaidAmount: number | null;
  reviewProofUrl: string | null;
  reviewMessage: string | null;
  reviewResponse: string | null;
  account?: { id: number; fullname: string | null; email: string | null; phone: string | null };
};

/** Nhãn trạng thái đơn (PENDING quá hạn hiển thị "Quá hạn") */
export function topupOrderStatusLabel(o: Pick<TopupOrder, 'status' | 'expired'>) {
  if (o.status === 'PAID') return 'Đã cộng LAND';
  if (o.status === 'CANCELLED') return 'Đã huỷ';
  if (o.status === 'EXPIRED' || o.expired) return 'Đã huỷ (quá hạn)';
  return 'Chờ thanh toán';
}

/** Còn trong thời gian thanh toán (chưa tự huỷ) */
export function isTopupOrderOpen(o: Pick<TopupOrder, 'status' | 'expired'>) {
  return o.status === 'PENDING' && !o.expired;
}

/** Gửi được yêu cầu kiểm tra (khớp reviewBlockReason phía server, trừ hạn 7 ngày) */
export function canRequestTopupReview(o: Pick<TopupOrder, 'status' | 'reviewStatus'>) {
  return o.status !== 'PAID' && (o.reviewStatus === 'NONE' || o.reviewStatus === 'REJECTED');
}

function tier(value: unknown): TopupTier {
  return String(value ?? '').toUpperCase() === 'NANG_CAO' ? 'NANG_CAO' : 'CO_BAN';
}

function normalizeReward(raw: unknown, fallback: { landAmount: number; bonusLand: number }): TopupReward {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const c = r.campaign && typeof r.campaign === 'object' ? (r.campaign as Record<string, unknown>) : null;
  const landAmount = num(r.landAmount, fallback.landAmount);
  const bonusLand = num(r.bonusLand, fallback.bonusLand);
  const campaign = c
    ? {
        id: num(c.id),
        name: String(c.name ?? ''),
        bonusPercent: num(c.bonusPercent),
        bonusLand: num(c.bonusLand),
        endsAt: str(c.endsAt),
        desktopImageUrl: str(c.desktopImageUrl),
        mobileImageUrl: str(c.mobileImageUrl),
      }
    : null;
  return {
    landAmount,
    bonusLand,
    campaign,
    totalLand: num(r.totalLand, landAmount + bonusLand + (campaign?.bonusLand ?? 0)),
  };
}

export function normalizeTopupPackages(raw: unknown): TopupPackage[] {
  return itemsOf(raw)
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const r = item as Record<string, unknown>;
      const id = num(r.id, NaN);
      if (!Number.isFinite(id)) return null;
      const landAmount = num(r.landAmount);
      const bonusLand = num(r.bonusLand);
      return {
        id,
        name: str(r.name) ?? `Gói nạp #${id}`,
        tier: tier(r.tier),
        priceVnd: num(r.priceVnd),
        landAmount,
        bonusLand,
        isActive: r.isActive !== false,
        reward: normalizeReward(r.reward, { landAmount, bonusLand }),
      } satisfies TopupPackage;
    })
    .filter((p): p is TopupPackage => p != null);
}

export function normalizeCampaigns(raw: unknown): TopupCampaign[] {
  const scopes: CampaignScope[] = ['ALL', 'CO_BAN', 'NANG_CAO'];
  const statuses: CampaignStatus[] = ['RUNNING', 'UPCOMING', 'ENDED', 'OFF'];
  return itemsOf(raw)
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const r = item as Record<string, unknown>;
      const id = num(r.id, NaN);
      if (!Number.isFinite(id)) return null;
      const scope = String(r.appliesTo ?? 'ALL').toUpperCase() as CampaignScope;
      const status = String(r.status ?? 'OFF').toUpperCase() as CampaignStatus;
      return {
        id,
        name: String(r.name ?? ''),
        bonusPercent: num(r.bonusPercent),
        appliesTo: scopes.includes(scope) ? scope : 'ALL',
        startsAt: String(r.startsAt ?? ''),
        endsAt: String(r.endsAt ?? ''),
        isActive: r.isActive !== false,
        status: statuses.includes(status) ? status : 'OFF',
        desktopImageUrl: str(r.desktopImageUrl),
        mobileImageUrl: str(r.mobileImageUrl),
      } satisfies TopupCampaign;
    })
    .filter((c): c is TopupCampaign => c != null);
}

export function normalizeTopupOrder(raw: unknown): TopupOrder | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const id = num(r.id, NaN);
  const code = str(r.code);
  if (!Number.isFinite(id) || !code) return null;
  const st = String(r.status ?? 'PENDING').toUpperCase();
  const rv = String(r.reviewStatus ?? 'NONE').toUpperCase();
  const acc = r.account && typeof r.account === 'object' ? (r.account as Record<string, unknown>) : null;
  return {
    id,
    code,
    accountId: num(r.accountId),
    packageId: num(r.packageId),
    packageName: String(r.packageName ?? ''),
    tier: tier(r.tier),
    priceVnd: num(r.priceVnd),
    landAmount: num(r.landAmount),
    bonusLand: num(r.bonusLand),
    campaignName: str(r.campaignName),
    campaignBonusLand: num(r.campaignBonusLand),
    totalLand: num(r.totalLand),
    status: st === 'PAID' || st === 'CANCELLED' || st === 'EXPIRED' ? st : 'PENDING',
    expired: r.expired === true || st === 'EXPIRED',
    expiresAt: str(r.expiresAt),
    handledBy: str(r.handledBy) ? num(r.handledBy) : null,
    handledAt: str(r.handledAt),
    note: str(r.note),
    createdAt: str(r.createdAt),
    reviewStatus: (['REQUESTED', 'APPROVED', 'REJECTED'].includes(rv) ? rv : 'NONE') as TopupReviewStatus,
    reviewRequestedAt: str(r.reviewRequestedAt),
    reviewReference: str(r.reviewReference),
    reviewPaidAmount: str(r.reviewPaidAmount) ? num(r.reviewPaidAmount) : null,
    reviewProofUrl: str(r.reviewProofUrl),
    reviewMessage: str(r.reviewMessage),
    reviewResponse: str(r.reviewResponse),
    account: acc
      ? {
          id: num(acc.id),
          fullname: str(acc.fullname),
          email: str(acc.email),
          phone: str(acc.phone),
        }
      : undefined,
  };
}

export function normalizeTopupOrders(raw: unknown): TopupOrder[] {
  return itemsOf(raw)
    .map(normalizeTopupOrder)
    .filter((o): o is TopupOrder => o != null);
}

/** ISO → giá trị cho input datetime-local (giờ địa phương) */
export function toDateTimeLocal(iso: string | null | undefined) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// ================= SePay =================

export type SepayMatchStatus =
  | 'MATCHED'
  | 'NO_CODE'
  | 'ORDER_NOT_FOUND'
  | 'AMOUNT_MISMATCH'
  | 'ALREADY_PAID'
  | 'ORDER_CANCELLED'
  | 'OUTGOING';

export const SEPAY_MATCH_LABELS: Record<string, string> = {
  MATCHED: 'Đã tự xác nhận',
  NO_CODE: 'Không có mã đơn',
  ORDER_NOT_FOUND: 'Không thấy đơn',
  AMOUNT_MISMATCH: 'Chuyển thiếu',
  ALREADY_PAID: 'Đơn đã xác nhận trước',
  ORDER_CANCELLED: 'Đơn đã huỷ',
  OUTGOING: 'Tiền ra',
};

export type SepayTransaction = {
  id: string;
  gateway: string | null;
  transactionDate: string | null;
  accountNumber: string | null;
  content: string | null;
  transferType: string | null;
  transferAmount: number;
  referenceCode: string | null;
  orderCode: string | null;
  topupOrderId: number | null;
  matchStatus: string;
  note: string | null;
  receivedAt: string | null;
};

export function normalizeSepayTransactions(raw: unknown): SepayTransaction[] {
  return itemsOf(raw)
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const r = item as Record<string, unknown>;
      const id = str(r.id);
      if (!id) return null;
      return {
        id,
        gateway: str(r.gateway),
        transactionDate: str(r.transactionDate),
        accountNumber: str(r.accountNumber),
        content: str(r.content),
        transferType: str(r.transferType),
        transferAmount: num(r.transferAmount),
        referenceCode: str(r.referenceCode),
        orderCode: str(r.orderCode),
        topupOrderId: str(r.topupOrderId) ? num(r.topupOrderId) : null,
        matchStatus: String(r.matchStatus ?? ''),
        note: str(r.note),
        receivedAt: str(r.receivedAt),
      } satisfies SepayTransaction;
    })
    .filter((t): t is SepayTransaction => t != null);
}
