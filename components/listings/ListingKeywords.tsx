import { buildListingKeywords } from '@/lib/listing-keywords';
import type { SampleRoomListing } from '@/lib/sample-room-listings';
import Link from 'next/link';

/**
 * Từ khoá kèm theo tin đăng (khu vực, loại phòng, mức giá, diện tích, tiện nghi). Mỗi từ khoá mở
 * /tin-dang-tro đã lọc sẵn → tìm nhanh các tin liên quan khác; đồng thời là liên kết nội bộ cho SEO.
 */
export function ListingKeywords({ listing }: { listing: SampleRoomListing }) {
  const keywords = buildListingKeywords(listing);
  if (!keywords.length) return null;
  return (
    <section aria-labelledby="listing-keywords" className="mt-10">
      <p className="text-[11px] font-semibold tracking-wide text-[#115E59] uppercase">Tìm thêm tin liên quan</p>
      <h2 id="listing-keywords" className="detail-h2-lg">
        Từ khoá
      </h2>
      <ul className="mt-3 flex flex-wrap gap-2">
        {keywords.map((k) => (
          <li key={k.href}>
            <Link
              href={k.href}
              prefetch={false}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[13px] font-medium text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition hover:border-[#0F766E]/40 hover:bg-[#F0FDFA] hover:text-[#115E59]"
            >
              <svg viewBox="0 0 20 20" className="h-3.5 w-3.5 shrink-0 text-slate-400" fill="none" aria-hidden>
                <circle cx="9" cy="9" r="5.5" stroke="currentColor" strokeWidth="2" />
                <path d="m13.2 13.2 3.3 3.3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              {k.label}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
