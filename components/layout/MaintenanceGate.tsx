'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { loadPublicSiteContactCached } from '@/lib/public-site-settings';

const BYPASS_PREFIXES = [
  '/admin',
  '/dashboard',
  '/login',
  '/register',
  '/auth/continue',
  '/bao-tri',
  '/api',
];

/**
 * Kiểm tra bảo trì 1 lần / phiên (dùng cache sessionStorage).
 * Trạng thái active đã được Nest tính sau delay 5 phút.
 */
export function MaintenanceGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    const bypass = BYPASS_PREFIXES.some(
      (p) => pathname === p || pathname.startsWith(`${p}/`),
    );
    if (bypass) return;

    let cancelled = false;
    void loadPublicSiteContactCached({ maxAgeMs: 2 * 60 * 1000 }).then((contact) => {
      if (cancelled) return;
      if (contact.maintenanceMode) {
        router.replace('/bao-tri');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [pathname, router]);

  return <>{children}</>;
}
