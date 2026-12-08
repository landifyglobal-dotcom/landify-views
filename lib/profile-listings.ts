import { buildListingPublicPath } from '@/lib/listing-slug';
import type { SampleRoomListing } from '@/lib/sample-room-listings';
import { shouldShowBedrooms, type UserListing } from '@/lib/user-listings';

/** Thẻ tin đăng trên trang hồ sơ cá nhân — chỉ các trường cần hiển thị */
export type ProfileListingCard = {
  id: string;
  href: string;
  title: string;
  image: string | null;
  price: number;
  area: number;
  roomType: string;
  bedrooms: number | null;
  address: string;
  postedAt: string;
  /** Tiện nghi của tin — dùng cho bộ lọc tiện nghi trên trang hồ sơ */
  amenities: string[];
  /** Tin có video giới thiệu */
  hasVideo: boolean;
  /** Dữ liệu thẻ đầy đủ — hiển thị bằng cùng thẻ với trang /tin-dang-tro */
  listing: SampleRoomListing;
};

/** Bỏ các trường chỉ dùng nội bộ trước khi gửi xuống trình duyệt (giống trang /tin-dang-tro). */
function toPublicSample(item: UserListing): SampleRoomListing {
  const {
    status: _s,
    createdAt: _c,
    updatedAt: _u,
    coverImage: _ci,
    imageItems: _ii,
    reviewLinks: _rl,
    isNewlyBuilt: _nb,
    mapPriority: _mp,
    street: _st,
    houseNumber: _hn,
    ...sample
  } = item;
  return sample;
}

export function toProfileListingCards(items: UserListing[]): ProfileListingCard[] {
  return items.map((l) => ({
    listing: toPublicSample(l),
    id: String(l.id),
    href: buildListingPublicPath({ slug: l.slug, code: l.code, title: l.title, id: l.id }),
    title: l.title,
    image: l.coverImage || l.images?.[0] || null,
    price: Number(l.price) || 0,
    area: Number(l.area) || 0,
    roomType: l.roomType || 'Khác',
    // Số phòng ngủ chỉ có ý nghĩa với Nguyên căn — loại khác (vd. Căn hộ mini) không hiện dù dữ liệu cũ còn giá trị
    bedrooms: shouldShowBedrooms(l) ? (l.bedrooms ?? null) : null,
    address: [l.ward, l.district].filter(Boolean).join(', ') || l.address || '',
    postedAt: l.postedAt,
    amenities: Array.isArray(l.amenities) ? l.amenities : [],
    hasVideo: Boolean(l.hasVideo || l.videoUrl?.trim() || l.reviewLinks?.length),
  }));
}
