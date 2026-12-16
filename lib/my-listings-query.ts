/** Nhóm trạng thái ở bộ lọc "Tin đăng của tôi" */
export const MY_LISTING_VIEWS = ['all', 'active', 'pending', 'expired', 'rejected', 'draft'] as const;
export type MyListingView = (typeof MY_LISTING_VIEWS)[number];

export const MY_LISTING_SORTS = ['', 'newest', 'oldest', 'expires_asc', 'price_asc', 'price_desc'] as const;
export type MyListingSort = (typeof MY_LISTING_SORTS)[number];

export const MY_LISTING_PAGE_LIMITS = [10, 20, 50];
