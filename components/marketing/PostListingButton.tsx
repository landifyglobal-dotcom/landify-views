'use client';

import { buildPostListingLoginHref, POST_LISTING_PATH } from '@/lib/post-listing';
import type { ReactNode } from 'react';

type PostListingButtonProps = {
  /** true nếu đã có phiên đăng nhập (server đọc cookie httpOnly). */
  isLoggedIn?: boolean;
  className?: string;
  children?: ReactNode;
  title?: string;
  'aria-label'?: string;
};

/**
 * Nút Đăng tin:
 * - Đã đăng nhập → mở tab mới trang đăng tin
 * - Chưa đăng nhập → sang /login, sau khi thành công mở tab mới trang đăng tin
 */
export function PostListingButton({
  isLoggedIn = false,
  className,
  children = 'Đăng tin',
  title = 'Đăng tin',
  'aria-label': ariaLabel,
}: PostListingButtonProps) {
  const handleClick = () => {
    if (isLoggedIn) {
      window.open(POST_LISTING_PATH, '_blank', 'noopener,noreferrer');
      return;
    }
    window.location.assign(buildPostListingLoginHref());
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className={className}
      title={title}
      aria-label={ariaLabel || title}
    >
      {children}
    </button>
  );
}
