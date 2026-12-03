'use client';

import { useRouter } from 'next/navigation';
import { createContext, useCallback, useContext } from 'react';

/**
 * Hàm tải lại dữ liệu thay cho router.refresh() — modal trên /maps cấp qua Provider để các panel
 * dashboard chỉ nạp lại dữ liệu của modal, KHÔNG dựng lại cả trang bản đồ.
 */
export const DataRefreshContext = createContext<(() => void) | null>(null);

/** Có Provider → gọi hàm của Provider; không có (trang dashboard) → router.refresh(). */
export function useDataRefresh() {
  const router = useRouter();
  const override = useContext(DataRefreshContext);
  return useCallback(() => {
    if (override) override();
    else router.refresh();
  }, [router, override]);
}
