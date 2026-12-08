"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

type Ctx = {
  /** Khung bộ lọc đang hiện */
  open: boolean;
  toggle: () => void;
  /** Số bộ lọc đang áp dụng (để hiện số nhỏ trên nút khi khung đã ẩn) */
  active: number;
  setActive: (n: number) => void;
};

const FALLBACK: Ctx = {
  open: false,
  toggle: () => undefined,
  active: 0,
  setActive: () => undefined,
};
const FilterCtx = createContext<Ctx>(FALLBACK);

/**
 * Nút "Bộ lọc" nằm ở đầu trang (cạnh "+ Đăng tin") còn khung lọc nằm ở danh sách bên dưới
 * → hai bên dùng chung trạng thái ẩn / hiện qua context này. Mặc định ẩn.
 */
export function ListingFilterProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const toggle = useCallback(() => setOpen((v) => !v), []);
  const value = useMemo(
    () => ({ open, toggle, active, setActive }),
    [open, toggle, active],
  );
  return <FilterCtx.Provider value={value}>{children}</FilterCtx.Provider>;
}

export function useListingFilter(): Ctx {
  return useContext(FilterCtx);
}

function FilterIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M3 5h18l-7 8.5V19l-4 2v-7.5L3 5z" />
    </svg>
  );
}

/** Nút phễu "Bộ lọc" bật / tắt khung lọc; số nhỏ ở góc = số bộ lọc đang áp dụng (vẫn thấy khi đã ẩn) */
export function ListingFilterToggleButton() {
  const { open, toggle, active } = useListingFilter();
  return (
    <button
      type="button"
      onClick={toggle}
      aria-expanded={open}
      aria-controls="tin-filters"
      title={open ? "Ẩn bộ lọc" : "Hiện bộ lọc"}
      className={`relative inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold transition ${
        open || active
          ? "border-teal-300 bg-teal-50 text-teal-800"
          : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
      }`}
    >
      <FilterIcon />
      Bộ lọc
      {active > 0 ? (
        <span className="absolute -top-1.5 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-teal-700 px-1 text-[10px] leading-none font-bold text-white">
          {active}
        </span>
      ) : null}
    </button>
  );
}
