import { buildListingPublicPath } from '@/lib/listing-slug';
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
};

export function toProfileListingCards(items: UserListing[]): ProfileListingCard[] {
  return items.map((l) => ({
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
  }));
}
