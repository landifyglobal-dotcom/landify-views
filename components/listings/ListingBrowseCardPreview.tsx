'use client';

import { ListingCardThumbnails } from '@/components/listings/ListingCardThumbnails';
import {
  formatVnd,
  POSTER_TYPE_LABEL,
  type RoomListingPosterType,
} from '@/lib/sample-room-listings';

type ListingBrowseCardPreviewProps = {
  title: string;
  price: number;
  area: number;
  roomType: string;
  images: string[];
  posterType?: RoomListingPosterType | string | null;
};

/** Xem trước thẻ tin như trên trang /tin-dang-tro. */
export function ListingBrowseCardPreview({
  title,
  price,
  area,
  roomType,
  images,
  posterType,
}: ListingBrowseCardPreviewProps) {
  const imageCount = images.filter((src) => src?.trim()).length;
  const displayTitle = title.trim() || 'Tiêu đề tin đăng';
  const posterLabel =
    posterType && posterType in POSTER_TYPE_LABEL
      ? POSTER_TYPE_LABEL[posterType as RoomListingPosterType]
      : 'Chủ nhà';

  return (
    <div className="max-w-sm">
      <article className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_2px_12px_rgba(15,23,42,0.04)]">
        <div
          className={`relative overflow-hidden bg-slate-200 ${
            imageCount <= 1 ? 'h-40' : 'h-44'
          }`}
        >
          <ListingCardThumbnails images={images} title={displayTitle} />
          <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
          <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
            <span className="rounded-full bg-white/95 px-2 py-0.5 text-[10px] font-bold text-[#115E59]">
              {roomType || 'Phòng đơn'}
            </span>
            <span className="rounded-full bg-black/35 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur">
              {posterLabel}
            </span>
          </div>
          <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2">
            <p className="text-lg font-bold tabular-nums text-white drop-shadow">
              {price > 0 ? formatVnd(price) : '—'}
              <span className="text-xs font-medium text-white/85">/tháng</span>
            </p>
            <p className="rounded-md bg-white/15 px-2 py-1 text-xs font-semibold text-white backdrop-blur">
              {area > 0 ? `${area} m²` : '— m²'}
            </p>
          </div>
        </div>
        <div className="p-4">
          <h3 className="font-display text-[15px] font-bold leading-snug tracking-[-0.01em] text-slate-900">
            {displayTitle}
          </h3>
          <p className="mt-1.5 text-xs text-slate-500">
            Bố cục ảnh theo số lượng ({imageCount || 0} ảnh) — giống trang Tin đăng
          </p>
        </div>
      </article>
    </div>
  );
}
