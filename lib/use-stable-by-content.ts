'use client';

import { useMemo, useRef } from 'react';

/**
 * Giữ nguyên tham chiếu khi nội dung (JSON) không đổi.
 * Dùng cho props lớn từ Server Component (vd. tin đăng trên /maps): khi trang bị dựng lại
 * (revalidatePath trong server action, router.refresh) mà dữ liệu y hệt, các effect phụ thuộc
 * không chạy lại → bản đồ không vẽ lại marker / không nhấp nháy.
 */
export function useStableByContent<T>(value: T): T {
  const key = useMemo(() => {
    try {
      return JSON.stringify(value ?? null);
    } catch {
      return null;
    }
  }, [value]);
  const ref = useRef<{ key: string | null; value: T } | null>(null);
  if (!ref.current || key === null || ref.current.key !== key) {
    ref.current = { key, value };
  }
  return ref.current.value;
}
