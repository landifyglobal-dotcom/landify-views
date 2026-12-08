'use client';

import { ListingBrowseCard } from '@/components/listings/ListingBrowseCard';
import type { RoomListingPosterType, SampleRoomListing } from '@/lib/sample-room-listings';

export type ListingBrowseCardPreviewProps = {
  title: string;
  price: number;
  area: number;
  roomType: string;
  images: string[];
  posterType?: RoomListingPosterType | string | null;
  /** Địa chỉ hiển thị (ô "address" của form — có sau khi chọn ở bước Địa chỉ) */
  address?: string;
  amenities?: string[];
  deposit?: number;
  depositMonths?: number | null;
  electricPrice?: number;
  waterPrice?: number;
  serviceFee?: number;
  hasVideo?: boolean;
  /** Người đăng là môi giới đã được xác thực (từ hồ sơ) → huy hiệu thay cho nhãn "Môi giới" */
  verifiedBroker?: boolean;
  /** Cấp xác thực: 1 Môi giới xác minh · 2 Môi giới chuyên nghiệp */
  brokerLevel?: number;
  /** Nhãn "thuộc tính đặc biệt" của hệ thống (Trọ mới xây, Ở ghép, Pass trọ…) */
  specialLabelSet?: Set<string>;
};

const POSTER_TYPES: RoomListingPosterType[] = ['chu_nha', 'moi_gioi', 'dang_thue', 'khach'];

/** Hôm nay (+ offset ngày) dạng YYYY-MM-DD theo giờ máy */
function dayString(offset = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Xem trước thẻ tin ĐÚNG như trên trang Tin đăng (/tin-dang-tro): dùng chính ListingBrowseCard với dữ liệu đang nhập
 * trong form. Khung `inert` khoá mọi tương tác (link, chia sẻ, yêu thích, báo cáo) vì tin chưa được lưu.
 */
export function ListingBrowseCardPreview({
  title,
  price,
  area,
  roomType,
  images,
  posterType,
  address,
  amenities = [],
  deposit = 0,
  depositMonths = null,
  electricPrice = 0,
  waterPrice = 0,
  serviceFee = 0,
  hasVideo = false,
  verifiedBroker = false,
  brokerLevel = 0,
  specialLabelSet,
}: ListingBrowseCardPreviewProps) {
  const poster = POSTER_TYPES.includes(posterType as RoomListingPosterType)
    ? (posterType as RoomListingPosterType)
    : 'chu_nha';
  const listing = {
    id: 'preview',
    title: title.trim() || 'Tiêu đề tin đăng',
    price,
    area,
    roomType: roomType || 'Phòng đơn',
    district: '',
    ward: '',
    address: address?.trim() || 'Địa chỉ hiển thị sau khi bạn chọn ở bước Địa chỉ',
    lat: 0,
    lng: 0,
    amenities,
    deposit,
    depositMonths,
    electricPrice,
    waterPrice,
    serviceFee,
    posterType: poster,
    description: '',
    images: images.filter((src) => src?.trim()),
    hasVideo,
    verifiedBroker,
    ownerBrokerLevel: brokerLevel,
    postedAt: dayString(),
    expiresAt: dayString(30),
    contactName: '',
    contactPhone: '',
  } as unknown as SampleRoomListing;

  return (
    <div className="max-w-sm">
      {/* inert: không focus / bấm được bên trong */}
      <div {...({ inert: '' } as Record<string, string>)} aria-label="Xem trước thẻ tin đăng">
        <ListingBrowseCard
          listing={listing}
          isFavorite={false}
          specialLabelSet={specialLabelSet}
          onToggleFavorite={() => undefined}
        />
      </div>
    </div>
  );
}
