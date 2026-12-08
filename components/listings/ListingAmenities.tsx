import { groupListingAmenities, type AmenityCatalog, type ListingAmenityGroup } from '@/lib/amenity-catalog';

/** Từ ngần này tiện nghi (và trải ≥ 2 nhóm) mới chia nhóm theo cấu hình; ít hơn → 1 dãy chip như cũ */
const GROUPED_MIN_ITEMS = 7;

const CHIP: Record<ListingAmenityGroup['tone'], { chip: string; dot: string }> = {
  default: { chip: 'border-[#0F766E]/20 bg-[#F0FDFA] text-[#115E59]', dot: 'bg-[#0F766E]' },
  special: { chip: 'border-amber-300/70 bg-amber-50 text-amber-800', dot: 'bg-amber-500' },
  rules: { chip: 'border-slate-200 bg-slate-50 text-slate-700', dot: 'bg-slate-400' },
};

function Chips({ items, tone }: { items: string[]; tone: ListingAmenityGroup['tone'] }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map((item) => (
        <li
          key={item}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${CHIP[tone].chip}`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${CHIP[tone].dot}`} aria-hidden />
          {item}
        </li>
      ))}
    </ul>
  );
}

/**
 * Mục "Tiện nghi" trang chi tiết tin. Nhiều tiện nghi → chia nhóm đúng theo cấu hình admin (thứ tự
 * nhóm / mục, nhóm Đặc biệt nổi bật, nội quy riêng). Ít tiện nghi hoặc không có cấu hình → dãy chip như cũ.
 */
export function ListingAmenities({
  amenities,
  catalog,
  embedded = false,
}: {
  amenities: string[];
  catalog?: AmenityCatalog | null;
  /** true: không tự vẽ thẻ ngoài — nằm trong thẻ "Thông tin thuê", ngăn cách bằng đường kẻ */
  embedded?: boolean;
}) {
  const groups = catalog ? groupListingAmenities(amenities, catalog) : [];
  const total = groups.reduce((n, g) => n + g.items.length, 0);
  const grouped = groups.length >= 2 && total >= GROUPED_MIN_ITEMS;
  const regularCount = groups.filter((g) => g.tone !== 'special').length;

  return (
    <Wrapper embedded={embedded}>
      <Heading embedded={embedded}>
        Tiện nghi
        {grouped ? <span className="ml-2 text-sm font-medium text-slate-400 tabular-nums">{total}</span> : null}
      </Heading>
      {amenities.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">Chưa cập nhật tiện nghi.</p>
      ) : grouped ? (
        <div className="mt-4 grid gap-x-6 gap-y-4 sm:grid-cols-2">
          {groups.map((g, index) => (
            <div
              key={g.id}
              // Nhóm đặc biệt, và nhóm lẻ cuối cùng, trải hết 2 cột để không để trống nửa hàng
              className={
                g.tone === 'special' || (index === groups.length - 1 && regularCount % 2 === 1)
                  ? 'sm:col-span-2'
                  : undefined
              }
            >
              <h3 className="detail-eyebrow mb-2">
                {g.label} <span className="font-medium text-slate-400 tabular-nums">· {g.items.length}</span>
              </h3>
              <Chips items={g.items} tone={g.tone} />
            </div>
          ))}
        </div>
      ) : (
        <div className="mt-3">
          <Chips items={amenities} tone="default" />
        </div>
      )}
    </Wrapper>
  );
}

function Wrapper({ embedded, children }: { embedded: boolean; children: React.ReactNode }) {
  return embedded ? (
    <div className="mt-6 border-t border-slate-100 pt-5">{children}</div>
  ) : (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_2px_14px_rgba(15,23,42,0.04)] sm:p-5">
      {children}
    </section>
  );
}

function Heading({ embedded, children }: { embedded: boolean; children: React.ReactNode }) {
  return embedded ? <h3 className="detail-h2">{children}</h3> : <h2 className="detail-h2">{children}</h2>;
}
