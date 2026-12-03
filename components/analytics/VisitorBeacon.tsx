'use client';

import { getOrCreateDeviceId } from '@/lib/device-fingerprint';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

const DAY_KEY = 'landify_visit_day';

/** Ngày hiện tại theo giờ Việt Nam (YYYY-MM-DD) */
function todayVn() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
}

/**
 * Thống kê khách truy cập: mỗi thiết bị báo về tối đa 1 lần / ngày (giờ VN).
 * - Bỏ qua khu vực tài khoản (/dashboard, /admin) — đã đăng nhập; server cũng tự bỏ qua người đã đăng nhập.
 * - Đã đăng nhập → KHÔNG đánh dấu ngày, để nếu đăng xuất trong ngày vẫn được tính là khách.
 */
export function VisitorBeacon() {
  const pathname = usePathname() || '';

  useEffect(() => {
    if (pathname.startsWith('/dashboard') || pathname.startsWith('/admin')) return;
    let day = '';
    try {
      day = todayVn();
      if (localStorage.getItem(DAY_KEY) === day) return;
    } catch {
      return; // localStorage bị chặn (chế độ riêng tư nghiêm ngặt) → không đếm được ổn định, bỏ qua
    }
    const deviceId = getOrCreateDeviceId();
    if (!deviceId) return;

    // Chờ trang hiển thị xong mới gửi, không tranh băng thông lúc tải trang
    const t = window.setTimeout(() => {
      void fetch('/api/visit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId }),
        keepalive: true,
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { counted?: boolean; reason?: string } | null) => {
          if (!data) return;
          if (data.counted || data.reason === 'already_counted_today' || data.reason === 'bot') {
            localStorage.setItem(DAY_KEY, day);
          }
        })
        .catch(() => undefined);
    }, 1500);
    return () => window.clearTimeout(t);
  }, [pathname]);

  return null;
}
