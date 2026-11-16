/**
 * Bộ nhận diện Landify Nest — nguồn: public/assets (xem public/assets/README.txt).
 * Mọi chỗ hiển thị logo / favicon dùng hằng số ở đây, không viết cứng đường dẫn.
 */

export const BRAND_NAME = 'Landify Nest';
export const BRAND_SLOGAN = 'Tìm trọ gần, ở an tâm';

/** Màu thương hiệu */
export const BRAND_COLORS = {
  teal: '#0F766E',
  tealDark: '#115E59',
  amber: '#F59E0B',
  amberLight: '#FBBF24',
  slate: '#64748B',
  mint: '#CCFBF1',
} as const;

export const BRAND_LOGO = {
  /** Logo ngang, nền trong suốt — dùng trên nền sáng (540×140) */
  horizontal: '/assets/svg/logo-horizontal.svg',
  /** Logo ngang chữ trắng, nền trong suốt — dùng trên nền tối / gradient (540×140) */
  horizontalOnDark: '/assets/svg/logo-horizontal-on-dark.svg',
  /** Logo dọc (420×330) */
  stacked: '/assets/svg/logo-stacked.svg',
  /** Biểu tượng ghim teal — nền sáng (120×124) */
  icon: '/assets/svg/icon.svg',
  /** Biểu tượng ghim trắng — nền tối (120×124) */
  iconWhite: '/assets/svg/icon-white.svg',
} as const;

/** Kích thước gốc (giữ tỷ lệ khi truyền width/height cho next/image) */
export const BRAND_LOGO_SIZE = {
  horizontal: { width: 540, height: 140 },
  stacked: { width: 420, height: 330 },
  icon: { width: 120, height: 124 },
} as const;

export const BRAND_FAVICON = {
  ico: '/assets/favicon.ico',
  svg: '/assets/favicon.svg',
  png192: '/assets/png/icon-tile-192.png',
  png512: '/assets/png/icon-tile-512.png',
  apple: '/assets/png/icon-tile-180.png',
} as const;

/** Ảnh chia sẻ mạng xã hội (1200×630) */
export const BRAND_OG_IMAGE = '/assets/png/og-image-1200.png';
