import type { RoomListingPosterType } from '@/lib/sample-room-listings';

/**
 * QUY ƯỚC CHUNG — nhãn người đăng hiển thị trên tin (mọi nơi dùng chung hàm này):
 *  - Môi giới xác minh     : môi giới thường, đã xác minh danh tính (CCCD)
 *  - Môi giới chuyên nghiệp: có chứng chỉ hành nghề đã xác thực
 *  - Chủ nhà               : chủ nhà đã xác minh
 *  - Khách lẻ              : có nhu cầu pass trọ hoặc share phòng
 */
export const POSTER_BADGE_LABEL = {
  broker: 'Môi giới xác minh',
  brokerPro: 'Môi giới chuyên nghiệp',
  owner: 'Chủ nhà',
  guest: 'Khách lẻ',
} as const;

export type PosterBadge = {
  label: string;
  /** Giải thích ngắn (tooltip) */
  title: string;
  /** broker / brokerPro: môi giới đã xác minh (nổi bật); owner / guest: nhãn thường */
  kind: 'broker' | 'brokerPro' | 'owner' | 'guest' | 'plain';
};

export function posterBadge(listing: {
  posterType: RoomListingPosterType;
  verifiedBroker?: boolean;
  ownerBrokerLevel?: number;
}): PosterBadge {
  switch (listing.posterType) {
    case 'moi_gioi': {
      if ((listing.ownerBrokerLevel ?? 0) >= 2) {
        return {
          label: POSTER_BADGE_LABEL.brokerPro,
          title: 'Có chứng chỉ hành nghề môi giới bất động sản đã xác thực',
          kind: 'brokerPro',
        };
      }
      if (listing.verifiedBroker || (listing.ownerBrokerLevel ?? 0) >= 1) {
        return {
          label: POSTER_BADGE_LABEL.broker,
          title: 'Môi giới đã xác minh danh tính',
          kind: 'broker',
        };
      }
      return { label: 'Môi giới', title: 'Môi giới chưa xác minh', kind: 'plain' };
    }
    case 'chu_nha':
      return { label: POSTER_BADGE_LABEL.owner, title: 'Chủ nhà đã xác minh', kind: 'owner' };
    default:
      return {
        label: POSTER_BADGE_LABEL.guest,
        title: 'Khách lẻ — có nhu cầu pass trọ hoặc share phòng',
        kind: 'guest',
      };
  }
}
