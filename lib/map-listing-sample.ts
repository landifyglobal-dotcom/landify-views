import { maskContactPhone } from '@/lib/contact-phone';
import type { SampleRoomListing } from '@/lib/sample-room-listings';
import type { UserListing } from '@/lib/user-listings';

/** Chuẩn hóa tin từ API sang dữ liệu hiển thị trên bản đồ. */
export function userListingToMapSample(
  item: UserListing,
  revealPhone: boolean,
): SampleRoomListing {
  const {
    ownerAccountId: _o,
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
  return {
    ...sample,
    contactPhone: maskContactPhone(sample.contactPhone, revealPhone),
  };
}
