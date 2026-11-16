import Link from 'next/link';

/**
 * Ảnh đại diện thu nhỏ của tin (danh sách phía người đăng).
 * Không có ảnh → khung giữ chỗ có biểu tượng.
 */
export function ListingThumb({
  src,
  alt,
  href,
  size = 'md',
  imageCount,
}: {
  src?: string | null;
  alt: string;
  href?: string;
  size?: 'sm' | 'md';
  /** Hiện góc "n ảnh" khi > 1 */
  imageCount?: number;
}) {
  const box = size === 'sm' ? 'h-9 w-12 rounded-md' : 'h-16 w-[5.5rem] rounded-lg';
  const inner = (
    <span className={`relative block shrink-0 overflow-hidden border border-slate-200 bg-slate-100 ${box}`}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} loading="lazy" className="h-full w-full object-cover" />
      ) : (
        <span className="flex h-full w-full items-center justify-center text-slate-300" aria-label="Chưa có ảnh">
          <svg viewBox="0 0 24 24" className={size === 'sm' ? 'h-4 w-4' : 'h-6 w-6'} fill="none" aria-hidden>
            <rect x="3.5" y="5" width="17" height="14" rx="2" stroke="currentColor" strokeWidth="1.6" />
            <circle cx="9" cy="10" r="1.6" stroke="currentColor" strokeWidth="1.6" />
            <path d="m4 17 5-4.5 3.5 3 3-2.5L20 17" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
          </svg>
        </span>
      )}
      {imageCount && imageCount > 1 && size === 'md' ? (
        <span className="absolute right-1 bottom-1 rounded bg-slate-900/70 px-1 text-[10px] font-semibold text-white tabular-nums">
          {imageCount} ảnh
        </span>
      ) : null}
    </span>
  );
  return href ? (
    <Link href={href} className="shrink-0 transition hover:opacity-90" tabIndex={-1} aria-hidden>
      {inner}
    </Link>
  ) : (
    inner
  );
}
