'use client';

import { useEffect } from 'react';

/**
 * Cuộn tới dòng tin (id `tin-CODE`) khi mở "Tin đăng của tôi" từ thông báo. Cần thiết vì link đi qua trang
 * đăng nhập (`?next=`) sẽ mất phần `#tin-CODE`.
 */
export function ScrollToListing({ targetId }: { targetId: string }) {
  useEffect(() => {
    const el = document.getElementById(targetId);
    if (!el) return;
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [targetId]);
  return null;
}
