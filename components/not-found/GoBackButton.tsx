'use client';

import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';

/** Quay lại trang trước; mở thẳng link 404 (không có lịch sử) → về trang chủ */
export function GoBackButton({ className, children }: { className?: string; children: ReactNode }) {
  const router = useRouter();
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        if (window.history.length > 1) router.back();
        else router.push('/');
      }}
    >
      {children}
    </button>
  );
}
