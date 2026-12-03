'use client';

import Link from 'next/link';
import { formatVnd, type SampleRoomListing } from '@/lib/sample-room-listings';
import { formatListingPlaceLine, getListingValidityKind } from '@/lib/user-listings';

/** Trái tim — dùng chung cho nút thanh công cụ, menu điện thoại và panel yêu thích */
export function FavoriteHeartIcon({ filled = false, className = 'h-5 w-5' }: { filled?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path
        d="M12 21.35 10.55 20.03C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35Z"
        fill={filled ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth={filled ? 0 : 1.8}
        strokeLinejoin="round"
      />
    </svg>
  );
}

export type MapFavoriteItem = {
  /** Mã tin gốc (đã lưu trong danh sách yêu thích) */
  id: string;
  listing: SampleRoomListing;
  /** Tin đang nằm trong kết quả lọc trên bản đồ → mở chi tiết ngay trên bản đồ */
  onMap: boolean;
  /** Trang chi tiết công khai (mở khi tin nằm ngoài bộ lọc hiện tại) */
  href: string;
};

type Props = {
  items: MapFavoriteItem[];
  /** Số tin đã lưu nhưng không còn hiển thị (hết hạn / đã gỡ) */
  missingCount: number;
  onClose: () => void;
  onOpen: (item: MapFavoriteItem) => void;
  onRemove: (id: string) => void;
  onRemoveMissing: () => void;
  onClearAll: () => void;
  /** Chuyển sang danh sách bản đồ, chỉ hiện tin yêu thích trong bộ lọc hiện tại */
  onFilterOnMap: () => void;
};

/**
 * Panel "Tin yêu thích" trên bản đồ: liệt kê TẤT CẢ tin đã lưu (không phụ thuộc bộ lọc),
 * mới lưu nằm trên cùng. Yêu thích lưu trên trình duyệt (dùng chung với /tin-dang-tro và trang chi tiết).
 */
export function MapFavoritesPanel({
  items,
  missingCount,
  onClose,
  onOpen,
  onRemove,
  onRemoveMissing,
  onClearAll,
  onFilterOnMap,
}: Props) {
  const total = items.length + missingCount;
  const onMapCount = items.filter((i) => i.onMap).length;

  return (
    <div className="flex h-full min-h-0 flex-col bg-white">
      <div className="flex shrink-0 items-center gap-2 border-b border-slate-100 px-3 py-2">
        <span className="text-rose-500">
          <FavoriteHeartIcon filled className="h-5 w-5" />
        </span>
        <h2 className="min-w-0 flex-1 truncate text-[15px] font-bold text-slate-900">
          Tin yêu thích{total > 0 ? ` (${total})` : ''}
        </h2>
        {total > 0 ? (
          <button
            type="button"
            onClick={() => {
              if (confirm('Xoá toàn bộ tin yêu thích trên trình duyệt này?')) onClearAll();
            }}
            className="rounded-lg px-2 py-1 text-[11.5px] font-semibold text-slate-500 hover:bg-slate-100 hover:text-rose-600"
          >
            Xoá hết
          </button>
        ) : null}
        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
          aria-label="Đóng"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </div>

      {total === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-500">
            <FavoriteHeartIcon className="h-6 w-6" />
          </span>
          <p className="text-[14px] font-bold text-slate-900">Chưa có tin yêu thích</p>
          <p className="text-[12.5px] leading-relaxed text-slate-600">
            Bấm biểu tượng trái tim trên thẻ tin hoặc trong chi tiết tin để lưu lại và xem lại nhanh tại đây.
          </p>
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3" style={{ scrollbarGutter: 'stable' }}>
          {onMapCount > 0 ? (
            <button
              type="button"
              onClick={onFilterOnMap}
              className="mb-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[12.5px] font-semibold text-rose-700 hover:bg-rose-100"
            >
              <FavoriteHeartIcon filled className="h-3.5 w-3.5" />
              Chỉ hiện {onMapCount} tin yêu thích trên bản đồ
            </button>
          ) : null}

          <ul className="space-y-2">
            {items.map((item) => {
              const { listing } = item;
              const thumb = listing.images[0];
              const expired = getListingValidityKind(listing) === 'expired';
              const body = (
                <>
                  <span className="relative h-16 w-20 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                    {thumb ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={thumb} alt="" className="h-full w-full object-cover" loading="lazy" />
                    ) : null}
                    {expired ? (
                      <span className="absolute inset-x-0 bottom-0 bg-slate-900/70 py-0.5 text-center text-[10px] font-semibold text-white">
                        Hết hạn
                      </span>
                    ) : null}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 text-[13px] leading-snug font-semibold text-slate-900">{listing.title}</span>
                    <span className="mt-0.5 block text-[13px] font-bold text-[#B45309]">{formatVnd(listing.price)}/tháng</span>
                    <span className="block truncate text-[11.5px] text-slate-500">
                      {listing.area ? `${listing.area} m² · ` : ''}
                      {formatListingPlaceLine(listing)}
                    </span>
                    {!item.onMap ? (
                      <span className="mt-0.5 inline-flex items-center gap-1 text-[10.5px] font-medium text-slate-400">
                        Ngoài bộ lọc hiện tại · mở trang chi tiết ↗
                      </span>
                    ) : null}
                  </span>
                </>
              );
              const rowCls =
                'flex min-w-0 flex-1 items-start gap-2.5 rounded-xl p-1.5 text-left transition hover:bg-slate-50';
              return (
                <li key={item.id} className="flex items-start gap-1 rounded-xl border border-slate-200 bg-white pr-1">
                  {item.onMap ? (
                    <button type="button" onClick={() => onOpen(item)} className={rowCls} title="Xem trên bản đồ">
                      {body}
                    </button>
                  ) : (
                    <Link href={item.href} target="_blank" rel="noopener" className={rowCls} title="Mở trang chi tiết">
                      {body}
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => onRemove(item.id)}
                    className="mt-1.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-rose-500 hover:bg-rose-50"
                    title="Bỏ yêu thích"
                    aria-label="Bỏ yêu thích"
                  >
                    <FavoriteHeartIcon filled className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ul>

          {missingCount > 0 ? (
            <div className="mt-3 flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-[12px] text-slate-600">
              <span className="min-w-0 flex-1">{missingCount} tin đã lưu không còn hiển thị (hết hạn hoặc đã gỡ).</span>
              <button
                type="button"
                onClick={onRemoveMissing}
                className="shrink-0 font-semibold text-slate-700 underline-offset-2 hover:underline"
              >
                Dọn
              </button>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
