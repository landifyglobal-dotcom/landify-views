/** Chỉ import từ Server Component (trang chi tiết tin) */
import { getNearbyPlacesAroundAction, type NearbyPlaceAroundItem } from '@/app/actions/nearby-places.actions';
import {
  getServiceCategoriesAction,
  getServicePartnersAction,
} from '@/app/actions/service-partners.actions';
import {
  getMarketPriceStatsAction,
  getNearbyListingsAction,
  type MarketPriceStats,
  type NearbyListingItem,
} from '@/app/actions/user-listings.actions';
import type { SampleRoomListing } from '@/lib/sample-room-listings';
import type { PublicServicePartner, ServiceCategory } from '@/lib/service-partners';

/** Bán kính mặc định của "Tiện ích xung quanh" và "Tin gần đây" trên trang chi tiết */
export const DETAIL_DEFAULT_RADIUS_KM = 3;

/** Số tiện ích lấy theo bán kính — khớp ListingNearbyAmenities */
export function nearbyPlacesLimit(radiusKm: number) {
  return radiusKm <= 1 ? 40 : radiusKm <= 3 ? 60 : 80;
}

export type ListingPriceInsightsData = {
  roomType: MarketPriceStats | null;
  area: MarketPriceStats | null;
  road: MarketPriceStats | null;
};

/**
 * Dữ liệu chỉ-đọc của trang chi tiết tin, lấy sẵn trên server (song song) khi render trang.
 * Trước đây mỗi khối tự gọi server action sau khi trang hiện — Next xếp hàng các action
 * nên 9–14 lượt gọi chạy nối đuôi (~2s). Khối nào lỗi thì để null → khối đó tự tải như cũ.
 */
export type ListingDetailPrefetch = {
  radiusKm: number;
  nearbyPlaces: NearbyPlaceAroundItem[] | null;
  nearbyListings: NearbyListingItem[] | null;
  priceInsights: ListingPriceInsightsData | null;
  servicePartners: {
    wardId: number;
    categories: ServiceCategory[];
    items: PublicServicePartner[];
    total: number;
  } | null;
};

/** Phân tích giá: theo loại phòng (phường → quận → toàn TP), theo khu vực, theo tuyến đường */
export async function loadListingPriceInsights(listing: SampleRoomListing): Promise<ListingPriceInsightsData> {
  const [roomType, area, road] = await Promise.all([
    getMarketPriceStatsAction({
      groupBy: 'roomType',
      wardId: listing.wardId,
      wardName: listing.ward,
      districtId: listing.districtId,
      roomTypeId: listing.roomTypeId,
    })
      .then(async (primary) =>
        primary?.groups?.length
          ? primary
          : getMarketPriceStatsAction({
              groupBy: 'roomType',
              districtId: listing.districtId,
              roomTypeId: listing.roomTypeId,
            }),
      )
      .then(async (secondary) =>
        secondary?.groups?.length
          ? secondary
          : getMarketPriceStatsAction({ groupBy: 'roomType', roomTypeId: listing.roomTypeId }),
      ),
    getMarketPriceStatsAction({
      groupBy: 'ward',
      roomTypeId: listing.roomTypeId,
      districtId: listing.districtId,
      excludeListingId: listing.id,
    }),
    getMarketPriceStatsAction({
      groupBy: 'road',
      wardId: listing.wardId,
      wardName: listing.ward,
      roomTypeId: listing.roomTypeId,
      roadNameId: listing.roadNameId,
      excludeListingId: listing.id,
    }),
  ]);
  return { roomType, area, road };
}

function hasCoords(lat: number, lng: number) {
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) > 1e-4 && Math.abs(lng) > 1e-4;
}

const orNull = <T,>(p: Promise<T>) => p.catch(() => null);

export async function prefetchListingDetail(listing: SampleRoomListing): Promise<ListingDetailPrefetch> {
  const radiusKm = DETAIL_DEFAULT_RADIUS_KM;
  const coords = hasCoords(listing.lat, listing.lng);
  const wardId = Math.trunc(Number(listing.wardId));

  const [nearbyPlaces, nearbyListings, priceInsights, servicePartners] = await Promise.all([
    coords
      ? orNull(
          getNearbyPlacesAroundAction({
            lat: listing.lat,
            lng: listing.lng,
            radiusKm,
            limit: nearbyPlacesLimit(radiusKm),
          }),
        )
      : Promise.resolve([] as NearbyPlaceAroundItem[]),
    coords
      ? orNull(
          getNearbyListingsAction({
            lat: listing.lat,
            lng: listing.lng,
            radiusKm,
            limit: 6,
            excludeListingId: listing.id,
          }),
        )
      : Promise.resolve([] as NearbyListingItem[]),
    orNull(loadListingPriceInsights(listing)),
    wardId > 0
      ? orNull(
          Promise.all([getServiceCategoriesAction(), getServicePartnersAction({ wardId, limit: 4 })]).then(
            ([categories, page]) => ({ wardId, categories, items: page.items, total: page.total }),
          ),
        )
      : Promise.resolve(null),
  ]);

  return { radiusKm, nearbyPlaces, nearbyListings, priceInsights, servicePartners };
}
