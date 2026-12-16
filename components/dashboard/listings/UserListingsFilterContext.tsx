'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';

export const USER_LISTINGS_FILTER_ID = 'user-listings-filter';

type Ctx = { open: boolean; toggle: () => void; activeCount: number };
const FilterPanelContext = createContext<Ctx | null>(null);

/**
 * Trạng thái ẩn/hiện của bộ lọc, dùng chung giữa nút biểu tượng trên đầu trang và khung bộ lọc.
 * Mặc định ẩn; nếu đang có bộ lọc được áp dụng (vào từ liên kết, tải lại…) thì mở sẵn để người dùng thấy lý do danh sách bị lọc.
 * `activeCount` chỉ dùng cho lần dựng đầu; sau đó người dùng tự đóng/mở.
 */
export function UserListingsFilterProvider({ activeCount, children }: { activeCount: number; children: ReactNode }) {
  const [open, setOpen] = useState(activeCount > 0);
  return (
    <FilterPanelContext.Provider value={{ open, toggle: () => setOpen((v) => !v), activeCount }}>
      {children}
    </FilterPanelContext.Provider>
  );
}

export function useUserListingsFilterPanel(): Ctx {
  return useContext(FilterPanelContext) ?? { open: true, toggle: () => undefined, activeCount: 0 };
}

/** Nút biểu tượng phễu (đặt sau nút "+ Đăng tin"); chấm số = số bộ lọc đang áp dụng */
export function FilterToggleButton() {
  const { open, toggle, activeCount } = useUserListingsFilterPanel();
  return (
    <button
      type="button"
      onClick={toggle}
      aria-expanded={open}
      aria-controls={USER_LISTINGS_FILTER_ID}
      aria-label={open ? 'Ẩn bộ lọc' : 'Hiện bộ lọc'}
      title={open ? 'Ẩn bộ lọc' : 'Hiện bộ lọc'}
      className={`relative inline-flex h-9 w-9 items-center justify-center rounded-lg border text-slate-700 transition ${
        open ? 'border-teal-700 bg-teal-50 text-teal-800' : 'border-slate-300 bg-white hover:bg-slate-50'
      }`}
    >
      <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden>
        <path
          d="M4 5h16l-6.2 7.4V18l-3.6 1.8v-7.4L4 5Z"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </svg>
      {activeCount > 0 ? (
        <span className="absolute -top-1.5 -right-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] leading-none font-bold text-white tabular-nums">
          {activeCount}
        </span>
      ) : null}
    </button>
  );
}
