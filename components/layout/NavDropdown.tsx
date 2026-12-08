import { cn } from '@/lib/cn';
import type { MarketingNavLink } from '@/lib/marketing-nav';
import Link from 'next/link';

/**
 * Mục menu có menu con (vd "Bản đồ"): bấm chữ → trang chính của mục; rê chuột / bấm mũi tên (focus)
 * → hiện danh sách con: mục chính (vd bản đồ tin đăng trọ) nổi bật, các mục bổ trợ gọn bên dưới. Chỉ dùng CSS (group-hover / group-focus-within) nên dùng được trong server component.
 */
export function NavDropdown({
  link,
  className,
  active = false,
  align = 'center',
  currentPath,
}: {
  link: MarketingNavLink;
  /** Class của chữ mục menu — giống các mục thường trong cùng thanh menu */
  className?: string;
  active?: boolean;
  /** Vị trí menu con so với mục: giữa (menu ngang) hoặc mép phải (menu gọn trên điện thoại) */
  align?: 'center' | 'right';
  /** Đường dẫn trang đang xem — mục con khớp được tô nổi (menu dạng danh sách) */
  currentPath?: string;
}) {
  const children = link.children ?? [];
  // Mục chính nổi bật ở đầu; không đánh dấu mục nào → coi mục đầu tiên là chính
  const primaryIndex = Math.max(
    0,
    children.findIndex((c) => c.primary),
  );
  const primary = children.slice(primaryIndex, primaryIndex + 1);
  const secondary = children.filter((_, i) => i !== primaryIndex);
  return (
    <div className="group relative">
      <div className="flex items-center">
        <Link href={link.href} className={className} aria-current={active ? 'page' : undefined}>
          {link.label}
        </Link>
        <button
          type="button"
          aria-haspopup="true"
          aria-label={`Mở danh sách ${link.label.toLowerCase()}`}
          className="-ml-0.5 inline-flex h-7 w-6 items-center justify-center rounded-md text-current opacity-60 transition group-focus-within:opacity-100 group-hover:opacity-100"
        >
          <svg
            viewBox="0 0 20 20"
            className="h-3.5 w-3.5 transition group-focus-within:rotate-180 group-hover:rotate-180"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            aria-hidden
          >
            <path d="m5.5 8 4.5 4.5L14.5 8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
      <div
        className={cn(
          'invisible absolute top-full z-50 pt-2 opacity-0 transition duration-150',
          'group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100',
          // Menu gọn trên điện thoại: bám mép màn hình (không tràn trái khi mục nằm giữa thanh)
          align === 'right' ? 'max-sm:fixed max-sm:inset-x-3 max-sm:top-14 sm:right-0' : 'left-1/2 -translate-x-1/2',
        )}
      >
        <div className="w-full rounded-2xl sm:w-[19rem] bg-white p-2 text-left whitespace-normal shadow-[0_16px_40px_rgba(15,23,42,0.16)] ring-1 ring-slate-200">
          {link.menu === 'list' ? (
            <ul className="space-y-1">
              {children.map((c) => {
                const current = currentPath === c.href;
                return (
                  <li key={c.href}>
                    <Link
                      href={c.href}
                      aria-current={current ? 'page' : undefined}
                      className={cn(
                        'group/item flex items-start gap-3 rounded-xl p-2.5 transition hover:bg-slate-50',
                        current && 'bg-[#F0FDFA] ring-1 ring-[#CCFBF1] hover:bg-[#F0FDFA]',
                      )}
                    >
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-lg"
                        aria-hidden
                      >
                        {c.icon}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-[#115E59]">{c.label}</span>
                          <span
                            className="text-sm font-bold text-[#115E59] opacity-0 transition group-hover/item:translate-x-0.5 group-hover/item:opacity-100"
                            aria-hidden
                          >
                            →
                          </span>
                        </span>
                        <span className="mt-0.5 block text-xs leading-snug font-normal text-slate-600">
                          {c.description}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : null}
          {link.menu === 'list' ? null : primary.map((c) => (
            <Link
              key={c.href}
              href={c.href}
              className="group/primary flex items-start gap-3 rounded-xl bg-[#F0FDFA] p-3 ring-1 ring-[#CCFBF1] transition hover:bg-[#CCFBF1]/70"
            >
              <span
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#115E59] text-xl shadow-sm"
                aria-hidden
              >
                {c.icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2">
                  <span className="text-[15px] font-extrabold text-[#115E59]">{c.label}</span>
                  <span
                    className="text-sm font-bold text-[#115E59] transition group-hover/primary:translate-x-0.5"
                    aria-hidden
                  >
                    →
                  </span>
                </span>
                <span className="mt-0.5 block text-xs leading-snug font-normal text-slate-600">{c.description}</span>
              </span>
            </Link>
          ))}
          {link.menu !== 'list' && secondary.length ? (
            <>
              <p className="mt-2 px-2 pb-1 text-[10px] font-bold tracking-[0.12em] text-slate-400 uppercase">
                Bản đồ bổ trợ
              </p>
              <ul className="grid grid-cols-3 gap-1.5">
                {secondary.map((c) => (
                  <li key={c.href}>
                    <Link
                      href={c.href}
                      title={`${c.label} — ${c.description}`}
                      className="flex h-full flex-col items-center gap-1 rounded-xl border border-slate-200 px-1 py-2 text-center transition hover:border-slate-300 hover:bg-slate-50"
                    >
                      <span className="text-lg leading-none" aria-hidden>
                        {c.icon}
                      </span>
                      <span className="text-[11.5px] leading-tight font-semibold text-slate-600">
                        {c.shortLabel ?? c.label}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
