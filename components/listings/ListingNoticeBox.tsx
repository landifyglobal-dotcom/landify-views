import type { ReactNode } from 'react';

/** Hộp lưu ý / disclaimer — đồng bộ style amber trên trang chi tiết tin. */
export function ListingNoticeBox({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-xl border border-amber-100 bg-amber-50/80 px-3 py-2.5 text-[11px] leading-relaxed text-amber-900/90">
      {children}
    </p>
  );
}
