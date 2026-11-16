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
      .filter(
        (item) =>
          Number.isFinite(item.lng) &&
          Number.isFinite(item.lat) &&
          Math.abs(item.lng) <= 180 &&
          Math.abs(item.lat) <= 90,
      )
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
