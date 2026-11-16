export type MarketingNavLink = { href: string; label: string };

/** Menu điều hướng cố định cho các trang marketing công khai. */
export const MARKETING_NAV_LINKS: readonly MarketingNavLink[] = [
  { href: '/', label: 'Về Landify' },
  { href: '/tin-dang-tro', label: 'Tin đăng' },
  { href: '/maps', label: 'Bản đồ' },
  { href: '/tin-tuc', label: 'Tin Tức' },
  { href: '/ho-tro', label: 'Hỗ trợ' },
] as const;
