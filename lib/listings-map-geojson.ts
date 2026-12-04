import type { SampleRoomListing } from '@/lib/sample-room-listings';
import {
  isListingExpired,
  isListingRecentlyPosted,
  LISTING_RECENT_POST_DAYS,
} from '@/lib/user-listings';

export const LISTINGS_SOURCE_ID = 'room-listings';
export const LISTINGS_CLUSTERS_LAYER_ID = 'room-listings-clusters';
export const LISTINGS_CLUSTER_COUNT_LAYER_ID = 'room-listings-cluster-count';
export const LISTINGS_UNCLUSTERED_LAYER_ID = 'room-listings-unclustered';
export const LISTINGS_PRICE_LABEL_LAYER_ID = 'room-listings-price-label';
/** Vòng tròn vùng mờ của tin ẩn vị trí (mức 1 / 2) — vẽ dưới ghim */
export const LISTINGS_PRIVACY_SOURCE_ID = 'room-listings-privacy';
export const LISTINGS_PRIVACY_FILL_LAYER_ID = 'room-listings-privacy-fill';
export const LISTINGS_PRIVACY_LINE_LAYER_ID = 'room-listings-privacy-line';

/** Tin có ghim trên bản đồ: có toạ độ hợp lệ, không phải tin ẩn vị trí đang chờ tính ghim công khai */
export function hasMapPosition(item: SampleRoomListing): boolean {
  return (
    !item.locationPending &&
    Number.isFinite(item.lng) &&
    Number.isFinite(item.lat) &&
    Math.abs(item.lng) <= 180 &&
    Math.abs(item.lat) <= 90
  );
}

/** Đa giác xấp xỉ vòng tròn bán kính radiusM quanh (lng, lat) */
function circlePolygon(lng: number, lat: number, radiusM: number, steps = 48): GeoJSON.Polygon {
  const dLat = radiusM / 111_320;
  const dLng = radiusM / (111_320 * Math.cos((lat * Math.PI) / 180));
  const ring: Array<[number, number]> = [];
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * 2 * Math.PI;
    ring.push([lng + dLng * Math.cos(t), lat + dLat * Math.sin(t)]);
  }
  return { type: 'Polygon', coordinates: [ring] };
}

/** Vùng ước tính của các tin ẩn vị trí — người xem biết ghim chỉ là ước tính trên tuyến đường */
export function privacyCirclesGeoJson(listings: SampleRoomListing[]): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: listings
      .filter((item) => (item.privacyLevel ?? 0) > 0 && (item.privacyRadiusM ?? 0) > 0 && hasMapPosition(item))
      .map((item) => ({
        type: 'Feature' as const,
        geometry: circlePolygon(item.lng, item.lat, item.privacyRadiusM!),
        properties: { id: item.id, level: item.privacyLevel },
      })),
  };
}

export type ListingMapFeatureProps = {
  id: string;
  title: string;
  price: number;
  priceLabel: string;
  area: number;
  roomType: string;
  recent: 0 | 1;
  expired: 0 | 1;
};

function formatPriceShort(value: number): string {
  const trieu = value / 1_000_000;
  const text = new Intl.NumberFormat('vi-VN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: trieu >= 10 ? 1 : 2,
  }).format(trieu);
  return `${text} tr`;
}

export function listingsToGeoJson(listings: SampleRoomListing[]): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: listings
      .filter(hasMapPosition)
      .map((listing) => {
        const recent = isListingRecentlyPosted(listing, LISTING_RECENT_POST_DAYS) ? 1 : 0;
        const expired = isListingExpired(listing) ? 1 : 0;
        const props: ListingMapFeatureProps = {
          id: listing.id,
          title: listing.title,
          price: listing.price,
          priceLabel: formatPriceShort(listing.price),
          area: listing.area,
          roomType: listing.roomType,
          recent: recent as 0 | 1,
          expired: expired as 0 | 1,
        };
        return {
          type: 'Feature' as const,
          geometry: {
            type: 'Point' as const,
            coordinates: [listing.lng, listing.lat],
          },
          properties: props,
        };
      }),
  };
}
