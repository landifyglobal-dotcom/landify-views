'use client';

import { useCallback } from 'react';

import { useAppLoading } from '@/components/loading/LoadingProvider';

/** Chỉ bật thanh progress trên cùng — không che nội dung trang chi tiết tin. */
export function useDetailAsyncLoading() {
  const { withLoading } = useAppLoading();

  const track = useCallback(
    <T,>(fn: () => Promise<T>) => withLoading(fn, { overlay: false }),
    [withLoading],
  );

  return { track };
}
