'use client';

import { LoadingProvider } from '@/components/loading/LoadingProvider';

/** Shell client: theo dõi chuyển trang + API trên toàn site. */
export function AppLoading({ children }: { children: React.ReactNode }) {
  return <LoadingProvider>{children}</LoadingProvider>;
}
