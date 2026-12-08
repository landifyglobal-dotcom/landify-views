/** Thông tin tài khoản hiển thị trong panel "Tài khoản" của trang /maps (null = khách). */
export type MapAccount = {
  name: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  roleLabel: string;
  /** ADMIN / MANAGER → hiện lối vào trang quản trị */
  isAdmin: boolean;
  isEmailVerified: boolean;
  brokerLevelLabel: string | null;
  canManageOrganization: boolean;
  /**
   * Người đăng tin (Chủ nhà / Môi giới / Đang thuê) hoặc quản trị.
   * false = người dùng bình thường (Khách) → ẩn ví LAND, gói, quản lý tin, xác thực môi giới.
   */
  canManageListings: boolean;
  /** Số dư ví LAND — null khi không tải được */
  landBalance: number | null;
  /** Gói đăng tin hiện tại */
  packageName: string | null;
  isFreePackage: boolean;
  packageExpiresAt: string | null;
  usedListings: number | null;
  maxListings: number | null;
  unreadNotifications: number;
  /** Môi giới đã xác minh (cấp ≥ 1) — được chia sẻ hồ sơ cá nhân */
  isBroker: boolean;
  /** Trang tin công khai của chính người đăng (/moi-gioi/... hoặc /nguoi-dang/...) — null khi chưa có mã */
  posterPagePath: string | null;
};

/** Các mục tài khoản mở dạng modal ngay trên /maps (cần đăng nhập, nạp dữ liệu từ server). */
export type MapAccountDataSection = 'profile' | 'public-profile' | 'password' | 'billing' | 'broker';
/** Mục nội dung tĩnh — không cần đăng nhập. */
export type MapAccountStaticSection = 'support' | 'product';
export type MapAccountModalSection = MapAccountDataSection | MapAccountStaticSection;
