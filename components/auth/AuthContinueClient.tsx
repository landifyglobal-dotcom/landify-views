'use client';

import { sanitizeNextPath } from '@/lib/post-listing';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

type AuthContinueClientProps = {
  to: string;
  openNew: boolean;
  fallback: string;
};

/**
 * Sau đăng nhập: mở tab mới tới trang đích (nếu openNew), tab hiện tại về fallback.
 */
export function AuthContinueClient({ to, openNew, fallback }: AuthContinueClientProps) {
  const router = useRouter();

  useEffect(() => {
    const target = sanitizeNextPath(to) || fallback;
    if (openNew) {
      const popup = window.open(target, '_blank', 'noopener,noreferrer');
      // Popup bị chặn → mở form đăng tin ngay trên tab hiện tại
      if (!popup) {
        router.replace(target);
        return;
      }
      router.replace(fallback);
      return;
    }
    router.replace(target);
  }, [fallback, openNew, router, to]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0a0c10] px-4 text-sm text-[#E2E8F0]">
      Đang chuyển hướng…
    </div>
  );
}
