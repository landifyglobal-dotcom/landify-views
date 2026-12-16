import { pageWindow } from '@/lib/notification-paging';
import Link from 'next/link';

/** Phân trang bằng liên kết (server component): ← Trước · 1 … 4 5 6 … 20 · Sau → */
export function ListPagination({
  page,
  lastPage,
  total,
  noun,
  hrefFor,
  label,
}: {
  page: number;
  lastPage: number;
  total: number;
  /** "tin đăng", "thông báo"… */
  noun: string;
  hrefFor: (page: number) => string;
  label?: string;
}) {
  if (lastPage <= 1) return null;
  const edge = 'rounded-lg border px-3 py-1.5 text-xs font-semibold';
  return (
    <nav aria-label={label ?? `Phân trang ${noun}`} className="flex flex-wrap items-center justify-between gap-2 pt-1">
      <p className="text-xs text-slate-500">
        Trang {page}/{lastPage} · {total} {noun}
      </p>
      <div className="flex flex-wrap items-center gap-1">
        {page > 1 ? (
          <Link href={hrefFor(page - 1)} className={`${edge} border-slate-200 bg-white text-slate-700 hover:bg-slate-50`}>
            ← Trước
          </Link>
        ) : (
          <span className={`${edge} border-slate-100 text-slate-300`}>← Trước</span>
        )}
        {pageWindow(page, lastPage).map((n, i) =>
          n === 'gap' ? (
            <span key={`gap-${i}`} className="px-1 text-xs text-slate-400">
              …
            </span>
          ) : (
            <Link
              key={n}
              href={hrefFor(n)}
              aria-current={n === page ? 'page' : undefined}
              className={`min-w-8 rounded-lg border px-2.5 py-1.5 text-center text-xs font-semibold ${
                n === page
                  ? 'border-teal-700 bg-teal-700 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {n}
            </Link>
          ),
        )}
        {page < lastPage ? (
          <Link href={hrefFor(page + 1)} className={`${edge} border-slate-200 bg-white text-slate-700 hover:bg-slate-50`}>
            Sau →
          </Link>
        ) : (
          <span className={`${edge} border-slate-100 text-slate-300`}>Sau →</span>
        )}
      </div>
    </nav>
  );
}
