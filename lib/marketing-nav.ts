import { EMERGENCY_MAP_PATH, PUBLIC_SERVICE_MAP_PATH } from '@/lib/support-contacts';

export type MarketingNavChild = {
  href: string;
  label: string;
  description: string;
  icon: string;
  /** Mục chính của nhóm — hiển thị nổi bật; các mục còn lại là bổ trợ */
  primary?: boolean;
  /** Nhãn ngắn cho ô bổ trợ (mặc định: label) */
  shortLabel?: string;
};
export type MarketingNavLink = {
  href: string;
  label: string;
  children?: readonly MarketingNavChild[];
  /** 'map' (mặc định): mục chính nổi bật + ô bổ trợ; 'list': các mục ngang hàng, xếp thành danh sách */
  menu?: 'map' | 'list';
};

/** /maps mở sẵn lớp + panel Tiện ích (trường học, bệnh viện, chợ…) */
export const UTILITIES_MAP_PATH = '/maps?lop=tien-ich';

/** Các bản đồ — menu thả xuống "Bản đồ": bản đồ tin đăng trọ là chính, còn lại là bản đồ bổ trợ */
export const MAP_NAV_CHILDREN: readonly MarketingNavChild[] = [
  {
    href: '/maps',
    label: 'Bản đồ tin đăng trọ',
    description: 'Xem phòng cho thuê trên bản đồ, lọc theo khu vực, giá, tiện nghi',
    icon: '🏠',
    primary: true,
  },
  {
    href: UTILITIES_MAP_PATH,
    label: 'Bản đồ tiện ích',
    shortLabel: 'Tiện ích',
    description: 'Trường, bệnh viện, chợ quanh phòng',
    icon: '📍',
  },
  {
    href: PUBLIC_SERVICE_MAP_PATH,
    label: 'Bản đồ dịch vụ công',
    shortLabel: 'Dịch vụ công',
    description: 'Công an, UBND, cơ quan công',
    icon: '🏛️',
  },
  {
    href: EMERGENCY_MAP_PATH,
    label: 'Bản đồ khẩn cấp',
    shortLabel: 'Khẩn cấp',
    description: 'Công an, cứu hộ gần bạn',
    icon: '🚨',
  },
] as const;

/** Menu thả xuống "Dịch vụ": dịch vụ tiện ích cho người thuê + danh bạ môi giới */
export const SERVICE_NAV_CHILDREN: readonly MarketingNavChild[] = [
  {
    href: '/dich-vu',
    label: 'Dịch vụ tiện ích',
    description: 'Vận chuyển, sửa chữa, lắp đặt quanh khu trọ',
    icon: '🛠️',
  },
  {
    href: '/moi-gioi',
    label: 'Hồ sơ môi giới',
    description: 'Môi giới đã xác thực tại Cần Thơ',
    icon: '🪪',
  },
] as const;

/** Menu điều hướng cố định cho các trang marketing công khai. */
export const MARKETING_NAV_LINKS: readonly MarketingNavLink[] = [
  { href: '/', label: 'Về Landify' },
  { href: '/maps', label: 'Bản đồ', children: MAP_NAV_CHILDREN },
  { href: '/tin-dang-tro', label: 'Tin đăng' },
  { href: '/dich-vu', label: 'Dịch vụ', children: SERVICE_NAV_CHILDREN, menu: 'list' },
  { href: '/tin-tuc', label: 'Tin Tức' },
  { href: '/ho-tro', label: 'Hỗ trợ' },
] as const;
