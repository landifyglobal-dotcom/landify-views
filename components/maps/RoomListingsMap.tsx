'use client';

import { ListingRichDescription } from '@/components/listings/ListingRichDescription';
import Image from 'next/image';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { GeoJSONSource, IControl, Map as MapboxMap, MapLayerMouseEvent, Marker } from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import '@mapbox/mapbox-gl-draw/dist/mapbox-gl-draw.css';
import { area as turfArea, booleanPointInPolygon, length as turfLength, point as turfPoint } from '@turf/turf';
import type { Feature, LineString, MultiPolygon, Polygon } from 'geojson';
import type MapboxDraw from '@mapbox/mapbox-gl-draw';

import {
  CAN_THO_MAP_CENTER,
  CAN_THO_MAP_MAX_BOUNDS,
  CAN_THO_MAP_MIN_ZOOM,
  formatAvailableFromLabel,
  formatListingDate,
  formatVnd,
  SAMPLE_ROOM_LISTINGS,
  type SampleRoomListing,
} from '@/lib/sample-room-listings';
import { maskContactPhone } from '@/lib/contact-phone';
import { buildListingPublicPath } from '@/lib/listing-slug';
import {
  baseListingId,
  expandListingsByZone,
  vacancyLabel,
  type ListingZoneItem,
} from '@/lib/listing-zones';
import { BRAND_LOGO, BRAND_LOGO_SIZE, BRAND_NAME } from '@/lib/brand';
import { MapMobileDrawer } from '@/components/maps/MapMobileDrawer';
import { MapServiceFinderPanel } from '@/components/maps/MapServiceFinderPanel';
import { MapAreaServicesPanel, type AreaServicesWard } from '@/components/maps/MapAreaServicesPanel';
import { useEmergencyLayer, type EmergencyMapData } from '@/components/sos/useEmergencyLayer';
import {
  createListingStatusDot,
  LISTING_DOT_ACTIVE_COLOR,
  LISTING_DOT_ACTIVE_STROKE,
  LISTING_DOT_EXPIRED_COLOR,
  LISTING_DOT_EXPIRED_STROKE,
  LISTING_EXPIRED_OPACITY,
} from '@/lib/map-marker';
import { pickListingsForViewport } from '@/lib/map-listing-priority';
import { listingAreaSummary } from '@/lib/listing-area';
import { ListingCodeChip } from '@/components/listings/ListingCodeChip';
import { ImageLightbox } from '@/components/listings/ImageLightbox';
import { getMapAccountAction } from '@/app/actions/map-account-modal.actions';
import { useStableByContent } from '@/lib/use-stable-by-content';
import { MapNotificationRailButton } from '@/components/maps/MapNotificationRailButton';
import { draftFromFilters, type MapFiltersSnapshot, type SearchAlertDraft } from '@/lib/search-alert-draft';
import type { SearchAlert, SearchAlertListing } from '@/lib/search-alerts';
import {
  MapAccountAvatar,
  MapAccountPanel,
  MapAccountRailButton,
  type MapAccount,
} from '@/components/maps/MapAccountMenu';
import { VerifiedLocationBadge } from '@/components/listings/VerifiedLocationBadge';

/*
 * Panel phụ chỉ hiện khi người dùng mở (SOS, dịch vụ công, cảnh báo tìm trọ, thông báo, liên hệ tin) —
 * tải lazy để bundle ban đầu của /maps nhẹ hơn. Có tin / trạng thái ban đầu cần thì vẫn render SSR bình thường.
 */
function PanelLoading() {
  return (
    <div className="flex items-center justify-center gap-2 p-6 text-xs font-medium text-slate-500" role="status">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-200 border-t-[#0F766E]" aria-hidden />
      Đang tải…
    </div>
  );
}
const SosPanel = dynamic(() => import('@/components/sos/SosPanel').then((m) => m.SosPanel), { loading: PanelLoading });
const EmergencyListPanel = dynamic(
  () => import('@/components/sos/EmergencyListPanel').then((m) => m.EmergencyListPanel),
  { loading: PanelLoading },
);
const PublicServiceListPanel = dynamic(
  () => import('@/components/sos/PublicServiceListPanel').then((m) => m.PublicServiceListPanel),
  { loading: PanelLoading },
);
const WardInfoCard = dynamic(() => import('@/components/sos/WardInfoCard').then((m) => m.WardInfoCard));
const MapNotificationsPanel = dynamic(
  () => import('@/components/maps/MapNotificationsPanel').then((m) => m.MapNotificationsPanel),
  { loading: PanelLoading },
);
const MapSearchAlertsPanel = dynamic(
  () => import('@/components/maps/MapSearchAlertsPanel').then((m) => m.MapSearchAlertsPanel),
  { loading: PanelLoading },
);
const ListingContactCard = dynamic(
  () => import('@/components/listings/ListingContactCard').then((m) => m.ListingContactCard),
  { loading: PanelLoading },
);

/** auto = theo thiết lập của từng tin; point / zone = người xem chọn */
type MapViewMode = 'auto' | 'point' | 'zone';
const MAP_VIEW_MODE_STORAGE_KEY = 'landifi-listing-view-mode';

/** Link chi tiết công khai; mục "theo khu" mở đúng khu (?khu=A). */
function listingDetailPath(listing: SampleRoomListing) {
  const path = buildListingPublicPath({
    slug: listing.slug,
    code: listing.code,
    title: listing.title,
    id: baseListingId(listing),
  });
  return listing.zoneCode ? `${path}?khu=${encodeURIComponent(listing.zoneCode)}` : path;
}

/**
 * Chế độ "theo khu": các khu cùng 1 điểm → xếp marker lệch nhẹ quanh điểm gốc (~15m)
 * để không chồng lên nhau trên bản đồ.
 */
function spreadZoneMarkers<T extends SampleRoomListing>(rows: T[]): T[] {
  const groups = new Map<string, number>();
  for (const r of rows) if (r.zoneCode) groups.set(baseListingId(r), (groups.get(baseListingId(r)) ?? 0) + 1);
  const seen = new Map<string, number>();
  return rows.map((r) => {
    if (!r.zoneCode) return r;
    const key = baseListingId(r);
    const total = groups.get(key) ?? 1;
    if (total <= 1) return r;
    const i = seen.get(key) ?? 0;
    seen.set(key, i + 1);
    const angle = (2 * Math.PI * i) / total;
    const meters = 15 + total * 2;
    const dLat = (meters / 111_320) * Math.cos(angle);
    const dLng = (meters / (111_320 * Math.cos((r.lat * Math.PI) / 180))) * Math.sin(angle);
    return { ...r, lat: r.lat + dLat, lng: r.lng + dLng };
  });
}
import { PostListingButton } from '@/components/marketing/PostListingButton';
import type { CanThoWardListItem } from '@/lib/cantho-wards-geo-shared';
import { resolveWardParamToCode, wardSlugByCode } from '@/lib/cantho-wards-geo-shared';
import { normalizeWardName } from '@/lib/ward-listing-counts';
import {
  AMENITY_GROUPS,
  SPECIAL_AMENITIES,
  SPECIAL_AMENITY_NEWLY_BUILT,
  SPECIAL_AMENITY_PASS,
  SPECIAL_AMENITY_SHARED,
  compareListingsByMapPriority,
  formatListingPlaceLine,
  getListingValidityKind,
  isNewlyBuiltListing,
  isPassRoomListing,
  isSharedRoomListing,
  isListingExpired,
  isListingRecentlyPosted,
  LISTING_RECENT_POST_DAYS,
  LISTING_VALIDITY_META,
  compareExpiredLast,
  shouldShowBedrooms,
  shouldShowUnitDetails,
} from '@/lib/user-listings';
import {
  LISTINGS_CLUSTER_COUNT_LAYER_ID,
  LISTINGS_CLUSTERS_LAYER_ID,
  LISTINGS_PRICE_LABEL_LAYER_ID,
  LISTINGS_SOURCE_ID,
  LISTINGS_PRIVACY_SOURCE_ID,
  LISTINGS_PRIVACY_FILL_LAYER_ID,
  LISTINGS_PRIVACY_LINE_LAYER_ID,
  hasMapPosition,
  privacyCirclesGeoJson,
  LISTINGS_UNCLUSTERED_LAYER_ID,
  listingsToGeoJson,
} from '@/lib/listings-map-geojson';
import { LocationPrivacyNote } from '@/components/listings/LocationPrivacyNote';
import type { MapNearbyPlace } from '@/lib/map-nearby-places';
import { getPublicNearbyPlacesForMap } from '@/app/actions/nearby-places.actions';
import { ReportListingButton } from '@/components/listings/ReportListingButton';
import { useSearchAnalyticsLogger } from '@/lib/search-analytics-client';
import {
  asServiceFeeFilter,
  asStringArray,
  loadMapSearchState,
  saveBrowseSearchState,
  saveMapSearchState,
  type PersistedMapSearch,
} from '@/lib/search-ui-storage';
import { CAN_THO_WARDS_NEW } from '@/lib/can-tho-admin-units';
import {
  buildMapSeoUrl,
  mapSeoHref,
  mapSeoMeta,
  relatedMapSeoLinks,
  type MapSeoFilters,
} from '@/lib/map-seo';
import { SearchAlertIcon } from '@/components/icons/SearchAlertIcon';
import {
  availableTourSteps,
  buildMapTourSteps,
  hasSeenMapTour,
  markMapTourSeen,
  MapOnboardingTour,
  type MapTourStep,
} from '@/components/maps/MapOnboardingTour';
import { AmenityGroupIcon, AmenityIcon, FilterIcon, FilterLabel, RoomTypeIcon } from '@/components/icons/FilterIcons';
import { FavoriteHeartIcon, MapFavoritesPanel, type MapFavoriteItem } from '@/components/maps/MapFavoritesPanel';
import { useListingFavorites } from '@/lib/use-listing-favorites';
import { posterBadge } from '@/lib/poster-badge';
import { depositSummary, rentalTermRows } from '@/lib/rental-terms';

function HeartIcon({ filled = false, className }: { filled?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path
        d="M12 21.35 10.55 20.03C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35Z"
        fill={filled ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth={filled ? 0 : 1.7}
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ShareIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden>
      <circle cx="18" cy="5" r="2.4" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="6" cy="12" r="2.4" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="18" cy="19" r="2.4" stroke="currentColor" strokeWidth="1.7" />
      <path d="M8.2 13.2 15.8 17.3M15.8 6.7 8.2 10.8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

/** Copy link trang chi tiết công khai (`/tin-dang-tro/...`). */
async function shareListingCard(listing: SampleRoomListing) {
  const path = listingDetailPath(listing);
  const url = new URL(path, window.location.origin).toString();

  try {
    await navigator.clipboard.writeText(url);
  } catch {
    try {
      const input = document.createElement('input');
      input.value = url;
      input.setAttribute('readonly', '');
      input.style.position = 'fixed';
      input.style.opacity = '0';
      document.body.appendChild(input);
      input.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(input);
      if (!ok) return 'failed' as const;
    } catch {
      return 'failed' as const;
    }
  }

  // Trên mobile: mở share sheet kèm link chi tiết (nếu có).
  try {
    if (typeof navigator.share === 'function') {
      await navigator.share({
        title: listing.title,
        text: `${listing.title} — ${formatVnd(listing.price)}/tháng`,
        url,
      });
      return 'shared' as const;
    }
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      return 'copied' as const;
    }
  }

  return 'copied' as const;
}
const WARD_SOURCE_ID = 'cantho-wards';
const WARD_FILL_ID = 'cantho-wards-fill';
const WARD_LINE_ID = 'cantho-wards-line';
const WARD_HIGHLIGHT_ID = 'cantho-wards-highlight';

const UTILITIES_SOURCE_ID = 'map-utilities';
const UTILITIES_CLUSTERS_LAYER_ID = 'map-utilities-clusters';
const UTILITIES_CLUSTER_COUNT_LAYER_ID = 'map-utilities-cluster-count';
const UTILITIES_POINTS_LAYER_ID = 'map-utilities-points';
const UTILITIES_LABELS_LAYER_ID = 'map-utilities-labels';

const SEARCH_PIN_SOURCE_ID = 'map-search-pin-radius';
const SEARCH_PIN_FILL_ID = 'map-search-pin-radius-fill';
const SEARCH_PIN_LINE_ID = 'map-search-pin-radius-line';
const MEASURE_SEGMENT_SOURCE_ID = 'map-measure-segment-labels';
const MEASURE_SEGMENT_LAYER_ID = 'map-measure-segment-labels-layer';
const MEASURE_VERTEX_SOURCE_ID = 'map-measure-vertex-squares';
const MEASURE_VERTEX_LAYER_ID = 'map-measure-vertex-squares-layer';
const SEARCH_RADIUS_KM_OPTIONS = [1, 3, 5, 7] as const;
type SearchRadiusKm = (typeof SEARCH_RADIUS_KM_OPTIONS)[number];

type SearchPolygon = Polygon | MultiPolygon;

function haversineKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
) {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

function isLngLatInPolygon(lng: number, lat: number, polygon: SearchPolygon) {
  try {
    return booleanPointInPolygon(turfPoint([lng, lat]), polygon);
  } catch {
    return false;
  }
}

function isLngLatInSpatialScope(
  lng: number,
  lat: number,
  scope: {
    searchPin: { lat: number; lng: number } | null;
    searchRadiusKm: number;
    searchPolygon: SearchPolygon | null;
  },
) {
  if (scope.searchPolygon) {
    return isLngLatInPolygon(lng, lat, scope.searchPolygon);
  }
  if (scope.searchPin) {
    return haversineKm(scope.searchPin, { lat, lng }) <= scope.searchRadiusKm;
  }
  return true;
}

function formatMeasureDistance(km: number) {
  if (!Number.isFinite(km) || km < 0) return '0 m';
  if (km < 1) return `${Math.round(km * 1000)} m`;
  const text = km < 10 ? km.toFixed(2) : km.toFixed(1);
  return `${text.replace('.', ',')} km`;
}

type MeasureSegmentInfo = {
  km: number;
  mid: [number, number];
};

function buildMeasureSegments(coords: number[][]): MeasureSegmentInfo[] {
  const segments: MeasureSegmentInfo[] = [];
  for (let i = 1; i < coords.length; i += 1) {
    const a = coords[i - 1];
    const b = coords[i];
    if (!Array.isArray(a) || !Array.isArray(b) || a.length < 2 || b.length < 2) continue;
    try {
      const km = turfLength(
        {
          type: 'Feature',
          properties: {},
          geometry: { type: 'LineString', coordinates: [a, b] },
        },
        { units: 'kilometers' },
      );
      if (!Number.isFinite(km) || km <= 0) continue;
      segments.push({
        km,
        mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
      });
    } catch {
      // ignore segment
    }
  }
  return segments;
}

function measureSegmentsToGeoJson(segments: MeasureSegmentInfo[]): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: segments.map((segment) => ({
      type: 'Feature' as const,
      properties: {
        label: formatMeasureDistance(segment.km),
      },
      geometry: {
        type: 'Point' as const,
        coordinates: segment.mid,
      },
    })),
  };
}

function measureVerticesToGeoJson(coords: number[][]): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: coords
      .filter((coord) => Array.isArray(coord) && coord.length >= 2)
      .map((coord, index) => ({
        type: 'Feature' as const,
        properties: { index },
        geometry: {
          type: 'Point' as const,
          coordinates: [coord[0], coord[1]],
        },
      })),
  };
}

function ensureMeasureSquareImage(map: MapboxMap) {
  if (map.hasImage('measure-vertex-square')) return;
  const size = 16;
  const data = new Uint8Array(size * size * 4);
  const fill = [245, 158, 11, 255];
  const stroke = [15, 23, 42, 255];
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const i = (y * size + x) * 4;
      const isStroke = x < 2 || y < 2 || x >= size - 2 || y >= size - 2;
      const color = isStroke ? stroke : fill;
      data[i] = color[0];
      data[i + 1] = color[1];
      data[i + 2] = color[2];
      data[i + 3] = color[3];
    }
  }
  map.addImage('measure-vertex-square', { width: size, height: size, data }, { pixelRatio: 2 });
}

function ensureMeasureSegmentLabelLayers(map: MapboxMap) {
  ensureMeasureSquareImage(map);
  if (!map.getSource(MEASURE_SEGMENT_SOURCE_ID)) {
    map.addSource(MEASURE_SEGMENT_SOURCE_ID, {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] },
    });
  }
  if (!map.getSource(MEASURE_VERTEX_SOURCE_ID)) {
    map.addSource(MEASURE_VERTEX_SOURCE_ID, {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] },
    });
  }
  if (!map.getLayer(MEASURE_VERTEX_LAYER_ID)) {
    map.addLayer({
      id: MEASURE_VERTEX_LAYER_ID,
      type: 'symbol',
      source: MEASURE_VERTEX_SOURCE_ID,
      layout: {
        'icon-image': 'measure-vertex-square',
        'icon-size': 1,
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
      },
    });
  }
  if (!map.getLayer(MEASURE_SEGMENT_LAYER_ID)) {
    map.addLayer({
      id: MEASURE_SEGMENT_LAYER_ID,
      type: 'symbol',
      source: MEASURE_SEGMENT_SOURCE_ID,
      layout: {
        'text-field': ['get', 'label'],
        'text-size': 11,
        'text-anchor': 'center',
        'text-offset': [0, -0.15],
        'text-allow-overlap': true,
        'text-ignore-placement': true,
      },
      paint: {
        'text-color': '#ffffff',
        'text-halo-color': '#0b1220',
        'text-halo-width': 2.2,
        'text-halo-blur': 0.2,
      },
    });
  }
}

function setMeasureSegmentLabels(map: MapboxMap, coords: number[][]) {
  ensureMeasureSegmentLabelLayers(map);
  const segmentSource = map.getSource(MEASURE_SEGMENT_SOURCE_ID) as GeoJSONSource | undefined;
  const vertexSource = map.getSource(MEASURE_VERTEX_SOURCE_ID) as GeoJSONSource | undefined;
  segmentSource?.setData(measureSegmentsToGeoJson(buildMeasureSegments(coords)));
  vertexSource?.setData(measureVerticesToGeoJson(coords));
}

function clearMeasureSegmentLabels(map: MapboxMap) {
  const segmentSource = map.getSource(MEASURE_SEGMENT_SOURCE_ID) as GeoJSONSource | undefined;
  const vertexSource = map.getSource(MEASURE_VERTEX_SOURCE_ID) as GeoJSONSource | undefined;
  segmentSource?.setData({ type: 'FeatureCollection', features: [] });
  vertexSource?.setData({ type: 'FeatureCollection', features: [] });
}

function searchRadiusPolygon(
  lng: number,
  lat: number,
  radiusKm: number,
  steps = 64,
): GeoJSON.Feature<GeoJSON.Polygon> {
  const coords: [number, number][] = [];
  const earthKm = 6371;
  for (let i = 0; i <= steps; i += 1) {
    const bearing = (i / steps) * Math.PI * 2;
    const lat1 = (lat * Math.PI) / 180;
    const lng1 = (lng * Math.PI) / 180;
    const ang = radiusKm / earthKm;
    const lat2 = Math.asin(
      Math.sin(lat1) * Math.cos(ang) + Math.cos(lat1) * Math.sin(ang) * Math.cos(bearing),
    );
    const lng2 =
      lng1 +
      Math.atan2(
        Math.sin(bearing) * Math.sin(ang) * Math.cos(lat1),
        Math.cos(ang) - Math.sin(lat1) * Math.sin(lat2),
      );
    coords.push([(lng2 * 180) / Math.PI, (lat2 * 180) / Math.PI]);
  }
  return {
    type: 'Feature',
    properties: {},
    geometry: { type: 'Polygon', coordinates: [coords] },
  };
}

function ensureSearchPinRadiusLayers(map: MapboxMap) {
  if (!map.getSource(SEARCH_PIN_SOURCE_ID)) {
    map.addSource(SEARCH_PIN_SOURCE_ID, {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] },
    });
  }
  // Chỉ giữ viền (không tô nền) — gỡ fill nếu còn từ phiên bản cũ
  if (map.getLayer(SEARCH_PIN_FILL_ID)) {
    map.removeLayer(SEARCH_PIN_FILL_ID);
  }
  if (!map.getLayer(SEARCH_PIN_LINE_ID)) {
    map.addLayer({
      id: SEARCH_PIN_LINE_ID,
      type: 'line',
      source: SEARCH_PIN_SOURCE_ID,
      paint: {
        'line-color': '#F59E0B',
        'line-width': 4,
        'line-opacity': 1,
        'line-dasharray': [2.2, 1],
      },
    });
  } else {
    map.setPaintProperty(SEARCH_PIN_LINE_ID, 'line-color', '#F59E0B');
    map.setPaintProperty(SEARCH_PIN_LINE_ID, 'line-width', 4);
    map.setPaintProperty(SEARCH_PIN_LINE_ID, 'line-opacity', 1);
    map.setPaintProperty(SEARCH_PIN_LINE_ID, 'line-dasharray', [2.2, 1]);
  }
}

function createSearchPinElement() {
  const el = document.createElement('div');
  el.style.cssText = [
    'width:28px',
    'height:36px',
    'cursor:grab',
    'filter:drop-shadow(0 2px 6px rgba(15,23,42,0.35))',
  ].join(';');
  el.innerHTML = `<svg viewBox="0 0 28 36" width="28" height="36" aria-hidden="true">
    <path d="M14 1.5c-6.2 0-11.2 5-11.2 11.2 0 8.4 11.2 21.3 11.2 21.3s11.2-12.9 11.2-21.3C25.2 6.5 20.2 1.5 14 1.5Z" fill="#F59E0B" stroke="#0f172a" stroke-width="1.4"/>
    <circle cx="14" cy="12.5" r="4.2" fill="#0f172a"/>
  </svg>`;
  return el;
}

const UTILITY_KIND_PALETTE = [
  '#2563eb',
  '#059669',
  '#d97706',
  '#db2777',
  '#7c3aed',
  '#0891b2',
  '#ea580c',
  '#4f46e5',
  '#16a34a',
  '#be185d',
  '#0d9488',
  '#c026d3',
] as const;

const UTILITY_KIND_LABELS: Record<string, string> = {
  'amenity:atm': 'ATM',
  'amenity:bank': 'Ngân hàng',
  'amenity:bus_station': 'Bến xe buýt',
  'amenity:clinic': 'Phòng khám',
  'amenity:hospital': 'Bệnh viện',
  'amenity:marketplace': 'Chợ',
  'amenity:motorcycle_parking': 'Bãi giữ xe máy',
  'amenity:parking': 'Bãi đỗ xe',
  'amenity:pharmacy': 'Nhà thuốc',
  'amenity:place_of_worship': 'Nơi thờ tự',
  'amenity:school': 'Trường học',
  'amenity:university': 'Đại học',
  'amenity:college': 'Cao đẳng',
  'amenity:kindergarten': 'Mẫu giáo',
  'amenity:cafe': 'Quán cà phê',
  'amenity:restaurant': 'Nhà hàng',
  'amenity:fast_food': 'Đồ ăn nhanh',
  'amenity:fuel': 'Cây xăng',
  'amenity:police': 'Công an',
  'amenity:post_office': 'Bưu điện',
  'amenity:supermarket': 'Siêu thị',
  'amenity:convenience': 'Cửa hàng tiện lợi',
  'amenity:toilet': 'Nhà vệ sinh',
  'amenity:library': 'Thư viện',
  'amenity:park': 'Công viên',
  'leisure:park': 'Công viên',
  'shop:supermarket': 'Siêu thị',
  'shop:convenience': 'Cửa hàng tiện lợi',
  'shop:mall': 'Trung tâm thương mại',
  'highway:bus_stop': 'Trạm xe buýt',
};

function utilityKindSlug(kind: string) {
  const trimmed = kind.trim();
  const colon = trimmed.indexOf(':');
  return (colon >= 0 ? trimmed.slice(colon + 1) : trimmed).replace(/_/g, ' ');
}

function utilityKindLabel(kind: string) {
  const mapped = UTILITY_KIND_LABELS[kind.trim().toLowerCase()];
  if (mapped) return mapped;
  const slug = utilityKindSlug(kind);
  if (!slug) return kind || 'Khác';
  return slug.replace(/\b\w/g, (ch) => ch.toLocaleUpperCase('vi-VN'));
}

function utilityKindColor(kind: string, orderedKinds: string[]) {
  const index = Math.max(0, orderedKinds.indexOf(kind));
  return UTILITY_KIND_PALETTE[index % UTILITY_KIND_PALETTE.length];
}

function utilityPointColorExpression(orderedKinds: string[]): unknown {
  if (!orderedKinds.length) return '#2563eb';
  const expr: unknown[] = ['match', ['get', 'kind']];
  for (const kind of orderedKinds) {
    expr.push(kind, utilityKindColor(kind, orderedKinds));
  }
  expr.push('#2563eb');
  return expr;
}

const DEFAULT_PRICE_MIN = 0;
const DEFAULT_PRICE_MAX = 50_000_000;
const PRICE_STEP = 100_000;
/** Panel danh sách: hiện 15 tin, lướt tới cuối nạp thêm 15, tối đa 45 — xem thêm ở /tin-dang-tro */
const LIST_BATCH = 15;
const LIST_MAX = 45;

type ListSortKey = 'featured' | 'newest' | 'price_asc' | 'price_desc' | 'area_desc';

const LIST_SORT_OPTIONS: { key: ListSortKey; label: string }[] = [
  { key: 'featured', label: 'Nổi bật' },
  { key: 'newest', label: 'Mới nhất' },
  { key: 'price_asc', label: 'Giá tăng' },
  { key: 'price_desc', label: 'Giá giảm' },
  { key: 'area_desc', label: 'Diện tích' },
];

function ListingValidityBadge({
  listing,
  compact = false,
}: {
  listing: SampleRoomListing;
  compact?: boolean;
}) {
  const kind = getListingValidityKind(listing);
  // “Còn hạn” là mặc định — chỉ nổi badge cho vừa đăng / hết hạn
  if (kind === 'valid') return null;
  const meta = LISTING_VALIDITY_META[kind];
  return (
    <span
      className={`inline-flex items-center rounded-full font-bold ${
        compact ? 'px-1.5 py-0.5 text-[9px]' : 'px-2 py-0.5 text-[10px]'
      } ${meta.className}`}
    >
      {meta.label}
    </span>
  );
}

function ListingHighlightBadges({ listing }: { listing: SampleRoomListing }) {
  const badges: { key: string; label: string; className: string }[] = [];
  if (isNewlyBuiltListing(listing)) {
    badges.push({
      key: 'new',
      label: SPECIAL_AMENITY_NEWLY_BUILT,
      className: 'bg-amber-100 text-amber-900',
    });
  }
  if (isSharedRoomListing(listing)) {
    badges.push({
      key: 'shared',
      label: SPECIAL_AMENITY_SHARED,
      className: 'bg-sky-50 text-sky-800',
    });
  }
  if (isPassRoomListing(listing)) {
    badges.push({
      key: 'pass',
      label: SPECIAL_AMENITY_PASS,
      className: 'bg-violet-50 text-violet-800',
    });
  }
  if (!badges.length) return null;
  return (
    <>
      {badges.map((badge) => (
        <span
          key={badge.key}
          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${badge.className}`}
        >
          {badge.label}
        </span>
      ))}
    </>
  );
}

function formatPostedAgo(postedAt?: string, now = new Date()): string {
  if (!postedAt) return '';
  const raw = postedAt.trim();
  const d = new Date(raw.length <= 10 ? `${raw}T00:00:00` : raw);
  if (!Number.isFinite(d.getTime())) return '';
  const diffMs = now.getTime() - d.getTime();
  if (diffMs < 60_000) return 'Vừa đăng';
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return `${mins} phút trước`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} giờ trước`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} ngày trước`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} tháng trước`;
  const years = Math.floor(months / 12);
  return `${years} năm trước`;
}

function MapListingCard({
  listing,
  active,
  isFavorite,
  isLoggedIn = false,
  onOpen,
  onToggleFavorite,
}: {
  listing: SampleRoomListing;
  active: boolean;
  isFavorite: boolean;
  isLoggedIn?: boolean;
  onOpen: () => void;
  onToggleFavorite: () => void;
}) {
  const thumb = listing.images[0];
  const validity = getListingValidityKind(listing);
  const place = formatListingPlaceLine(listing);
  const postedAgo = formatPostedAgo(listing.postedAt);
  const isExpired = validity === 'expired';
  const [shareHint, setShareHint] = useState<string | null>(null);

  const onShare = async () => {
    const result = await shareListingCard(listing);
    if (result === 'copied' || result === 'shared') {
      setShareHint('Đã copy link');
      window.setTimeout(() => setShareHint(null), 1600);
    } else if (result === 'failed') {
      setShareHint('Không copy được');
      window.setTimeout(() => setShareHint(null), 1600);
    }
  };

  return (
    <div
      className={`relative overflow-hidden rounded-xl border transition ${
        active
          ? 'border-[#115E59]/50 bg-[#f3faf7] shadow-[inset_3px_0_0_0_#115E59]'
          : 'border-slate-200/90 bg-white hover:border-slate-300 hover:bg-slate-50/80'
      } ${isExpired ? 'opacity-75' : ''}`}
    >
      <div className="flex gap-3 p-2.5">
        <button
          type="button"
          onClick={onOpen}
          className="relative h-[4.75rem] w-[4.75rem] shrink-0 overflow-hidden rounded-lg bg-slate-100"
          aria-label={`Xem ${listing.title}`}
        >
          {thumb ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={thumb} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-[9px] font-semibold text-slate-400">
              N/A
            </div>
          )}
          {validity === 'recent' ? (
            <span className="absolute top-1 left-1 rounded-md bg-[#e11d48] px-1.5 py-0.5 text-[9px] font-bold leading-none text-white shadow-sm">
              Mới
            </span>
          ) : null}
          {isExpired ? (
            <span className="absolute inset-x-0 bottom-0 bg-slate-900/70 py-0.5 text-center text-[9px] font-semibold text-white">
              Hết hạn
            </span>
          ) : vacancyLabel(listing) ? (
            <span
              className={`absolute inset-x-0 bottom-0 py-0.5 text-center text-[9px] font-semibold text-white ${
                listing.isFull ? 'bg-slate-700/85' : 'bg-emerald-600/90'
              }`}
            >
              {vacancyLabel(listing)}
            </span>
          ) : null}
        </button>

        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-start gap-1">
            <button
              type="button"
              onClick={onOpen}
              className="min-w-0 flex-1 text-left"
            >
              <p className="line-clamp-2 text-[13px] font-semibold leading-snug text-slate-900">
                {listing.title}
              </p>
            </button>
            <div className="relative -mr-0.5 flex shrink-0 items-center rounded-full border border-slate-200/80 bg-white/90 p-0.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  void onShare();
                }}
                className="inline-flex h-6 w-6 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-[#115E59]"
                title="Chia sẻ"
                aria-label="Chia sẻ link tin"
              >
                <ShareIcon className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleFavorite();
                }}
                className={`inline-flex h-6 w-6 items-center justify-center rounded-full transition ${
                  isFavorite
                    ? 'bg-rose-500 text-white'
                    : 'text-slate-500 hover:bg-slate-100 hover:text-rose-500'
                }`}
                title={isFavorite ? 'Bỏ lưu' : 'Lưu'}
                aria-label={isFavorite ? 'Bỏ yêu thích' : 'Lưu yêu thích'}
                aria-pressed={isFavorite}
              >
                <HeartIcon filled={isFavorite} className="h-3.5 w-3.5" />
              </button>
              <ReportListingButton
                listingId={listing.id}
                isLoggedIn={isLoggedIn}
                variant="icon"
                iconSize="sm"
                className="!h-6 !w-6"
                onClickCapture={(e) => e.stopPropagation()}
              />
              {shareHint ? (
                <span className="pointer-events-none absolute top-full right-0 z-10 mt-1 whitespace-nowrap rounded-md bg-slate-800 px-1.5 py-0.5 text-[9px] font-semibold text-white shadow">
                  {shareHint}
                </span>
              ) : null}
            </div>
          </div>

          <button type="button" onClick={onOpen} className="mt-1 min-w-0 flex-1 text-left">
            <p className="truncate text-[11px] leading-snug text-slate-500">
              <span className="font-medium text-slate-600">{place}</span>
              <span className="text-slate-300"> · </span>
              {listing.area} m²
              <span className="text-slate-300"> · </span>
              {listing.roomType}
            </p>
            <div className="mt-1.5 flex items-baseline justify-between gap-2">
              <p className="min-w-0 truncate text-[13px] font-bold tabular-nums leading-none text-[#115E59]">
                {formatVnd(listing.price)}
                <span className="ml-0.5 text-[10px] font-medium text-slate-400">/tháng</span>
              </p>
              {postedAgo ? (
                <p className="shrink-0 text-[10px] font-medium text-slate-400">{postedAgo}</p>
              ) : null}
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}

function utilitiesToGeoJson(places: MapNearbyPlace[]): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: places
      .filter((item) => Number.isFinite(item.lat) && Number.isFinite(item.lng))
      .map((item) => ({
        type: 'Feature' as const,
        geometry: {
          type: 'Point' as const,
          coordinates: [item.lng, item.lat],
        },
        properties: {
          id: item.id,
          name: item.name,
          kind: item.kind,
          label: item.name?.trim() || utilityKindLabel(item.kind),
        },
      })),
  };
}

function ensureUtilitiesClusterLayers(map: MapboxMap) {
  if (map.getSource(UTILITIES_SOURCE_ID)) return;

  map.addSource(UTILITIES_SOURCE_ID, {
    type: 'geojson',
    data: { type: 'FeatureCollection', features: [] },
    cluster: true,
    clusterMaxZoom: 13,
    clusterRadius: 50,
  });

  map.addLayer({
    id: UTILITIES_CLUSTERS_LAYER_ID,
    type: 'circle',
    source: UTILITIES_SOURCE_ID,
    filter: ['has', 'point_count'],
    paint: {
      'circle-color': '#2563eb',
      'circle-radius': ['step', ['get', 'point_count'], 14, 20, 18, 60, 24],
      'circle-stroke-width': 2,
      'circle-stroke-color': '#ffffff',
      'circle-opacity': 0.92,
    },
  });

  map.addLayer({
    id: UTILITIES_CLUSTER_COUNT_LAYER_ID,
    type: 'symbol',
    source: UTILITIES_SOURCE_ID,
    filter: ['has', 'point_count'],
    layout: {
      'text-field': ['get', 'point_count_abbreviated'],
      'text-size': 11,
      'text-allow-overlap': true,
    },
    paint: { 'text-color': '#ffffff' },
  });

  map.addLayer({
    id: UTILITIES_POINTS_LAYER_ID,
    type: 'circle',
    source: UTILITIES_SOURCE_ID,
    filter: ['!', ['has', 'point_count']],
    paint: {
      'circle-color': '#2563eb',
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 4, 14, 6, 17, 8],
      'circle-stroke-width': 2,
      'circle-stroke-color': '#ffffff',
      'circle-opacity': 0.95,
    },
  });

  map.addLayer({
    id: UTILITIES_LABELS_LAYER_ID,
    type: 'symbol',
    source: UTILITIES_SOURCE_ID,
    filter: ['!', ['has', 'point_count']],
    minzoom: 13,
    layout: {
      'text-field': ['get', 'label'],
      'text-size': 11,
      'text-offset': [0, 1.15],
      'text-anchor': 'top',
      'text-max-width': 12,
      'text-allow-overlap': false,
    },
    paint: {
      // Satellite mixed light/dark: white fill + thick dark halo
      'text-color': '#ffffff',
      'text-halo-color': '#0b1220',
      'text-halo-width': 2.6,
      'text-halo-blur': 0.2,
      'text-opacity': 1,
    },
  });
}

function setUtilitiesLayerVisibility(map: MapboxMap, visible: boolean) {
  const visibility = visible ? 'visible' : 'none';
  for (const id of [
    UTILITIES_CLUSTERS_LAYER_ID,
    UTILITIES_CLUSTER_COUNT_LAYER_ID,
    UTILITIES_POINTS_LAYER_ID,
    UTILITIES_LABELS_LAYER_ID,
  ]) {
    if (map.getLayer(id)) {
      map.setLayoutProperty(id, 'visibility', visibility);
    }
  }
}

type AppliedFilters = {
  /** Mã xã/phường (ma_xa) hoặc 'all' */
  ward: string;
  roomTypes: string[];
  priceMin: number;
  priceMax: number;
  areaMin: number;
  amenities: string[];
  serviceFeeFilter: 'all' | 'yes' | 'no';
};

/** URL SEO → bộ lọc bản đồ */
function seoToApplied(f: MapSeoFilters): AppliedFilters {
  return {
    ward: f.wardCode ?? 'all',
    roomTypes: [...f.roomTypes],
    priceMin: f.priceMin,
    priceMax: f.priceMax ?? DEFAULT_PRICE_MAX,
    areaMin: f.areaMin,
    amenities: [...f.amenities],
    serviceFeeFilter: f.serviceFee,
  };
}

/** Bộ lọc bản đồ → URL SEO (giá ≥ trần thanh trượt = không giới hạn trên) */
function appliedToSeo(a: AppliedFilters, priceCeiling: number): MapSeoFilters {
  return {
    roomTypes: a.roomTypes,
    wardCode: a.ward && a.ward !== 'all' && /^\d+$/.test(a.ward) ? a.ward : null,
    priceMin: a.priceMin,
    priceMax: a.priceMax >= Math.min(priceCeiling, DEFAULT_PRICE_MAX) ? null : a.priceMax,
    areaMin: a.areaMin,
    amenities: a.amenities,
    serviceFee: a.serviceFeeFilter,
  };
}

type WardGeoFeature = {
  properties?: { ma_xa?: string; ten_xa?: string };
  geometry?: { type?: string; coordinates?: unknown };
};

function resolveStoredWardCode(
  raw: string,
  wardOptions: CanThoWardListItem[],
): string {
  const v = String(raw || '').trim();
  if (!v || v === 'all') return 'all';
  const code = resolveWardParamToCode(v, wardOptions);
  return code || v;
}

function listingMatchesWardCode(
  item: SampleRoomListing,
  wardCode: string,
  wardOptions: CanThoWardListItem[],
  wardFeatures: WardGeoFeature[],
): boolean {
  if (item.wardId && String(item.wardId) === wardCode) return true;

  const wardMeta = wardOptions.find((w) => w.code === wardCode);
  if (wardMeta?.name && item.ward === wardMeta.name) return true;
  if (wardMeta?.name && normalizeWardName(item.ward) === normalizeWardName(wardMeta.name)) {
    return true;
  }

  const feature = wardFeatures.find(
    (f) => String(f.properties?.ma_xa || '').trim() === wardCode,
  );
  if (!feature?.geometry) return false;
  const geom = feature.geometry;
  if (geom.type !== 'Polygon' && geom.type !== 'MultiPolygon') return false;

  const lat = Number(item.lat);
  const lng = Number(item.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;

  try {
    return booleanPointInPolygon(
      turfPoint([lng, lat]),
      feature as Feature<Polygon | MultiPolygon>,
    );
  } catch {
    return false;
  }
}

function isSearchRadiusKm(value: unknown): value is SearchRadiusKm {
  return (
    typeof value === 'number' &&
    (SEARCH_RADIUS_KM_OPTIONS as readonly number[]).includes(value)
  );
}

function isListSortKey(value: unknown): value is ListSortKey {
  return (
    value === 'featured' ||
    value === 'newest' ||
    value === 'price_asc' ||
    value === 'price_desc' ||
    value === 'area_desc'
  );
}

function isSearchPolygon(value: unknown): value is SearchPolygon {
  if (!value || typeof value !== 'object') return false;
  const t = (value as { type?: string }).type;
  return t === 'Polygon' || t === 'MultiPolygon';
}

/**
 * Trạng thái phiên của bản đồ — chỉ dùng khi tải lại đúng URL đã lưu (F5 / quay lại trang).
 * Gõ / mở URL khác (vd. xoá đường dẫn về /maps) → bỏ qua, để URL quyết định bộ lọc.
 */
function readPersistedMapSearch(): PersistedMapSearch | null {
  const data = loadMapSearchState();
  if (!data || typeof window === 'undefined') return null;
  return data.href === `${window.location.pathname}${window.location.search}` ? data : null;
}


type MarkerVisualMode = 'dot' | 'price' | 'detail';

const HTML_MARKER_CAP = 180;
/** Zoom < mức này: GeoJSON cluster. Zoom ≥ mức này: HTML marker thích ứng. */
const CLUSTER_BELOW_ZOOM = 10;
/** Từ mức zoom này luôn hiện bong bóng chi tiết (giá + DTSD + loại phòng) */
const DETAIL_MARKER_MIN_ZOOM = 15;
/** Zoom < mức này: ẩn tiện ích để làm nổi tin đăng. */
const UTILITIES_MIN_ZOOM = 10;

function formatPriceTrieu(value: number): string {
  const trieu = value / 1_000_000;
  const text = new Intl.NumberFormat('vi-VN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: trieu >= 10 ? 1 : 2,
  }).format(trieu);
  return `${text} tr`;
}

function resolveMarkerVisualMode(
  zoom: number,
  listingCount: number,
  opts?: { showPrices?: boolean; forceDetail?: boolean },
): MarkerVisualMode {
  if (opts?.forceDetail) return 'detail';
  if (opts?.showPrices === false) return 'dot';
  if (zoom < 12 || (zoom < 13 && listingCount >= 8)) return 'dot';
  // Zoom sâu: luôn hiện bong bóng chi tiết (giá + DTSD + loại phòng) dù nhiều tin
  if (zoom >= DETAIL_MARKER_MIN_ZOOM) return 'detail';
  if (zoom < 14.2 || listingCount >= 18) return 'price';
  return 'detail';
}

function createPriceMarkerElement(
  listing: SampleRoomListing,
  active: boolean,
  mode: MarkerVisualMode,
): HTMLDivElement {
  const el = document.createElement('div');
  el.className = 'room-map-marker';
  el.dataset.mode = mode;
  el.setAttribute('role', 'button');
  el.setAttribute('tabindex', '0');
  const recent = isListingRecentlyPosted(listing, LISTING_RECENT_POST_DAYS);
  const expired = isListingExpired(listing);
  // Tin hết hạn (không chọn) chìm xuống: nền nhạt, mờ, nằm dưới tin hoạt động
  const faded = expired && !active;
  const bubbleBg = active ? '#FFF8E0' : faded ? '#F1EEE4' : '#ffffff';

  el.setAttribute('aria-label', expired ? `${listing.title} (hết hạn)` : listing.title);
  el.style.cssText = [
    'cursor:pointer',
    'margin:0',
    'padding:0',
    'border:0',
    'background:transparent',
    'line-height:0',
    'font-size:0',
    `z-index:${active ? 6 : faded ? 0 : 2}`,
  ].join(';');

  const column = document.createElement('div');
  column.className = 'room-map-marker-content';
  column.style.cssText = [
    'position:relative',
    'display:flex',
    'flex-direction:column',
    'align-items:center',
    'width:max-content',
    'line-height:0',
    'font-size:0',
  ]
    .filter(Boolean)
    .join(';');

  if (mode === 'dot') {
    // Điểm màu: vàng = tin hoạt động, vàng xám = hết hạn; tâm điểm = toạ độ (anchor center)
    column.append(
      // Tin hoạt động: lõi vàng + vòng đỏ lồng nhau
      createListingStatusDot(active ? 22 : 16, {
        expired,
        ring: expired ? 2 : active ? 2 : 1.5,
        selected: active,
      }),
    );
    el.append(column);
    return el;
  }

  if (mode === 'price') {
    const pill = document.createElement('div');
    pill.style.cssText = [
      'position:relative',
      'display:inline-flex',
      'align-items:center',
      'gap:5px',
      'padding:4px 8px',
      'border-radius:9999px',
      `background:${bubbleBg}`,
      `box-shadow:0 2px 8px rgba(15,23,42,0.2)${
        active ? ', 0 0 0 2px #F59E0B' : ', 0 0 0 1px rgba(15,23,42,0.08)'
      }`,
      'font-family:system-ui,sans-serif',
      'line-height:normal',
      'font-size:11px',
    ].join(';');

    // Chấm trạng thái: vàng viền đỏ = hoạt động, vàng xám = hết hạn
    const dot = createListingStatusDot(10, { expired, ring: 1.5, halo: false });

    const price = document.createElement('span');
    price.textContent = formatPriceTrieu(listing.price);
    price.style.cssText =
      `color:${faded ? '#475569' : '#0f172a'};font-size:11px;font-weight:${
        faded ? 700 : 800
      };line-height:1;white-space:nowrap;letter-spacing:-0.01em`;

    pill.append(dot, price);

    if (recent) {
      const badge = document.createElement('span');
      badge.textContent = 'Mới';
      badge.style.cssText = [
        'position:absolute',
        'top:-7px',
        'left:-4px',
        'padding:1px 5px',
        'border-radius:9999px',
        'background:#e11d48',
        'color:#fff',
        'font-size:8px',
        'font-weight:800',
        'line-height:1.2',
        'pointer-events:none',
      ].join(';');
      pill.append(badge);
    }

    const tail = document.createElement('span');
    tail.setAttribute('aria-hidden', 'true');
    tail.style.cssText = [
      'display:block',
      'width:0',
      'height:0',
      'border-left:5px solid transparent',
      'border-right:5px solid transparent',
      `border-top:6px solid ${bubbleBg}`,
    ].join(';');

    column.append(pill, tail);
    el.append(column);
    return el;
  }

  // detail
  const wrap = document.createElement('div');
  wrap.style.cssText = [
    'position:relative',
    'display:inline-flex',
    'align-items:center',
    'gap:7px',
    'padding:7px 11px 7px 9px',
    'border-radius:14px',
    `background:${bubbleBg}`,
    `box-shadow:0 4px 14px rgba(15,23,42,0.18)${
      active ? ', 0 0 0 2px #F59E0B' : ', 0 0 0 1px rgba(15,23,42,0.08)'
    }`,
    'font-family:system-ui,sans-serif',
    'line-height:normal',
    'font-size:12px',
  ].join(';');

  // Chấm trạng thái: vàng viền đỏ = hoạt động, vàng xám = hết hạn
  const statusDot = createListingStatusDot(12, { expired, ring: 1.5, halo: false });

  const texts = document.createElement('span');
  texts.style.cssText =
    'display:flex;flex-direction:column;align-items:flex-start;gap:1px;min-width:0;line-height:normal';

  const primary = document.createElement('span');
  primary.textContent = `${formatPriceTrieu(listing.price)}/tháng`;
  primary.style.cssText = [
    'display:block',
    `color:${faded ? '#475569' : '#0f172a'}`,
    'font-size:12px',
    'font-weight:800',
    'line-height:1.15',
    'letter-spacing:-0.01em',
    'white-space:nowrap',
  ].join(';');

  const secondary = document.createElement('span');
  // DTSD (diện tích sử dụng = listing.area) · loại phòng
  secondary.textContent = [
    listing.area > 0
      ? `DTSD ${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(listing.area)} m²`
      : '',
    listing.roomType?.trim() ?? '',
  ]
    .filter(Boolean)
    .join(' · ');
  secondary.style.cssText = [
    'display:block',
    'color:#6b7280',
    'font-size:10px',
    'font-weight:500',
    'line-height:1.15',
    'white-space:nowrap',
    'max-width:170px',
    'overflow:hidden',
    'text-overflow:ellipsis',
  ].join(';');

  texts.append(primary, secondary);
  wrap.append(statusDot, texts);

  if (recent) {
    const badge = document.createElement('span');
    badge.textContent = 'Mới';
    badge.style.cssText = [
      'position:absolute',
      'top:-8px',
      'left:-6px',
      'z-index:2',
      'padding:2px 6px',
      'border-radius:9999px',
      'background:#e11d48',
      'color:#fff',
      'font-size:9px',
      'font-weight:800',
      'line-height:1.2',
      'letter-spacing:0.01em',
      'box-shadow:0 1px 4px rgba(225,29,72,0.35)',
      'pointer-events:none',
      'font-family:system-ui,sans-serif',
    ].join(';');
    wrap.append(badge);
  }

  const tail = document.createElement('span');
  tail.setAttribute('aria-hidden', 'true');
  tail.style.cssText = [
    'display:block',
    'width:0',
    'height:0',
    'margin:0',
    'padding:0',
    'border-left:7px solid transparent',
    'border-right:7px solid transparent',
    `border-top:8px solid ${bubbleBg}`,
  ].join(';');

  column.append(wrap, tail);
  el.append(column);
  return el;
}

/** Thông số phòng ở panel chi tiết: diện tích phòng (dài × rộng) · DTSD · PN · tầng */
function ListingAreaStats({ listing }: { listing: SampleRoomListing }) {
  const area = listingAreaSummary(listing);
  const cells: Array<{ key: string; label: string; value: string; hint?: string | null; title?: string }> = [];
  if (area.room) cells.push({ key: 'room', label: 'Diện tích', value: area.room, hint: area.dimensions });
  if (area.usable) {
    cells.push({
      key: 'usable',
      label: 'DTSD',
      title: 'Diện tích sử dụng (gồm cả gác lửng nếu có)',
      value: area.usable,
      hint: area.room ? null : area.dimensions,
    });
  }
  if (listing.bedrooms && shouldShowBedrooms(listing)) {
    cells.push({ key: 'bed', label: 'Phòng ngủ', value: String(listing.bedrooms) });
  }
  if (listing.floor && shouldShowUnitDetails(listing)) {
    cells.push({ key: 'floor', label: 'Tầng', value: String(listing.floor) });
  }
  if (cells.length === 0) return null;
  return (
    <dl className="flex flex-wrap gap-x-4 gap-y-2">
      {cells.map((cell) => (
        <div key={cell.key} className="min-w-0">
          <dt className="text-[10px] font-bold tracking-wide text-[#115E59]/70 uppercase">
            {cell.title ? (
              <abbr title={cell.title} className="no-underline">
                {cell.label}
              </abbr>
            ) : (
              cell.label
            )}
          </dt>
          <dd className="mt-0.5 text-sm font-bold whitespace-nowrap text-slate-900 tabular-nums">{cell.value}</dd>
          {cell.hint ? (
            <dd className="text-[10px] leading-tight whitespace-nowrap text-slate-500 tabular-nums">{cell.hint}</dd>
          ) : null}
        </div>
      ))}
    </dl>
  );
}

function pickListingsForHtmlMarkers(
  map: MapboxMap,
  listings: SampleRoomListing[],
  selectedId: string | null,
): SampleRoomListing[] {
  // Tin ẩn vị trí đang chờ tính ghim công khai: không có toạ độ → không vẽ
  listings = listings.filter(hasMapPosition);
  if (listings.length <= HTML_MARKER_CAP) return listings;
  const bounds = map.getBounds();
  const inView = bounds
    ? listings.filter((item) => bounds.contains([item.lng, item.lat]))
    : listings;
  const ordered = [...inView];
  if (selectedId) {
    const selected = listings.find((item) => item.id === selectedId);
    if (selected && !ordered.some((item) => item.id === selectedId)) {
      ordered.unshift(selected);
    }
  }
  return ordered.slice(0, HTML_MARKER_CAP);
}

/** Vòng tròn vùng mờ (mức 1 / 2) — thêm trước lớp ghim để nằm dưới ghim; chỉ hiện khi phóng to */
function ensurePrivacyCircleLayers(map: MapboxMap) {
  if (map.getSource(LISTINGS_PRIVACY_SOURCE_ID)) return;
  map.addSource(LISTINGS_PRIVACY_SOURCE_ID, {
    type: 'geojson',
    data: { type: 'FeatureCollection', features: [] },
  });
  map.addLayer({
    id: LISTINGS_PRIVACY_FILL_LAYER_ID,
    type: 'fill',
    source: LISTINGS_PRIVACY_SOURCE_ID,
    minzoom: 13,
    paint: { 'fill-color': '#14b8a6', 'fill-opacity': 0.16 },
  });
  map.addLayer({
    id: LISTINGS_PRIVACY_LINE_LAYER_ID,
    type: 'line',
    source: LISTINGS_PRIVACY_SOURCE_ID,
    minzoom: 13,
    paint: { 'line-color': '#ccfbf1', 'line-width': 1.6, 'line-dasharray': [2, 2], 'line-opacity': 0.9 },
  });
}

function ensureListingsClusterLayers(map: MapboxMap) {
  ensurePrivacyCircleLayers(map);
  if (map.getSource(LISTINGS_SOURCE_ID)) return;

  map.addSource(LISTINGS_SOURCE_ID, {
    type: 'geojson',
    data: { type: 'FeatureCollection', features: [] },
    cluster: true,
    clusterMaxZoom: CLUSTER_BELOW_ZOOM - 1,
    clusterRadius: 62,
  });

  map.addLayer({
    id: LISTINGS_CLUSTERS_LAYER_ID,
    type: 'circle',
    source: LISTINGS_SOURCE_ID,
    filter: ['has', 'point_count'],
    paint: {
      'circle-color': [
        'step',
        ['get', 'point_count'],
        '#F59E0B',
        25,
        '#E5A800',
        80,
        '#F59E0B',
      ],
      'circle-radius': ['step', ['get', 'point_count'], 16, 25, 20, 80, 26],
      'circle-stroke-width': 2,
      'circle-stroke-color': '#ffffff',
      'circle-opacity': 0.95,
    },
  });

  map.addLayer({
    id: LISTINGS_CLUSTER_COUNT_LAYER_ID,
    type: 'symbol',
    source: LISTINGS_SOURCE_ID,
    filter: ['has', 'point_count'],
    layout: {
      'text-field': ['get', 'point_count_abbreviated'],
      'text-size': 12,
      'text-allow-overlap': true,
    },
    paint: {
      'text-color': '#0a0c10',
    },
  });

  map.addLayer({
    id: LISTINGS_UNCLUSTERED_LAYER_ID,
    type: 'circle',
    source: LISTINGS_SOURCE_ID,
    filter: ['!', ['has', 'point_count']],
    // Tin hoạt động vẽ đè lên tin hết hạn
    layout: { 'circle-sort-key': ['case', ['==', ['get', 'expired'], 1], 0, 1] },
    paint: {
      'circle-color': [
        'case',
        ['==', ['get', 'expired'], 1],
        LISTING_DOT_EXPIRED_COLOR,
        LISTING_DOT_ACTIVE_COLOR,
      ],
      // Tin hoạt động: lõi vàng + vòng đỏ (stroke) lồng nhau; tin hết hạn nhỏ hơn
      'circle-radius': [
        'interpolate',
        ['linear'],
        ['zoom'],
        10,
        ['case', ['==', ['get', 'expired'], 1], 4.5, 5],
        13,
        ['case', ['==', ['get', 'expired'], 1], 5.5, 6.5],
        16,
        ['case', ['==', ['get', 'expired'], 1], 7, 8],
      ],
      'circle-stroke-width': [
        'interpolate',
        ['linear'],
        ['zoom'],
        10,
        ['case', ['==', ['get', 'expired'], 1], 1.5, 1.25],
        16,
        ['case', ['==', ['get', 'expired'], 1], 2, 1.75],
      ],
      'circle-stroke-color': [
        'case',
        ['==', ['get', 'expired'], 1],
        LISTING_DOT_EXPIRED_STROKE,
        LISTING_DOT_ACTIVE_STROKE,
      ],
      'circle-opacity': ['case', ['==', ['get', 'expired'], 1], LISTING_EXPIRED_OPACITY, 1],
      'circle-stroke-opacity': ['case', ['==', ['get', 'expired'], 1], LISTING_EXPIRED_OPACITY, 1],
    },
  });

  map.addLayer({
    id: LISTINGS_PRICE_LABEL_LAYER_ID,
    type: 'symbol',
    source: LISTINGS_SOURCE_ID,
    filter: ['!', ['has', 'point_count']],
    minzoom: 13.5,
    layout: {
      'text-field': ['get', 'priceLabel'],
      'text-size': 11,
      'text-offset': [0, -1.35],
      'text-anchor': 'bottom',
      'text-allow-overlap': false,
    },
    paint: {
      'text-color': '#0f172a',
      'text-halo-color': '#ffffff',
      'text-halo-width': 1.4,
    },
  });
}

/** Màn hình điện thoại (< md) — dùng cho bố cục bản đồ */
const MOBILE_MEDIA_QUERY = '(max-width: 767px)';
function isMobileViewport() {
  return typeof window !== 'undefined' && window.matchMedia(MOBILE_MEDIA_QUERY).matches;
}

/**
 * Bottom sheet (điện thoại): danh sách / chi tiết tin / bộ lọc kéo từ dưới lên.
 * 3 nấc: peek (thấy tiêu đề), half (nửa màn hình), full (gần toàn màn hình).
 */
type SheetSnap = 'peek' | 'half' | 'full';
const SHEET_PEEK_PX = 176;
const SHEET_TOP_GAP_PX = 12;
const SHEET_HEIGHT_CSS: Record<SheetSnap, string> = {
  peek: `${SHEET_PEEK_PX}px`,
  half: '52svh',
  full: `calc(100svh - ${SHEET_TOP_GAP_PX}px)`,
};
function sheetSnapPx(snap: SheetSnap, vh: number) {
  if (snap === 'peek') return SHEET_PEEK_PX;
  if (snap === 'half') return Math.round(vh * 0.52);
  return vh - SHEET_TOP_GAP_PX;
}

const NO_UTILITIES: MapNearbyPlace[] = [];

export function RoomListingsMap({
  listings: listingsProp,
  utilities: utilitiesProp,
  isLoggedIn = false,
  amenityFilterGroups: amenityFilterGroupsProp,
  specialAmenityLabels: specialAmenityLabelsProp,
  posterScope: posterScopeProp,
  account: accountProp = null,
  seoFilters: seoFiltersProp = null,
  emergency = null,
}: {
  listings?: SampleRoomListing[];
  /** Không truyền → tiện ích chỉ được tải khi người dùng bật lớp / mở panel tiện ích (giảm tải lần đầu) */
  utilities?: MapNearbyPlace[];
  isLoggedIn?: boolean;
  amenityFilterGroups?: Array<{ id: string; label: string; items: string[] }>;
  specialAmenityLabels?: string[];
  /** Lọc theo người đăng — hiện banner và link quay lại danh sách tin. */
  posterScope?: {
    name: string;
    publicCode?: string | null;
    listHref: string;
  };
  /** Tài khoản đang đăng nhập (null = khách) — hiện nút tài khoản trên bản đồ. */
  account?: MapAccount | null;
  /** Bộ lọc đọc từ URL SEO (/maps/phong-don/phuong-cai-rang…) — ưu tiên hơn bộ lọc đã lưu */
  seoFilters?: MapSeoFilters | null;
  /** Bản đồ dịch vụ công /maps/dich-vu-cong (+ chế độ khẩn cấp /khan-cap): thay tin đăng bằng điểm Công an, cứu hộ, UBND… (giữ nguyên nền + công cụ) */
  emergency?: EmergencyMapData | null;
}) {
  // Trang bị dựng lại phía server (revalidatePath khi lưu trong modal tài khoản…) với dữ liệu y hệt
  // → giữ nguyên tham chiếu để bản đồ không vẽ lại.
  const listings = useStableByContent(listingsProp);
  // Tiện ích (trường, bệnh viện, chợ…) ~1.200 mục: tải theo yêu cầu, không tải sẵn khi vào trang
  const [lazyUtilities, setLazyUtilities] = useState<MapNearbyPlace[] | null>(null);
  const [utilitiesLoading, setUtilitiesLoading] = useState(false);
  const utilitiesPromiseRef = useRef<Promise<MapNearbyPlace[]> | null>(null);
  const utilities = useStableByContent(utilitiesProp ?? lazyUtilities ?? NO_UTILITIES);
  /** Bảo đảm đã tải tiện ích (chỉ gọi máy chủ một lần); trả về số mục */
  const ensureUtilities = useCallback((): Promise<number> => {
    if (utilitiesProp) return Promise.resolve(utilitiesProp.length);
    if (!utilitiesPromiseRef.current) {
      setUtilitiesLoading(true);
      utilitiesPromiseRef.current = getPublicNearbyPlacesForMap({ maxItems: 2000 })
        .then((rows) => {
          setLazyUtilities(rows);
          return rows;
        })
        .catch(() => {
          utilitiesPromiseRef.current = null; // lần bật sau thử lại
          return [] as MapNearbyPlace[];
        })
        .finally(() => setUtilitiesLoading(false));
    }
    return utilitiesPromiseRef.current.then((rows) => rows.length);
  }, [utilitiesProp]);
  const amenityFilterGroups = useStableByContent(amenityFilterGroupsProp);
  const specialAmenityLabels = useStableByContent(specialAmenityLabelsProp);
  const posterScope = useStableByContent(posterScopeProp);

  // Thẻ tài khoản: cập nhật tại chỗ (ví, tên, ảnh…) mà không tải lại trang bản đồ
  const stableAccountProp = useStableByContent(accountProp);
  const [account, setAccount] = useState<MapAccount | null>(stableAccountProp);
  useEffect(() => {
    setAccount(stableAccountProp);
  }, [stableAccountProp]);
  /** Đồng bộ số thông báo chưa đọc (panel thông báo → chuông / thẻ tài khoản) */
  const setUnreadNotifications = useCallback((unread: number) => {
    setAccount((prev) => (prev && prev.unreadNotifications !== unread ? { ...prev, unreadNotifications: unread } : prev));
  }, []);

  const refreshAccount = useCallback(() => {
    if (!isLoggedIn) return;
    void getMapAccountAction()
      .then((next) => {
        if (next) setAccount(next);
      })
      .catch(() => {});
  }, [isLoggedIn]);

  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  const searchParams = useSearchParams();
  const initialId = searchParams.get('id');
  const initialWardRaw = String(searchParams.get('ward') || '').trim();
  const initialWardCode = resolveWardParamToCode(initialWardRaw) || initialWardRaw;

  // ?ward= cũ (chỉ còn ở bản đồ theo người đăng ?poster=; trang thường đã 301 sang /maps/phuong-…) → slug
  useEffect(() => {
    if (!initialWardRaw) return;
    const code = resolveWardParamToCode(initialWardRaw);
    const slug = code ? wardSlugByCode(code) : null;
    if (!slug || slug === initialWardRaw) return;
    const url = new URL(window.location.href);
    url.searchParams.set('ward', slug);
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
    // chỉ lần đầu theo tham số ban đầu
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const seoFilters = useStableByContent(seoFiltersProp);
  /** Bộ lọc ban đầu theo URL SEO (null = URL không có bộ lọc → dùng bộ lọc đã lưu trong phiên) */
  const seoInitial = useMemo(() => (seoFilters ? seoToApplied(seoFilters) : null), []); // eslint-disable-line react-hooks/exhaustive-deps
  // Bản đồ khẩn cấp không mang bộ lọc tin đăng của phiên trước
  const persistedSearch = useMemo(() => (emergency ? null : readPersistedMapSearch()), []); // eslint-disable-line react-hooks/exhaustive-deps
  const persistedApplied = persistedSearch?.applied;
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapboxMap | null>(null);
  const markersRef = useRef<Marker[]>([]);
  const selectedMarkerRef = useRef<Marker | null>(null);
  const searchPinMarkerRef = useRef<Marker | null>(null);
  const pinDropModeRef = useRef(false);
  const polygonDrawModeRef = useRef(false);
  const measureDrawModeRef = useRef(false);
  const drawControlRef = useRef<MapboxDraw | null>(null);
  const placeSearchPinRef = useRef<(lng: number, lat: number) => void>(() => {});
  const listingsByIdRef = useRef<Map<string, SampleRoomListing>>(new Map());
  const openListingDetailRef = useRef<(listing: SampleRoomListing) => void>(() => {});

  const mapUtilities = utilities;

  const utilityKinds = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of mapUtilities) {
      const kind = String(item.kind || 'Tiện ích').trim() || 'Tiện ích';
      counts.set(kind, (counts.get(kind) || 0) + 1);
    }
    return [...counts.entries()]
      .map(([kind, count]) => ({ kind, count }))
      .sort((a, b) => utilityKindLabel(a.kind).localeCompare(utilityKindLabel(b.kind), 'vi'));
  }, [mapUtilities]);

  const utilityKindNames = useMemo(() => utilityKinds.map((item) => item.kind), [utilityKinds]);

  const allListings = useMemo(() => {
    const source = listings !== undefined ? listings : SAMPLE_ROOM_LISTINGS;
    if (isLoggedIn) return source;
    return source.map((item) => ({
      ...item,
      contactPhone: maskContactPhone(item.contactPhone, false),
    }));
  }, [listings, isLoggedIn]);

  // Chỉ mở tin từ ?id= — không khôi phục selectedId từ session (tránh dính panel khi F5/đổi trang)
  const [selectedId, setSelectedId] = useState<string | null>(() => {
    if (initialId && allListings.some((item) => item.id === initialId)) {
      return initialId;
    }
    return null;
  });
  const [mapReady, setMapReady] = useState(false);
  const [markerVisualMode, setMarkerVisualMode] = useState<MarkerVisualMode>('price');
  const [mapZoomTick, setMapZoomTick] = useState(0);
  const [mapZoom, setMapZoom] = useState(CAN_THO_MAP_CENTER.zoom);
  /** Khung nhìn bản đồ (có đệm) — dùng để chọn tin ưu tiên theo zoom/bbox */
  const [viewport, setViewport] = useState<{
    zoom: number;
    west: number;
    south: number;
    east: number;
    north: number;
  } | null>(null);
  const [listVisible, setListVisible] = useState(LIST_BATCH);
  const listScrollRef = useRef<HTMLDivElement | null>(null);
  const [listSentinel, setListSentinel] = useState<HTMLDivElement | null>(null);
  const [showSearchForm, setShowSearchForm] = useState(false);
  const [showListPanel, setShowListPanel] = useState(true);
  const [panelCollapsed, setPanelCollapsed] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  /** Điện thoại: thanh menu trái thu gọn, bấm nút ☰ mới trượt ra */
  const [mobileRailOpen, setMobileRailOpen] = useState(false);
  /** Hướng dẫn sử dụng cho khách lần đầu (null = đang đóng) */
  const [tourSteps, setTourSteps] = useState<MapTourStep[] | null>(null);
  /** Điện thoại: công cụ vẽ + nút Lớp ẩn mặc định, bật trong menu ☰ */
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);
  const [sheetSnap, setSheetSnap] = useState<SheetSnap>('half');
  /** Chiều cao tạm khi đang kéo (px); null = theo nấc */
  const [sheetDragPx, setSheetDragPx] = useState<number | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const sheetDragRef = useRef<{ startY: number; startH: number; lastH: number; moved: boolean } | null>(null);
  const [showDetailPanel, setShowDetailPanel] = useState(() =>
    Boolean(initialId && allListings.some((item) => item.id === initialId)),
  );
  const [detailImageIndex, setDetailImageIndex] = useState(0);
  /** Ảnh đang xem phóng to (null = đóng) */
  const [detailLightbox, setDetailLightbox] = useState<number | null>(null);
  useEffect(() => {
    document
      .querySelector(`[data-detail-thumb="${detailImageIndex}"]`)
      ?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  }, [detailImageIndex]);
  const [detailShareHint, setDetailShareHint] = useState<string | null>(null);
  const [showLayersPanel, setShowLayersPanel] = useState(false);
  const [layerListings, setLayerListings] = useState(true);
  const [layerPrices, setLayerPrices] = useState(true);
  const [layerWards, setLayerWards] = useState(true);
  const [layerUtilities, setLayerUtilities] = useState(false);
  const [enabledUtilityKinds, setEnabledUtilityKinds] = useState<string[]>([]);
  const [showUtilityKindsPanel, setShowUtilityKindsPanel] = useState(false);
  /** Đang lấy vị trí để tìm quanh người dùng + thông báo ngắn (null = ẩn) */
  const [locating, setLocating] = useState(false);
  const [locateMsg, setLocateMsg] = useState<string | null>(null);
  const userMarkerRef = useRef<Marker | null>(null);
  /** Đã khôi phục panel từ ?panel= (chỉ sau đó mới ghi ngược lại URL) */
  const [panelHydrated, setPanelHydrated] = useState(false);
  const restoreWardSlugRef = useRef<string | null>(null);
  /** Vừa khôi phục xã/phường từ URL → bay tới đó một lần (click chọn thường không đổi khung nhìn) */
  const restoreFitWardRef = useRef(false);
  /** Tab đang mở của panel Tìm trọ: nhận phòng phù hợp / tìm dịch vụ */
  const [findTab, setFindTab] = useState<'room' | 'service'>('room');
  /** Chế độ "Dịch vụ khu vực": ẩn tin đăng, click bản đồ → panel liệt kê dịch vụ của xã/phường đó */
  const [areaExplore, setAreaExplore] = useState(false);
  const [areaWard, setAreaWard] = useState<AreaServicesWard | null>(null);
  const [areaWardUnknown, setAreaWardUnknown] = useState(false);
  const areaExploreRef = useRef(false);
  const areaSavedLayersRef = useRef<{ listings: boolean; prices: boolean; wards: boolean } | null>(null);
  /** Panel "Tài khoản" — dùng chung bảng bên với danh sách / bộ lọc */
  const [showAccountPanel, setShowAccountPanel] = useState(false);
  /** Panel "Thông báo" — cùng bảng bên, cạnh panel tài khoản */
  const [showNotificationPanel, setShowNotificationPanel] = useState(false);
  /** Panel "Tìm trọ" — đăng ký nhận phòng phù hợp */
  const [showSearchAlertPanel, setShowSearchAlertPanel] = useState(false);
  /** Panel "Tin yêu thích" — liệt kê mọi tin đã lưu (không phụ thuộc bộ lọc) */
  const [showFavoritesPanel, setShowFavoritesPanel] = useState(false);
  // Lưu tin gắn với tài khoản (qua Nest → tính "lượt quan tâm"); khách bấm lưu sẽ được chuyển tới đăng nhập
  const { favoriteIds, toggleFavorite: toggleFavoriteRaw, removeFavorites } =
    useListingFavorites(isLoggedIn);
  const toggleFavorite = useCallback((id: string) => {
    toggleFavoriteRaw(id);
  }, [toggleFavoriteRaw]);
  /** Bản nháp form Tìm trọ — giữ khi tạm đóng panel để ghim điểm */
  const [alertDraft, setAlertDraft] = useState<SearchAlertDraft | null>(null);
  /** Đang ghim điểm cho form Tìm trọ (ghim xong → mở lại panel) */
  const pickingForAlertRef = useRef(false);
  /** Mở từ link email / thông báo: /maps?searchAlert=<id> */
  const [focusAlertId, setFocusAlertId] = useState<string | null>(() => searchParams.get('searchAlert'));
  const [pinDropMode, setPinDropMode] = useState(false);
  const [searchPin, setSearchPin] = useState<{ lat: number; lng: number } | null>(() => {
    const pin = persistedSearch?.searchPin;
    if (
      pin &&
      typeof pin.lat === 'number' &&
      typeof pin.lng === 'number' &&
      Number.isFinite(pin.lat) &&
      Number.isFinite(pin.lng)
    ) {
      return { lat: pin.lat, lng: pin.lng };
    }
    return null;
  });
  const [searchRadiusKm, setSearchRadiusKm] = useState<SearchRadiusKm>(() =>
    isSearchRadiusKm(persistedSearch?.searchRadiusKm) ? persistedSearch!.searchRadiusKm : 3,
  );
  const [polygonDrawMode, setPolygonDrawMode] = useState(false);
  const [searchPolygon, setSearchPolygon] = useState<SearchPolygon | null>(() =>
    isSearchPolygon(persistedSearch?.searchPolygon) ? persistedSearch!.searchPolygon : null,
  );
  const [measureDrawMode, setMeasureDrawMode] = useState(false);
  const [measureResult, setMeasureResult] = useState<{ km: number } | null>(null);
  const [showPricePanel, setShowPricePanel] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(true);
  const [quickQuery, setQuickQuery] = useState(() =>
    typeof persistedSearch?.quickQuery === 'string' ? persistedSearch.quickQuery : '',
  );
  const [listSort, setListSort] = useState<ListSortKey>(() =>
    isListSortKey(persistedSearch?.listSort) ? persistedSearch!.listSort : 'featured',
  );
  const [onlyFavorites, setOnlyFavorites] = useState(() =>
    Boolean(persistedSearch?.onlyFavorites),
  );

  const visibleUtilities = useMemo(() => {
    if (!layerUtilities) return [];
    if (mapZoom < UTILITIES_MIN_ZOOM) return [];
    const enabled = new Set(enabledUtilityKinds);
    if (!enabled.size) return [];
    return mapUtilities.filter((item) => {
      const kind = String(item.kind || 'Tiện ích').trim() || 'Tiện ích';
      if (!enabled.has(kind)) return false;
      return isLngLatInSpatialScope(item.lng, item.lat, {
        searchPin,
        searchRadiusKm,
        searchPolygon,
      });
    });
  }, [
    enabledUtilityKinds,
    layerUtilities,
    mapUtilities,
    mapZoom,
    searchPin,
    searchPolygon,
    searchRadiusKm,
  ]);

  const utilitiesHiddenByZoom = layerUtilities && mapZoom < UTILITIES_MIN_ZOOM;

  const [ward, setWard] = useState(() => {
    if (seoInitial) return seoInitial.ward;
    if (initialWardCode) return initialWardCode;
    if (typeof persistedSearch?.ward === 'string' && persistedSearch.ward) {
      return persistedSearch.ward;
    }
    return 'all';
  });
  const [selectedRoomTypes, setSelectedRoomTypes] = useState<string[]>(() =>
    seoInitial ? seoInitial.roomTypes : asStringArray(persistedSearch?.roomTypes),
  );
  const [priceMin, setPriceMin] = useState(() =>
    seoInitial
      ? seoInitial.priceMin
      : typeof persistedSearch?.priceMin === 'number' && Number.isFinite(persistedSearch.priceMin)
      ? persistedSearch.priceMin
      : DEFAULT_PRICE_MIN,
  );
  const [priceMax, setPriceMax] = useState(() =>
    seoInitial
      ? seoInitial.priceMax
      : typeof persistedSearch?.priceMax === 'number' && Number.isFinite(persistedSearch.priceMax)
      ? persistedSearch.priceMax
      : DEFAULT_PRICE_MAX,
  );
  const [areaMin, setAreaMin] = useState(() =>
    seoInitial
      ? seoInitial.areaMin
      : typeof persistedSearch?.areaMin === 'number' && Number.isFinite(persistedSearch.areaMin)
      ? persistedSearch.areaMin
      : 0,
  );
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>(() =>
    seoInitial ? seoInitial.amenities : asStringArray(persistedSearch?.amenities),
  );
  const [serviceFeeFilter, setServiceFeeFilter] = useState<'all' | 'yes' | 'no'>(() =>
    seoInitial ? seoInitial.serviceFeeFilter : asServiceFeeFilter(persistedSearch?.serviceFeeFilter),
  );
  const [wardOptions, setWardOptions] = useState<CanThoWardListItem[]>([]);
  const [wardsLayerReady, setWardsLayerReady] = useState(false);
  const wardsGeoRef = useRef<{ features?: WardGeoFeature[] } | null>(null);
  const emergencyWards = useMemo(
    () =>
      wardsLayerReady && wardsGeoRef.current?.features
        ? { sourceId: WARD_SOURCE_ID, features: wardsGeoRef.current.features }
        : null,
    [wardsLayerReady],
  );
  const emergencyLayer = useEmergencyLayer({
    data: emergency,
    map: mapReady ? mapRef.current : null,
    mapReady,
    isMobile,
    wards: emergencyWards,
    isMapToolActive: () => pinDropModeRef.current || polygonDrawModeRef.current || measureDrawModeRef.current,
    // Điện thoại: hạ sheet xuống để thấy điểm vừa chọn + popup
    onSelect: () => {
      if (isMobile) setSheetSnap('peek');
    },
  });
  const [applied, setApplied] = useState<AppliedFilters>(() => {
    if (seoInitial) return seoInitial;
    if (initialWardCode) {
      return {
        ward: initialWardCode,
        roomTypes: asStringArray(persistedApplied?.roomTypes),
        priceMin:
          typeof persistedApplied?.priceMin === 'number'
            ? persistedApplied.priceMin
            : DEFAULT_PRICE_MIN,
        priceMax:
          typeof persistedApplied?.priceMax === 'number'
            ? persistedApplied.priceMax
            : DEFAULT_PRICE_MAX,
        areaMin:
          typeof persistedApplied?.areaMin === 'number' ? persistedApplied.areaMin : 0,
        amenities: asStringArray(persistedApplied?.amenities),
        serviceFeeFilter: asServiceFeeFilter(persistedApplied?.serviceFeeFilter),
      };
    }
    if (persistedApplied) {
      return {
        ward: typeof persistedApplied.ward === 'string' ? persistedApplied.ward : 'all',
        roomTypes: asStringArray(persistedApplied.roomTypes),
        priceMin:
          typeof persistedApplied.priceMin === 'number'
            ? persistedApplied.priceMin
            : DEFAULT_PRICE_MIN,
        priceMax:
          typeof persistedApplied.priceMax === 'number'
            ? persistedApplied.priceMax
            : DEFAULT_PRICE_MAX,
        areaMin:
          typeof persistedApplied.areaMin === 'number' ? persistedApplied.areaMin : 0,
        amenities: asStringArray(persistedApplied.amenities),
        serviceFeeFilter: asServiceFeeFilter(persistedApplied.serviceFeeFilter),
      };
    }
    return {
      ward: 'all',
      roomTypes: [],
      priceMin: DEFAULT_PRICE_MIN,
      priceMax: DEFAULT_PRICE_MAX,
      areaMin: 0,
      amenities: [],
      serviceFeeFilter: 'all',
    };
  });

  const priceCeiling = useMemo(() => {
    const hi = Math.max(...allListings.map((l) => l.price), 5_000_000);
    return Math.max(5_000_000, Math.ceil(hi / 500_000) * 500_000);
  }, [allListings]);

  const wards = useMemo(() => {
    if (wardOptions.length > 0) {
      return wardOptions.map((item) => item.name);
    }
    return Array.from(new Set(allListings.map((item) => item.ward).filter(Boolean))).sort((a, b) =>
      a.localeCompare(b, 'vi'),
    );
  }, [allListings, wardOptions]);

  const roomTypes = useMemo(
    () => Array.from(new Set(allListings.map((item) => item.roomType).filter(Boolean))).sort(),
    [allListings],
  );

  const amenityGroups = useMemo(() => {
    const base =
      amenityFilterGroups && amenityFilterGroups.length > 0
        ? amenityFilterGroups.map((g) => ({
            id: g.id,
            label: g.label,
            items: [...g.items],
          }))
        : [
            {
              id: 'special',
              label: 'Đặc biệt',
              items: [...SPECIAL_AMENITIES] as string[],
            },
            ...AMENITY_GROUPS.map((g) => ({
              id: g.id,
              label: g.label,
              items: [...g.items] as string[],
            })),
          ];

    const known = new Set(base.flatMap((g) => g.items));
    const extras = Array.from(new Set(allListings.flatMap((x) => x.amenities || [])))
      .filter((a) => a && !known.has(a))
      .sort((a, b) => a.localeCompare(b, 'vi'));

    return [
      ...base,
      ...(extras.length
        ? [{ id: 'other', label: 'Khác trên tin đăng', items: extras }]
        : []),
    ];
  }, [amenityFilterGroups, allListings]);

  const specialLabelSet = useMemo(() => {
    if (specialAmenityLabels && specialAmenityLabels.length > 0) {
      return new Set(specialAmenityLabels);
    }
    return new Set(SPECIAL_AMENITIES as readonly string[]);
  }, [specialAmenityLabels]);

  const priceLabel = `${formatVnd(priceMin)} — ${formatVnd(Math.min(priceMax, priceCeiling))}`;
  const priceIsFiltered = priceMin > DEFAULT_PRICE_MIN || priceMax < priceCeiling;
  const hasActiveFilters =
    applied.ward !== 'all' ||
    applied.roomTypes.length > 0 ||
    applied.priceMin > DEFAULT_PRICE_MIN ||
    applied.priceMax < DEFAULT_PRICE_MAX ||
    applied.areaMin > 0 ||
    applied.amenities.length > 0 ||
    applied.serviceFeeFilter !== 'all';

  // Hiển thị theo điểm / theo khu (người xem chọn; "auto" = theo thiết lập của người đăng)
  const [viewMode, setViewMode] = useState<MapViewMode>('auto');
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(MAP_VIEW_MODE_STORAGE_KEY);
      if (saved === 'point' || saved === 'zone' || saved === 'auto') setViewMode(saved);
    } catch {
      // ignore
    }
  }, []);
  const changeViewMode = useCallback((mode: MapViewMode) => {
    setViewMode(mode);
    try {
      window.localStorage.setItem(MAP_VIEW_MODE_STORAGE_KEY, mode);
    } catch {
      // ignore
    }
  }, []);
  const hasMultiZone = useMemo(
    () => allListings.some((l) => l.isMultiZone && (l.zones?.length ?? 0) > 0),
    [allListings],
  );
  const viewListings = useMemo(
    () =>
      spreadZoneMarkers(
        allListings.flatMap((l) =>
          viewMode === 'zone' || (viewMode === 'auto' && l.displayMode === 'zone')
            ? expandListingsByZone([l])
            : [l],
        ),
      ),
    [allListings, viewMode],
  );

  const filteredListings = useMemo(() => {
    const wardFeatures = wardsGeoRef.current?.features || [];
    const q = quickQuery.trim().toLowerCase();
    // Cơ sở nhiều khu hiển thị theo điểm: khớp nếu có ít nhất 1 khu khớp điều kiện
    const zonesOf = (item: SampleRoomListing): ListingZoneItem[] | null =>
      item.isMultiZone && !item.zoneCode && (item.zones?.length ?? 0) > 0 ? item.zones! : null;
    return viewListings.filter((item) => {
      if (
        applied.ward !== 'all' &&
        !listingMatchesWardCode(item, applied.ward, wardOptions, wardFeatures)
      ) {
        return false;
      }
      const zones = zonesOf(item);
      if (applied.roomTypes.length > 0) {
        const types = zones ? zones.map((z) => z.roomType || item.roomType) : [item.roomType];
        if (!types.some((t) => applied.roomTypes.includes(t))) return false;
      }
      if (zones) {
        if (
          !zones.some((z) => {
            const p = z.price ?? item.price;
            return p >= applied.priceMin && p <= applied.priceMax;
          })
        ) {
          return false;
        }
        if (!zones.some((z) => (z.area ?? item.area) >= applied.areaMin)) return false;
      } else {
        if (item.price < applied.priceMin || item.price > applied.priceMax) return false;
        if (item.area < applied.areaMin) return false;
      }
      if (applied.amenities.length > 0) {
        const have = new Set(item.amenities);
        if (!applied.amenities.every((a) => have.has(a))) return false;
      }
      if (applied.serviceFeeFilter === 'yes' && !(item.serviceFee > 0)) return false;
      if (applied.serviceFeeFilter === 'no' && item.serviceFee > 0) return false;
      if (
        !isLngLatInSpatialScope(item.lng, item.lat, {
          searchPin,
          searchRadiusKm,
          searchPolygon,
        })
      ) {
        return false;
      }
      if (q) {
        const hay = `${item.title} ${item.address} ${item.ward} ${item.district}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [viewListings, applied, quickQuery, searchPin, searchPolygon, searchRadiusKm, wardOptions, wardsLayerReady]);

  const sortedListings = useMemo(() => {
    let items = [...filteredListings];
    if (onlyFavorites) {
      const fav = new Set(favoriteIds);
      items = items.filter((item) => fav.has(baseListingId(item)));
    }
    const today = new Date();
    items.sort((a, b) => {
      // Tin hết hạn luôn nằm cuối danh sách, bất kể kiểu sắp xếp
      const expiredOrder = compareExpiredLast(a, b, today);
      if (expiredOrder !== 0) return expiredOrder;
      switch (listSort) {
        case 'featured':
          return compareListingsByMapPriority(a, b);
        case 'price_asc':
          return a.price - b.price;
        case 'price_desc':
          return b.price - a.price;
        case 'area_desc':
          return b.area - a.area;
        case 'newest':
        default:
          return b.postedAt.localeCompare(a.postedAt);
      }
    });
    return items;
  }, [favoriteIds, filteredListings, listSort, onlyFavorites]);

  /** Số tin tối đa panel được nạp (≤ 45); phần dư xem ở trang tin đăng */
  const listLimit = Math.min(sortedListings.length, LIST_MAX);
  const shownCount = Math.min(listVisible, listLimit);
  const visibleListings = useMemo(() => sortedListings.slice(0, shownCount), [shownCount, sortedListings]);
  const hasMoreToLoad = shownCount < listLimit;
  const overflowCount = Math.max(0, sortedListings.length - LIST_MAX);

  // Đổi bộ lọc / sắp xếp → về 15 tin đầu, cuộn lên đầu danh sách
  useEffect(() => {
    setListVisible(LIST_BATCH);
    listScrollRef.current?.scrollTo({ top: 0 });
  }, [applied, quickQuery, listSort, onlyFavorites, searchPin, searchRadiusKm, searchPolygon]);

  // Lướt tới cuối danh sách → nạp thêm 15 tin (dừng ở 45)
  useEffect(() => {
    if (!listSentinel || !hasMoreToLoad || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setListVisible((v) => Math.min(v + LIST_BATCH, LIST_MAX));
        }
      },
      { root: listScrollRef.current, rootMargin: '0px 0px 240px 0px' },
    );
    io.observe(listSentinel);
    return () => io.disconnect();
  }, [listSentinel, hasMoreToLoad, shownCount]);

  /** Sang /tin-dang-tro mang theo bộ lọc đang áp dụng (trang tin đăng đọc từ sessionStorage) */
  const carryFiltersToBrowse = useCallback(() => {
    const wardName =
      applied.ward && applied.ward !== 'all'
        ? CAN_THO_WARDS_NEW.find((w) => w.id === applied.ward)?.name ?? 'all'
        : 'all';
    const keyword = quickQuery.trim();
    saveBrowseSearchState({
      v: 1,
      keyword,
      draftKeyword: keyword,
      ward: wardName,
      roomTypes: applied.roomTypes,
      priceMin: applied.priceMin,
      priceMax: applied.priceMax,
      areaMin: applied.areaMin,
      amenities: applied.amenities,
      serviceFeeFilter: applied.serviceFeeFilter,
      sortKey: listSort === 'featured' ? 'newest' : listSort,
      showAdvanced: applied.amenities.length > 0 || applied.serviceFeeFilter !== 'all',
    });
  }, [applied, listSort, quickQuery]);

  /** Áp toàn bộ bộ lọc (nháp + đang áp dụng) — dùng cho liên kết SEO / điều hướng URL */
  const applyAllFilters = useCallback((next: AppliedFilters) => {
    setWard(next.ward);
    setSelectedRoomTypes(next.roomTypes);
    setPriceMin(next.priceMin);
    setPriceMax(next.priceMax);
    setAreaMin(next.areaMin);
    setSelectedAmenities(next.amenities);
    setServiceFeeFilter(next.serviceFeeFilter);
    setApplied(next);
  }, []);

  // Điều hướng mềm sang URL SEO khác của cùng trang (/maps/a → /maps/b) → áp bộ lọc mới
  const seoFiltersKeyRef = useRef(seoFilters ? JSON.stringify(seoFilters) : '');
  useEffect(() => {
    const key = seoFilters ? JSON.stringify(seoFilters) : '';
    if (key === seoFiltersKeyRef.current) return;
    seoFiltersKeyRef.current = key;
    if (seoFilters) applyAllFilters(seoToApplied(seoFilters));
  }, [applyAllFilters, seoFilters]);

  /** Bộ lọc đang áp dụng dưới dạng URL SEO — đồng bộ thanh địa chỉ, tiêu đề tab, H1, liên kết gợi ý */
  const appliedSeo = useMemo(() => appliedToSeo(applied, priceCeiling), [applied, priceCeiling]);
  const appliedSeoMeta = useMemo(() => mapSeoMeta(appliedSeo), [appliedSeo]);
  const seoLinks = useMemo(() => relatedMapSeoLinks(appliedSeo), [appliedSeo]);

  useEffect(() => {
    if (posterScope || emergency) return; // bản đồ theo người đăng giữ ?poster=; bản đồ khẩn cấp giữ URL riêng
    const href = mapSeoHref(buildMapSeoUrl(appliedSeo), new URLSearchParams(window.location.search));
    if (href !== `${window.location.pathname}${window.location.search}`) {
      window.history.replaceState(window.history.state, '', `${href}${window.location.hash}`);
    }
    document.title = appliedSeoMeta.title;
  }, [appliedSeo, appliedSeoMeta.title, posterScope, emergency]);

  useEffect(() => {
    pinDropModeRef.current = pinDropMode;
  }, [pinDropMode]);

  useEffect(() => {
    polygonDrawModeRef.current = polygonDrawMode;
  }, [polygonDrawMode]);

  useEffect(() => {
    measureDrawModeRef.current = measureDrawMode;
  }, [measureDrawMode]);

  const setPinDropModeSync = useCallback((next: boolean | ((prev: boolean) => boolean)) => {
    setPinDropMode((prev) => {
      const value = typeof next === 'function' ? next(prev) : next;
      pinDropModeRef.current = value;
      return value;
    });
  }, []);

  const clearMeasure = useCallback(() => {
    measureDrawModeRef.current = false;
    setMeasureDrawMode(false);
    setMeasureResult(null);
    const map = mapRef.current;
    if (map) clearMeasureSegmentLabels(map);
    const draw = drawControlRef.current;
    if (!draw) return;
    try {
      const ids = draw
        .getAll()
        .features.filter((f) => f.geometry?.type === 'LineString')
        .map((f) => String(f.id))
        .filter(Boolean);
      if (ids.length) draw.delete(ids);
      if (draw.getMode() === 'draw_line_string') draw.changeMode('simple_select');
    } catch {
      // ignore
    }
  }, []);

  const clearSearchPolygon = useCallback(() => {
    polygonDrawModeRef.current = false;
    setPolygonDrawMode(false);
    setSearchPolygon(null);
    const draw = drawControlRef.current;
    if (!draw) return;
    try {
      const ids = draw
        .getAll()
        .features.filter(
          (f) => f.geometry?.type === 'Polygon' || f.geometry?.type === 'MultiPolygon',
        )
        .map((f) => String(f.id))
        .filter(Boolean);
      if (ids.length) draw.delete(ids);
      if (draw.getMode() === 'draw_polygon') draw.changeMode('simple_select');
    } catch {
      // ignore
    }
  }, []);

  const clearSearchPin = useCallback(() => {
    pinDropModeRef.current = false;
    setSearchPin(null);
    setPinDropMode(false);
  }, []);

  const placeSearchPin = useCallback(
    (lng: number, lat: number) => {
      pinDropModeRef.current = false;
      clearSearchPolygon();
      clearMeasure();
      setSearchPin({ lng, lat });
      setPinDropMode(false);
      setPanelCollapsed(false);
      setShowListPanel(true);
      setShowDetailPanel(false);
      setShowSearchForm(false);
      setShowUtilityKindsPanel(false);
      setShowAccountPanel(false);
      setShowNotificationPanel(false);
      setShowSearchAlertPanel(false);
      if (pickingForAlertRef.current) {
        // Ghim cho form Tìm trọ → ghi điểm vào bản nháp và mở lại panel
        pickingForAlertRef.current = false;
        setAlertDraft((d) => (d ? { ...d, pin: { lat, lng }, areaMode: 'radius' } : d));
        setShowSearchAlertPanel(true);
      }
      // Phân tích quanh điểm ghim cần dữ liệu tiện ích → tải rồi bật lớp
      void ensureUtilities().then((n) => {
        if (n > 0) setLayerUtilities(true);
      });
    },
    [clearMeasure, clearSearchPolygon, ensureUtilities],
  );

  const startPinTool = useCallback(() => {
    pickingForAlertRef.current = false;
    clearSearchPolygon();
    clearMeasure();
    setPinDropModeSync((v) => !v);
    setShowLayersPanel(false);
    setShowUtilityKindsPanel(false);
    setShowAccountPanel(false);
    setShowNotificationPanel(false);
    setShowSearchAlertPanel(false);
    setShowSearchForm(false);
  }, [clearMeasure, clearSearchPolygon, setPinDropModeSync]);

  const startPolygonTool = useCallback(() => {
    clearSearchPin();
    clearMeasure();
    setPinDropModeSync(false);
    setShowLayersPanel(false);
    setShowUtilityKindsPanel(false);
    setShowAccountPanel(false);
    setShowNotificationPanel(false);
    setShowSearchAlertPanel(false);
    setShowSearchForm(false);
    const draw = drawControlRef.current;
    polygonDrawModeRef.current = true;
    setPolygonDrawMode(true);
    setSearchPolygon(null);
    if (!draw) return;
    try {
      draw.deleteAll();
      draw.changeMode('draw_polygon');
    } catch {
      // ignore
    }
  }, [clearMeasure, clearSearchPin, setPinDropModeSync]);

  const startMeasureTool = useCallback(() => {
    clearSearchPolygon();
    setPinDropModeSync(false);
    setShowLayersPanel(false);
    setShowUtilityKindsPanel(false);
    setShowAccountPanel(false);
    setShowNotificationPanel(false);
    setShowSearchAlertPanel(false);
    setShowSearchForm(false);
    setMeasureResult(null);
    measureDrawModeRef.current = true;
    setMeasureDrawMode(true);
    const draw = drawControlRef.current;
    if (!draw) return;
    try {
      const ids = draw
        .getAll()
        .features.filter((f) => f.geometry?.type === 'LineString')
        .map((f) => String(f.id))
        .filter(Boolean);
      if (ids.length) draw.delete(ids);
      draw.changeMode('draw_line_string');
    } catch {
      // ignore
    }
  }, [clearSearchPolygon, setPinDropModeSync]);

  useEffect(() => {
    placeSearchPinRef.current = placeSearchPin;
  }, [placeSearchPin]);
  const spatialAnalysis = useMemo(() => {
    if (!searchPin && !searchPolygon) return null;
    const utilityCounts = new Map<string, number>();
    for (const item of mapUtilities) {
      if (
        !isLngLatInSpatialScope(item.lng, item.lat, {
          searchPin,
          searchRadiusKm,
          searchPolygon,
        })
      ) {
        continue;
      }
      const kind = String(item.kind || 'Tiện ích').trim() || 'Tiện ích';
      utilityCounts.set(kind, (utilityCounts.get(kind) || 0) + 1);
    }
    const utilityTotal = [...utilityCounts.values()].reduce((a, b) => a + b, 0);
    const avgPrice =
      filteredListings.length > 0
        ? Math.round(
            filteredListings.reduce((sum, item) => sum + item.price, 0) / filteredListings.length,
          )
        : 0;
    const areaHa = searchPolygon
      ? Math.round((turfArea(searchPolygon) / 10_000) * 10) / 10
      : null;
    const topUtilities = [...utilityCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([kind, count]) => ({ label: utilityKindLabel(kind), count }));
    return {
      listingCount: filteredListings.length,
      utilityTotal,
      avgPrice,
      areaHa,
      topUtilities,
    };
  }, [filteredListings, mapUtilities, searchPin, searchPolygon, searchRadiusKm]);

  const { logFilters, logClick } = useSearchAnalyticsLogger('map', {
    priceMin: DEFAULT_PRICE_MIN,
    priceMax: DEFAULT_PRICE_MAX,
  });
  // Bản đồ lọc theo mã phường; gửi kèm tên để backend khớp với tin chỉ lưu tên phường
  const appliedWardName = useMemo(
    () =>
      applied.ward && applied.ward !== 'all'
        ? wardOptions.find((w) => w.code === applied.ward)?.name
        : undefined,
    [applied.ward, wardOptions],
  );

  useEffect(() => {
    const hasPin = Boolean(searchPin);
    const hasPolygon = Boolean(searchPolygon);
    const eventType = hasPolygon ? 'polygon' : hasPin ? 'pin' : quickQuery.trim() ? 'query' : 'filter_apply';
    logFilters(
      {
        ward: applied.ward,
        wardName: appliedWardName,
        roomTypes: applied.roomTypes,
        priceMin: applied.priceMin,
        priceMax: applied.priceMax,
        areaMin: applied.areaMin,
        amenities: applied.amenities,
        serviceFeeFilter: applied.serviceFeeFilter,
        q: quickQuery,
        pin: searchPin
          ? { lat: searchPin.lat, lng: searchPin.lng, radiusKm: searchRadiusKm }
          : null,
        polygon: searchPolygon,
      },
      filteredListings.length,
      eventType,
    );
  }, [
    applied,
    appliedWardName,
    filteredListings.length,
    logFilters,
    quickQuery,
    searchPin,
    searchPolygon,
    searchRadiusKm,
  ]);


  /** Tin yêu thích: mới lưu trước; tin không còn trong dữ liệu (hết hạn / gỡ) đếm riêng */
  const favoritePanelData = useMemo(() => {
    const byBase = new Map<string, SampleRoomListing>();
    for (const l of allListings) {
      const id = baseListingId(l);
      if (!byBase.has(id)) byBase.set(id, l);
    }
    const onMap = new Map<string, SampleRoomListing>();
    for (const l of filteredListings) {
      const id = baseListingId(l);
      if (!onMap.has(id)) onMap.set(id, l);
    }
    const items: MapFavoriteItem[] = [];
    const missing: string[] = [];
    for (const id of [...favoriteIds].reverse()) {
      const mapItem = onMap.get(id);
      const listing = mapItem ?? byBase.get(id);
      if (!listing) {
        missing.push(id);
        continue;
      }
      items.push({ id, listing, onMap: Boolean(mapItem), href: listingDetailPath(listing) });
    }
    return { items, missing };
  }, [allListings, favoriteIds, filteredListings]);

  const isMobileRef = useRef(isMobile);
  isMobileRef.current = isMobile;

  /** Mở hướng dẫn: đưa giao diện về danh sách tin rồi chỉ giữ các bước có nút đang hiển thị */
  /** SOS: mở bảng khẩn cấp, lấy tâm bản đồ làm vị trí dự phòng khi không có GPS */
  const [sosCenter, setSosCenter] = useState<{ lat: number; lng: number } | null | undefined>(undefined);
  const openSos = useCallback(() => {
    const c = mapRef.current?.getCenter();
    setSosCenter(c ? { lat: c.lat, lng: c.lng } : null);
  }, []);

  const startTour = useCallback(() => {
    setMobileRailOpen(false);
    setPanelCollapsed(false);
    setShowDetailPanel(false);
    setShowSearchForm(false);
    setShowUtilityKindsPanel(false);
    setShowAccountPanel(false);
    setShowNotificationPanel(false);
    setShowSearchAlertPanel(false);
    setShowFavoritesPanel(false);
    setShowLayersPanel(false);
    if (isMobileRef.current) setSheetSnap('half');
    window.setTimeout(() => {
      setTourSteps(availableTourSteps(buildMapTourSteps({ isMobile: isMobileRef.current, isLoggedIn })));
    }, 350);
  }, [isLoggedIn]);

  const closeTour = useCallback(() => {
    markMapTourSeen();
    setTourSteps(null);
  }, []);

  // Khách lần đầu: tự mở hướng dẫn khi bản đồ đã hiện (không mở nếu vào thẳng 1 tin / Tìm trọ / bản đồ người đăng)
  useEffect(() => {
    if (
      emergency ||
      posterScope ||
      initialId ||
      searchParams.get('searchAlert') ||
      searchParams.get('timTro') ||
      searchParams.get('lop')
    )
      return;
    if (hasSeenMapTour()) return;
    const timer = window.setTimeout(startTour, 1200);
    return () => window.clearTimeout(timer);
    // chỉ xét 1 lần khi vào trang
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openFavoritesPanel = () => {
    setShowFavoritesPanel(true);
    setShowSearchAlertPanel(false);
    setShowNotificationPanel(false);
    setShowAccountPanel(false);
    setShowSearchForm(false);
    setShowUtilityKindsPanel(false);
    setShowLayersPanel(false);
    setShowDetailPanel(false);
    setPanelCollapsed(false);
    if (isMobile) setSheetSnap('full');
  };

  // Mở panel khác (tìm trọ, thông báo, chi tiết tin…) → đóng panel yêu thích
  useEffect(() => {
    if (showSearchAlertPanel || showNotificationPanel || showAccountPanel || showUtilityKindsPanel || showSearchForm || showDetailPanel) {
      setShowFavoritesPanel(false);
    }
  }, [showSearchAlertPanel, showNotificationPanel, showAccountPanel, showUtilityKindsPanel, showSearchForm, showDetailPanel]);

  const toggleAmenity = (name: string) => {
    setSelectedAmenities((prev) =>
      prev.includes(name) ? prev.filter((x) => x !== name) : [...prev, name],
    );
  };

  const toggleRoomType = (name: string) => {
    setSelectedRoomTypes((prev) =>
      prev.includes(name) ? prev.filter((x) => x !== name) : [...prev, name],
    );
  };

  const seenUtilityKindsRef = useRef<Set<string>>(new Set());
  const utilityKindsHydratedRef = useRef(false);

  useEffect(() => {
    if (!utilityKindNames.length) return;
    setEnabledUtilityKinds((prev) => {
      const next = new Set(prev.filter((kind) => utilityKindNames.includes(kind)));
      for (const kind of utilityKindNames) {
        const isNew = !seenUtilityKindsRef.current.has(kind);
        if (isNew) seenUtilityKindsRef.current.add(kind);
        if (isNew && (layerUtilities || !utilityKindsHydratedRef.current)) {
          next.add(kind);
        }
      }
      utilityKindsHydratedRef.current = true;
      const nextList = [...next];
      if (
        nextList.length === prev.length &&
        nextList.every((kind) => prev.includes(kind))
      ) {
        return prev;
      }
      return nextList;
    });
  }, [layerUtilities, utilityKindNames]);

  const toggleUtilityKind = useCallback((kind: string) => {
    setEnabledUtilityKinds((prev) => {
      if (prev.includes(kind)) return prev.filter((item) => item !== kind);
      return [...prev, kind];
    });
    setLayerUtilities(true);
  }, []);

  const setAllUtilityKinds = useCallback(
    (enabled: boolean) => {
      setEnabledUtilityKinds(enabled ? utilityKindNames : []);
      if (enabled) setLayerUtilities(true);
    },
    [utilityKindNames],
  );

  const openUtilityKindsPanel = useCallback(() => {
    setShowUtilityKindsPanel(true);
    setShowAccountPanel(false);
    setShowNotificationPanel(false);
    setShowSearchAlertPanel(false);
    setShowSearchForm(false);
    setShowDetailPanel(false);
    setPanelCollapsed(false);
    setShowLayersPanel(false);
  }, []);

  /**
   * Tin vẽ trên bản đồ: chỉ trong khung nhìn, tối đa 2 (zoom nhỏ nhất) … 1500 (zoom lớn) tin.
   * Khi phải cắt: tin mới đăng → gia hạn → chủ nhà → khách → (điểm uy tín, điểm tin).
   * Danh sách bên panel vẫn dùng filteredListings (không cắt).
   */
  const mapListings = useMemo(() => {
    if (!viewport) return filteredListings;
    const bounds = {
      contains: ([lng, lat]: [number, number]) =>
        lng >= viewport.west && lng <= viewport.east && lat >= viewport.south && lat <= viewport.north,
    };
    return pickListingsForViewport(filteredListings, bounds, viewport.zoom, selectedId);
  }, [filteredListings, selectedId, viewport]);

  const selected = useMemo(
    () => filteredListings.find((item) => item.id === selectedId) ?? null,
    [filteredListings, selectedId],
  );

  const flyToListing = useCallback((listing: SampleRoomListing) => {
    const map = mapRef.current;
    if (!map) return;
    map.flyTo({
      center: [listing.lng, listing.lat],
      zoom: Math.max(map.getZoom(), 15),
      essential: true,
      duration: 700,
    });
  }, []);

  const selectListing = useCallback(
    (listing: SampleRoomListing, openDetail = false) => {
      setSelectedId(listing.id);
      setDetailImageIndex(0);
      setDetailLightbox(null);
      flyToListing(listing);
      setShowListPanel(true);
      setPanelCollapsed(false);
      setShowSearchForm(false);
      setShowAccountPanel(false);
      setShowNotificationPanel(false);
      setShowSearchAlertPanel(false);
      if (openDetail) setShowDetailPanel(true);
    },
    [flyToListing],
  );

  const openListingDetail = useCallback(
    (listing: SampleRoomListing) => {
      logClick(baseListingId(listing), {
        ward: applied.ward,
        wardName: appliedWardName,
        roomTypes: applied.roomTypes,
        priceMin: applied.priceMin,
        priceMax: applied.priceMax,
        areaMin: applied.areaMin,
        amenities: applied.amenities,
        serviceFeeFilter: applied.serviceFeeFilter,
        q: quickQuery,
        pin: searchPin
          ? { lat: searchPin.lat, lng: searchPin.lng, radiusKm: searchRadiusKm }
          : null,
        polygon: searchPolygon,
      });
      selectListing(listing, true);
    },
    [
      applied,
      appliedWardName,
      logClick,
      quickQuery,
      searchPin,
      searchPolygon,
      searchRadiusKm,
      selectListing,
    ],
  );

  const openFilters = () => {
    setShowSearchForm(true);
    setPanelCollapsed(false);
    setShowLayersPanel(false);
    setShowUtilityKindsPanel(false);
    setShowAccountPanel(false);
    setShowNotificationPanel(false);
    setShowSearchAlertPanel(false);
  };

  useEffect(() => {
    if (alertDraft || focusAlertId != null) setFindTab('room');
  }, [alertDraft, focusAlertId]);

  const openSearchAlertPanel = () => {
    setShowSearchAlertPanel(true);
    setShowNotificationPanel(false);
    setShowAccountPanel(false);
    setShowSearchForm(false);
    setShowUtilityKindsPanel(false);
    setShowLayersPanel(false);
    setPanelCollapsed(false);
    if (isMobile) setSheetSnap('full');
  };

  /** Bộ lọc đang áp dụng — để form Tìm trọ "lấy theo bộ lọc hiện tại" */
  const mapFiltersSnapshot = useMemo<MapFiltersSnapshot>(
    () => ({
      criteria: {
        roomTypes: applied.roomTypes,
        priceMin: applied.priceMin > DEFAULT_PRICE_MIN ? applied.priceMin : 0,
        priceMax: applied.priceMax < DEFAULT_PRICE_MAX ? applied.priceMax : 0,
        areaMin: applied.areaMin,
        amenities: applied.amenities,
        serviceFeeFilter: applied.serviceFeeFilter,
      },
      wardCode: applied.ward && applied.ward !== 'all' ? applied.ward : null,
      pin: searchPin,
      radiusKm: searchRadiusKm,
    }),
    [applied, searchPin, searchRadiusKm],
  );

  /** Ranh giới phường (GeoJSON) — làm tròn 5 chữ số (~1 m) để body gửi nhiều phường vẫn nhỏ */
  const getWardGeometry = useCallback((code: string) => {
    const feature = wardsGeoRef.current?.features?.find((f) => String(f.properties?.ma_xa || '').trim() === code);
    const geom = feature?.geometry;
    if (!geom || (geom.type !== 'Polygon' && geom.type !== 'MultiPolygon')) return null;
    const round = (v: unknown): unknown =>
      Array.isArray(v) ? v.map(round) : typeof v === 'number' ? Math.round(v * 1e5) / 1e5 : v;
    return { type: geom.type, coordinates: round(geom.coordinates) } as Record<string, unknown>;
  }, []);

  /** Zoom bao trọn các phường (dùng khi yêu cầu Tìm trọ có nhiều phường) */
  const fitToWards = useCallback((codes: string[]) => {
    const map = mapRef.current;
    if (!map || codes.length === 0) return;
    let minLng = Infinity;
    let minLat = Infinity;
    let maxLng = -Infinity;
    let maxLat = -Infinity;
    const visit = (v: unknown) => {
      if (!Array.isArray(v)) return;
      if (typeof v[0] === 'number' && typeof v[1] === 'number') {
        minLng = Math.min(minLng, v[0]);
        maxLng = Math.max(maxLng, v[0]);
        minLat = Math.min(minLat, v[1]);
        maxLat = Math.max(maxLat, v[1]);
        return;
      }
      v.forEach(visit);
    };
    for (const code of codes) {
      const f = wardsGeoRef.current?.features?.find((x) => String(x.properties?.ma_xa || '').trim() === code);
      visit(f?.geometry?.coordinates);
    }
    if (!Number.isFinite(minLng)) return;
    map.fitBounds(
      [
        [minLng, minLat],
        [maxLng, maxLat],
      ],
      { padding: 48, duration: 700, maxZoom: 15 },
    );
  }, []);

  /** Ghim điểm cho form Tìm trọ: đóng panel, bật công cụ ghim; placeSearchPin ghi điểm vào bản nháp */
  const pickPointForAlert = () => {
    pickingForAlertRef.current = true;
    clearSearchPolygon();
    clearMeasure();
    setPinDropModeSync(true);
    setShowSearchAlertPanel(false);
    if (isMobile) setPanelCollapsed(true);
  };

  const selectAlertListing = (item: SearchAlertListing) => {
    const listing = allListings.find((l) => String(l.id) === item.id || baseListingId(l) === item.id);
    if (listing) openListingDetail(listing);
    else window.open(item.path, '_blank', 'noopener');
  };

  /** Áp yêu cầu Tìm trọ thành bộ lọc trên bản đồ (khu vực + tiêu chí) */
  const applySearchAlertToMap = (alert: SearchAlert) => {
    const c = alert.criteria;
    const wardCodes = alert.areaMode === 'ward' ? (alert.wardCodes?.length ? alert.wardCodes : alert.wardCode ? [alert.wardCode] : []) : [];
    const next: AppliedFilters = {
      // Bộ lọc bản đồ chỉ nhận 1 phường; nhiều phường → lọc tiêu chí khác + zoom bao các phường
      ward: wardCodes.length === 1 ? wardCodes[0]! : 'all',
      roomTypes: c.roomTypes,
      priceMin: c.priceMin || DEFAULT_PRICE_MIN,
      priceMax: c.priceMax || DEFAULT_PRICE_MAX,
      areaMin: c.areaMin,
      amenities: c.amenities,
      serviceFeeFilter: c.serviceFeeFilter,
    };
    setWard(next.ward);
    setSelectedRoomTypes(next.roomTypes);
    setPriceMin(next.priceMin);
    setPriceMax(next.priceMax);
    setAreaMin(next.areaMin);
    setSelectedAmenities(next.amenities);
    setServiceFeeFilter(next.serviceFeeFilter);
    setApplied(next);
    clearSearchPolygon();
    if (alert.areaMode === 'radius' && alert.centerLat != null && alert.centerLng != null) {
      const radius = (SEARCH_RADIUS_KM_OPTIONS as readonly number[]).includes(Number(alert.radiusKm))
        ? (Number(alert.radiusKm) as SearchRadiusKm)
        : searchRadiusKm;
      setSearchRadiusKm(radius);
      setSearchPin({ lat: alert.centerLat, lng: alert.centerLng });
      mapRef.current?.flyTo({ center: [alert.centerLng, alert.centerLat], zoom: 14, essential: true, duration: 700 });
    } else {
      clearSearchPin();
      if (wardCodes.length > 1) fitToWards(wardCodes);
    }
    setShowSearchAlertPanel(false);
    setShowDetailPanel(false);
    setShowListPanel(true);
    setPanelCollapsed(false);
  };

  // Chỉ tải tiện ích khi cần: bật lớp, mở panel loại tiện ích (hoặc phân tích quanh ghim / vùng vẽ — xem ensureUtilities)
  useEffect(() => {
    if (layerUtilities || showUtilityKindsPanel) void ensureUtilities();
  }, [layerUtilities, showUtilityKindsPanel, ensureUtilities]);

  // /maps?lop=tien-ich (menu "Bản đồ tiện ích") → bật lớp tiện ích + mở panel chọn loại tiện ích;
  // chưa bật loại nào (trạng thái đã lưu) → bật tất cả để bản đồ có điểm tiện ích ngay
  const utilitiesFromUrlRef = useRef(!emergency && searchParams.get('lop') === 'tien-ich');
  useEffect(() => {
    if (!utilitiesFromUrlRef.current) return;
    setLayerUtilities(true);
    openUtilityKindsPanel();
    if (isMobileViewport()) setSheetSnap('full');
    // chỉ lần đầu
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!utilitiesFromUrlRef.current || !utilityKindNames.length) return;
    utilitiesFromUrlRef.current = false;
    setEnabledUtilityKinds((prev) => (prev.length ? prev : utilityKindNames));
  }, [utilityKindNames]);

  // Mở từ link email / thông báo; /maps?timTro=1 (nút "Đăng ký tìm trọ") → mở sẵn form tạo yêu cầu
  useEffect(() => {
    if (focusAlertId) {
      setShowSearchAlertPanel(true);
      setPanelCollapsed(false);
    } else if (searchParams.get('timTro') === 'quan-ly') {
      // Từ modal /tin-dang-tro khi đã đủ số yêu cầu → mở danh sách để quản lý
      openSearchAlertPanel();
    } else if (searchParams.get('timTro')) {
      setAlertDraft(draftFromFilters(mapFiltersSnapshot, null));
      openSearchAlertPanel();
      if (isMobileViewport()) setSheetSnap('full');
    }
    // chỉ lần đầu
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openNotificationPanel = () => {
    setShowNotificationPanel(true);
    setShowAccountPanel(false);
    setShowSearchAlertPanel(false);
    setShowSearchForm(false);
    setShowUtilityKindsPanel(false);
    setShowLayersPanel(false);
    setPanelCollapsed(false);
    if (isMobile) setSheetSnap('full');
  };

  const openAccountPanel = () => {
    setShowNotificationPanel(false);
    setShowSearchAlertPanel(false);
    setShowAccountPanel(true);
    setShowSearchForm(false);
    setShowUtilityKindsPanel(false);
    setShowLayersPanel(false);
    setPanelCollapsed(false);
    if (isMobile) setSheetSnap('full');
  };

  const onSearchSubmit = (event: FormEvent) => {
    event.preventDefault();
    setApplied({
      ward,
      roomTypes: selectedRoomTypes,
      priceMin,
      priceMax,
      areaMin,
      amenities: selectedAmenities,
      serviceFeeFilter,
    });
    setShowSearchForm(false);
    setShowListPanel(true);
    setShowDetailPanel(false);
    setPanelCollapsed(false);
  };

  const resetDraftFilters = () => {
    setWard('all');
    setSelectedRoomTypes([]);
    setPriceMin(DEFAULT_PRICE_MIN);
    setPriceMax(DEFAULT_PRICE_MAX);
    setAreaMin(0);
    setSelectedAmenities([]);
    setServiceFeeFilter('all');
    setShowPricePanel(false);
  };

  // Giữ bộ lọc / gim / polygon qua loading & remount trong cùng tab
  // (không lưu selectedId — panel chi tiết chỉ mở theo thao tác hoặc ?id=)
  useEffect(() => {
    if (emergency) return;
    saveMapSearchState({
      v: 1,
      // URL tương ứng trạng thái này (giống URL hiệu ứng đồng bộ ghi lên thanh địa chỉ)
      href: posterScope
        ? `${window.location.pathname}${window.location.search}`
        : mapSeoHref(buildMapSeoUrl(appliedSeo), new URLSearchParams(window.location.search)),
      ward,
      roomTypes: selectedRoomTypes,
      priceMin,
      priceMax,
      areaMin,
      amenities: selectedAmenities,
      serviceFeeFilter,
      applied,
      quickQuery,
      searchPin,
      searchRadiusKm,
      searchPolygon,
      listSort,
      onlyFavorites,
    });
  }, [
    applied,
    areaMin,
    onlyFavorites,
    listSort,
    priceMax,
    priceMin,
    quickQuery,
    searchPin,
    searchPolygon,
    searchRadiusKm,
    selectedAmenities,
    selectedRoomTypes,
    serviceFeeFilter,
    ward,
    appliedSeo,
    posterScope,
    emergency,
  ]);

  useEffect(() => {
    let cancelled = false;
    void fetch('/api/geo/wards/list')
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: { items?: CanThoWardListItem[] } | null) => {
        if (cancelled || !payload?.items) return;
        setWardOptions(payload.items);
        const normalize = (raw: string) => resolveStoredWardCode(raw, payload.items!);
        setWard((prev) => normalize(prev));
        setApplied((prev) => ({ ...prev, ward: normalize(prev.ward) }));
      })
      .catch(() => {
        // fallback: dropdown lấy từ sample listings
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!token || !mapContainerRef.current || mapRef.current) return;
    let cancelled = false;

    void (async () => {
      const mapboxgl = (await import('mapbox-gl')).default;
      if (cancelled || !mapContainerRef.current) return;

      mapboxgl.accessToken = token;
      const map = new mapboxgl.Map({
        container: mapContainerRef.current,
        style: 'mapbox://styles/mapbox/satellite-streets-v12',
        center: [CAN_THO_MAP_CENTER.lng, CAN_THO_MAP_CENTER.lat],
        zoom: CAN_THO_MAP_CENTER.zoom,
        attributionControl: false,
        maxBounds: CAN_THO_MAP_MAX_BOUNDS,
        minZoom: CAN_THO_MAP_MIN_ZOOM,
      });
      map.addControl(new mapboxgl.AttributionControl({ compact: true }), 'bottom-left');
      mapRef.current = map;

      map.on('load', async () => {
        if (cancelled) return;
        try {
          const response = await fetch('/api/geo/wards');
          if (!response.ok) throw new Error(`wards_${response.status}`);
          const geojson = await response.json();
          wardsGeoRef.current = geojson;

          if (cancelled || !mapRef.current) return;
          if (!map.getSource(WARD_SOURCE_ID)) {
            map.addSource(WARD_SOURCE_ID, {
              type: 'geojson',
              data: geojson,
            });
          }

          if (!map.getLayer(WARD_FILL_ID)) {
            map.addLayer({
              id: WARD_FILL_ID,
              type: 'fill',
              source: WARD_SOURCE_ID,
              paint: {
                'fill-color': '#0F766E',
                'fill-opacity': 0.12,
              },
            });
          }

          if (!map.getLayer(WARD_LINE_ID)) {
            map.addLayer({
              id: WARD_LINE_ID,
              type: 'line',
              source: WARD_SOURCE_ID,
              paint: {
                'line-color': '#F59E0B',
                'line-width': 1.2,
                'line-opacity': 0.85,
              },
            });
          }

          if (!map.getLayer(WARD_HIGHLIGHT_ID)) {
            map.addLayer({
              id: WARD_HIGHLIGHT_ID,
              type: 'fill',
              source: WARD_SOURCE_ID,
              filter: ['==', ['get', 'ma_xa'], ''],
              paint: {
                'fill-color': '#F59E0B',
                'fill-opacity': 0.28,
              },
            });
          }

          ensureUtilitiesClusterLayers(map);
          setUtilitiesLayerVisibility(map, false);

          setWardsLayerReady(true);
        } catch {
          // Map vẫn dùng được với markers tin đăng
        }

        if (!cancelled) setMapReady(true);
      });
    })();

    return () => {
      cancelled = true;
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      if (searchPinMarkerRef.current) {
        searchPinMarkerRef.current.remove();
        searchPinMarkerRef.current = null;
      }
      mapRef.current?.remove();
      mapRef.current = null;
      setWardsLayerReady(false);
    };
  }, [token]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !wardsLayerReady || !map.getLayer(WARD_HIGHLIGHT_ID)) return;

    const selectedWard = applied.ward !== 'all' ? applied.ward : '';
    map.setFilter(WARD_HIGHLIGHT_ID, ['==', ['get', 'ma_xa'], selectedWard]);

    if (!selectedWard) return;

    const feature = (wardsGeoRef.current?.features || []).find(
      (f) => String(f.properties?.ma_xa || '') === selectedWard,
    );
    if (!feature?.geometry) return;

    void (async () => {
      try {
        const mapboxgl = (await import('mapbox-gl')).default;
        const bounds = new mapboxgl.LngLatBounds();
        const geom = feature.geometry as {
          type: string;
          coordinates: number[][][] | number[][][][];
        };

        const extendRing = (ring: number[][]) => {
          for (const coord of ring) {
            if (Array.isArray(coord) && coord.length >= 2) {
              bounds.extend([coord[0], coord[1]]);
            }
          }
        };

        if (geom.type === 'Polygon') {
          for (const ring of geom.coordinates as number[][][]) extendRing(ring);
        } else if (geom.type === 'MultiPolygon') {
          for (const poly of geom.coordinates as number[][][][]) {
            for (const ring of poly) extendRing(ring);
          }
        }

        if (!bounds.isEmpty()) {
          map.fitBounds(bounds, { padding: 56, maxZoom: 13, duration: 700 });
        }
      } catch {
        // ignore
      }
    })();
  }, [applied.ward, wardsLayerReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !wardsLayerReady) return;
    const visibility = layerWards ? 'visible' : 'none';
    for (const id of [WARD_FILL_ID, WARD_LINE_ID, WARD_HIGHLIGHT_ID]) {
      if (map.getLayer(id)) {
        map.setLayoutProperty(id, 'visibility', visibility);
      }
    }
  }, [layerWards, wardsLayerReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    // Máy tính: rail ~56px + panel ~360px (GMaps-style) khi mở.
    // Điện thoại: panel là bottom sheet → đệm dưới theo chiều cao sheet (nấc full giữ như half),
    // để marker được chọn nằm phía trên sheet.
    const vh = window.innerHeight;
    const leftPad = isMobile ? 16 : panelCollapsed ? 64 : 420;
    const bottomPad =
      isMobile && !panelCollapsed
        ? Math.min(sheetSnapPx(sheetSnap === 'full' ? 'half' : sheetSnap, vh), vh - 160)
        : 16;
    map.easeTo({
      padding: {
        top: 8,
        left: leftPad,
        bottom: bottomPad,
        right: isMobile ? 16 : 48,
      },
      duration: 350,
    });
  }, [mapReady, panelCollapsed, isMobile, sheetSnap]);

  useEffect(() => {
    const mq = window.matchMedia(MOBILE_MEDIA_QUERY);
    const sync = () => {
      setIsMobile(mq.matches);
      if (!mq.matches) setMobileRailOpen(false);
    };
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // Mở sheet: bộ lọc → gần toàn màn hình; danh sách / chi tiết tin → nửa màn hình
  useEffect(() => {
    if (!isMobile || panelCollapsed) return;
    setSheetSnap(showSearchForm || showAccountPanel || showNotificationPanel || showSearchAlertPanel || showFavoritesPanel ? 'full' : 'half');
  }, [isMobile, panelCollapsed, showDetailPanel, showSearchForm, showAccountPanel, showNotificationPanel, showSearchAlertPanel, showFavoritesPanel]);

  const onSheetPointerDown = (event: React.PointerEvent<HTMLElement>) => {
    const el = sheetRef.current;
    if (!el) return;
    const h = el.getBoundingClientRect().height;
    sheetDragRef.current = { startY: event.clientY, startH: h, lastH: h, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onSheetPointerMove = (event: React.PointerEvent<HTMLElement>) => {
    const drag = sheetDragRef.current;
    if (!drag) return;
    const dy = event.clientY - drag.startY;
    if (Math.abs(dy) > 4) drag.moved = true;
    if (!drag.moved) return;
    const vh = window.innerHeight;
    drag.lastH = Math.max(56, Math.min(vh - SHEET_TOP_GAP_PX, drag.startH - dy));
    setSheetDragPx(drag.lastH);
  };

  const onSheetPointerUp = () => {
    const drag = sheetDragRef.current;
    sheetDragRef.current = null;
    setSheetDragPx(null);
    if (!drag) return;
    if (!drag.moved) {
      // Chạm vào thanh nắm: nửa ↔ toàn màn hình
      setSheetSnap((snap) => (snap === 'full' ? 'half' : 'full'));
      return;
    }
    const vh = window.innerHeight;
    // Kéo xuống dưới nấc thấp nhất → đóng sheet (về bản đồ)
    if (drag.lastH < SHEET_PEEK_PX * 0.7) {
      setPanelCollapsed(true);
      setShowSearchForm(false);
      return;
    }
    // Ưu tiên hướng kéo: kéo lên/xuống quá 60px thì sang nấc kế tiếp
    const order: SheetSnap[] = ['peek', 'half', 'full'];
    const current = order.reduce((best, snap) =>
      Math.abs(sheetSnapPx(snap, vh) - drag.startH) < Math.abs(sheetSnapPx(best, vh) - drag.startH) ? snap : best,
    );
    const delta = drag.lastH - drag.startH;
    const idx = order.indexOf(current);
    let next = order.reduce((best, snap) =>
      Math.abs(sheetSnapPx(snap, vh) - drag.lastH) < Math.abs(sheetSnapPx(best, vh) - drag.lastH) ? snap : best,
    );
    if (next === current && Math.abs(delta) > 60) {
      next = order[Math.max(0, Math.min(order.length - 1, idx + (delta > 0 ? 1 : -1)))];
    }
    setSheetSnap(next);
  };

  /** Thanh kéo khi sheet đang đóng: chạm hoặc vuốt lên → mở danh sách */
  const collapsedSwipeRef = useRef<number | null>(null);


  const markersFitKeyRef = useRef('');

  // Điện thoại: mở trang thấy bản đồ trước (panel thu gọn), trừ khi link mở sẵn 1 tin
  useEffect(() => {
    if (isMobileViewport() && !showDetailPanel) setPanelCollapsed(true);
    // chỉ chạy lần đầu
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    listingsByIdRef.current = new Map(allListings.map((item) => [item.id, item]));
  }, [allListings]);

  useEffect(() => {
    openListingDetailRef.current = openListingDetail;
  }, [openListingDetail]);

  // Đồng bộ mode marker theo zoom (giống phương án trước)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const syncMode = () => {
      const zoom = map.getZoom();
      setMapZoom(zoom);
      const next = resolveMarkerVisualMode(zoom, mapListings.length, {
        showPrices: layerPrices,
      });
      setMarkerVisualMode((prev) => (prev === next ? prev : next));
    };

    const syncViewport = () => {
      const b = map.getBounds();
      if (!b) return;
      // Đệm 15% mỗi cạnh để ghim sát mép không biến mất khi vừa kéo bản đồ
      const padLng = (b.getEast() - b.getWest()) * 0.15;
      const padLat = (b.getNorth() - b.getSouth()) * 0.15;
      const next = {
        zoom: map.getZoom(),
        west: b.getWest() - padLng,
        east: b.getEast() + padLng,
        south: b.getSouth() - padLat,
        north: b.getNorth() + padLat,
      };
      setViewport((prev) =>
        prev &&
        prev.zoom === next.zoom &&
        prev.west === next.west &&
        prev.east === next.east &&
        prev.south === next.south &&
        prev.north === next.north
          ? prev
          : next,
      );
    };

    const onZoomEnd = () => {
      syncMode();
      syncViewport();
      setMapZoomTick((n) => n + 1);
    };

    // Chọn lại tin ưu tiên theo khung nhìn mới (mapListings đổi → các effect vẽ tự chạy lại)
    const onMoveEnd = () => syncViewport();

    syncMode();
    syncViewport();
    map.on('zoomend', onZoomEnd);
    map.on('moveend', onMoveEnd);
    return () => {
      map.off('zoomend', onZoomEnd);
      map.off('moveend', onMoveEnd);
    };
  }, [layerPrices, mapListings.length, mapReady]);

  // GeoJSON cluster (chỉ khi dữ liệu lớn / zoom thấp) + fit bounds
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    ensureListingsClusterLayers(map);
    const source = map.getSource(LISTINGS_SOURCE_ID) as GeoJSONSource | undefined;
    if (!source) return;

    const zoom = map.getZoom();
    const useClusterMode = layerListings && zoom < CLUSTER_BELOW_ZOOM;

    source.setData(listingsToGeoJson(layerListings ? mapListings : []));
    (map.getSource(LISTINGS_PRIVACY_SOURCE_ID) as GeoJSONSource | undefined)?.setData(
      privacyCirclesGeoJson(layerListings ? mapListings : []),
    );

    const setVis = (id: string, visible: boolean) => {
      if (map.getLayer(id)) {
        map.setLayoutProperty(id, 'visibility', visible ? 'visible' : 'none');
      }
    };

    setVis(LISTINGS_CLUSTERS_LAYER_ID, useClusterMode);
    setVis(LISTINGS_CLUSTER_COUNT_LAYER_ID, useClusterMode);
    setVis(LISTINGS_UNCLUSTERED_LAYER_ID, useClusterMode);
    setVis(LISTINGS_PRICE_LABEL_LAYER_ID, useClusterMode && layerPrices);

    if (map.getLayer(LISTINGS_CLUSTERS_LAYER_ID)) {
      map.setPaintProperty(LISTINGS_CLUSTERS_LAYER_ID, 'circle-color', [
        'step',
        ['get', 'point_count'],
        '#F59E0B',
        25,
        '#E5A800',
        80,
        '#F59E0B',
      ]);
      map.setPaintProperty(LISTINGS_CLUSTERS_LAYER_ID, 'circle-opacity', 0.95);
    }
    if (map.getLayer(LISTINGS_CLUSTER_COUNT_LAYER_ID)) {
      map.setPaintProperty(LISTINGS_CLUSTER_COUNT_LAYER_ID, 'text-color', '#0a0c10');
    }

    const fitKey = `${layerListings}|${filteredListings.map((l) => l.id).join(',')}|${JSON.stringify(applied)}|${quickQuery}|${searchPin ? `${searchPin.lat},${searchPin.lng},${searchRadiusKm}` : ''}|poly:${searchPolygon ? '1' : '0'}`;
    if (fitKey !== markersFitKeyRef.current && layerListings) {
      markersFitKeyRef.current = fitKey;
      void (async () => {
        const mapboxgl = (await import('mapbox-gl')).default;
        if (searchPolygon) {
          const bounds = new mapboxgl.LngLatBounds();
          const pushCoords = (coords: unknown) => {
            if (!Array.isArray(coords)) return;
            if (typeof coords[0] === 'number' && typeof coords[1] === 'number') {
              bounds.extend([coords[0] as number, coords[1] as number]);
              return;
            }
            for (const child of coords) pushCoords(child);
          };
          pushCoords(searchPolygon.coordinates);
          if (!bounds.isEmpty()) {
            map.fitBounds(bounds, { padding: 72, maxZoom: 15, duration: 700 });
          }
          return;
        }
        if (searchPin) {
          const ring = searchRadiusPolygon(searchPin.lng, searchPin.lat, searchRadiusKm).geometry
            .coordinates[0];
          const bounds = new mapboxgl.LngLatBounds();
          for (const coord of ring) bounds.extend(coord as [number, number]);
          if (!bounds.isEmpty()) {
            map.fitBounds(bounds, { padding: 72, maxZoom: 14, duration: 700 });
          }
          return;
        }
        if (filteredListings.length === 0) return;
        if (filteredListings.length === 1) {
          map.flyTo({
            center: [filteredListings[0].lng, filteredListings[0].lat],
            zoom: 14.5,
            essential: true,
          });
        } else {
          const bounds = new mapboxgl.LngLatBounds();
          filteredListings.forEach((item) => bounds.extend([item.lng, item.lat]));
          if (!bounds.isEmpty()) {
            map.fitBounds(bounds, { padding: 80, maxZoom: 14, duration: 700 });
          }
        }
      })();
    }
  }, [
    applied,
    filteredListings,
    mapListings,
    layerListings,
    layerPrices,
    mapReady,
    mapZoomTick,
    quickQuery,
    searchPin,
    searchPolygon,
    searchRadiusKm,
  ]);

  // Click cluster (khi bật cụm)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    ensureListingsClusterLayers(map);

    const onClusterClick = (event: MapLayerMouseEvent) => {
      if (pinDropModeRef.current) {
        if (polygonDrawModeRef.current || measureDrawModeRef.current) return;
        placeSearchPinRef.current(event.lngLat.lng, event.lngLat.lat);
        return;
      }
      const feature = event.features?.[0];
      const clusterId = feature?.properties?.cluster_id;
      if (clusterId == null || !feature?.geometry || feature.geometry.type !== 'Point') return;
      const coords = feature.geometry.coordinates.slice() as [number, number];
      const source = map.getSource(LISTINGS_SOURCE_ID) as GeoJSONSource;
      source.getClusterExpansionZoom(Number(clusterId), (err, zoom) => {
        if (err || zoom == null) return;
        map.easeTo({
          center: coords,
          zoom: Math.max(zoom, CLUSTER_BELOW_ZOOM),
        });
      });
    };

    const onPointClick = (event: MapLayerMouseEvent) => {
      if (polygonDrawModeRef.current || measureDrawModeRef.current) return;
      if (pinDropModeRef.current) {
        placeSearchPinRef.current(event.lngLat.lng, event.lngLat.lat);
        return;
      }
      const id = String(event.features?.[0]?.properties?.id || '');
      const listing = listingsByIdRef.current.get(id);
      if (!listing) return;
      openListingDetailRef.current(listing);
    };

    const setPointer = () => {
      map.getCanvas().style.cursor = 'pointer';
    };
    const clearPointer = () => {
      map.getCanvas().style.cursor = '';
    };

    map.on('click', LISTINGS_CLUSTERS_LAYER_ID, onClusterClick);
    map.on('click', LISTINGS_UNCLUSTERED_LAYER_ID, onPointClick);
    map.on('click', LISTINGS_PRICE_LABEL_LAYER_ID, onPointClick);
    map.on('mouseenter', LISTINGS_CLUSTERS_LAYER_ID, setPointer);
    map.on('mouseleave', LISTINGS_CLUSTERS_LAYER_ID, clearPointer);
    map.on('mouseenter', LISTINGS_UNCLUSTERED_LAYER_ID, setPointer);
    map.on('mouseleave', LISTINGS_UNCLUSTERED_LAYER_ID, clearPointer);

    return () => {
      map.off('click', LISTINGS_CLUSTERS_LAYER_ID, onClusterClick);
      map.off('click', LISTINGS_UNCLUSTERED_LAYER_ID, onPointClick);
      map.off('click', LISTINGS_PRICE_LABEL_LAYER_ID, onPointClick);
      map.off('mouseenter', LISTINGS_CLUSTERS_LAYER_ID, setPointer);
      map.off('mouseleave', LISTINGS_CLUSTERS_LAYER_ID, clearPointer);
      map.off('mouseenter', LISTINGS_UNCLUSTERED_LAYER_ID, setPointer);
      map.off('mouseleave', LISTINGS_UNCLUSTERED_LAYER_ID, clearPointer);
    };
  }, [mapReady]);

  // HTML markers thích ứng zoom (dot / price / detail) — như phương án trước
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    let cancelled = false;
    void (async () => {
      const mapboxgl = (await import('mapbox-gl')).default;
      if (cancelled || !mapRef.current) return;

      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      if (selectedMarkerRef.current) {
        selectedMarkerRef.current.remove();
        selectedMarkerRef.current = null;
      }

      if (!layerListings) return;

      const count = mapListings.length;
      const zoom = map.getZoom();
      if (zoom < CLUSTER_BELOW_ZOOM) return;

      const baseMode = resolveMarkerVisualMode(zoom, count, { showPrices: layerPrices });
      const targets = pickListingsForHtmlMarkers(map, mapListings, selectedId);

      markersRef.current = targets.map((listing) => {
        const active = listing.id === selectedId;
        const mode: MarkerVisualMode =
          active && baseMode !== 'detail'
            ? baseMode === 'dot'
              ? 'price'
              : 'detail'
            : baseMode;
        const el = createPriceMarkerElement(listing, active, mode);
        el.addEventListener('click', (event) => {
          event.stopPropagation();
          if (pinDropModeRef.current) {
            placeSearchPinRef.current(listing.lng, listing.lat);
            return;
          }
          openListingDetail(listing);
        });
        const marker = new mapboxgl.Marker({
          element: el,
          // Điểm màu: tâm = toạ độ; bong bóng giá: mũi nhọn đáy = toạ độ
          anchor: mode === 'dot' ? 'center' : 'bottom',
          offset: [0, 0],
          pitchAlignment: 'viewport',
          rotationAlignment: 'viewport',
        })
          .setLngLat([listing.lng, listing.lat])
          .addTo(map);
        const node = marker.getElement();
        node.style.setProperty('position', 'absolute', 'important');
        node.style.pointerEvents = pinDropModeRef.current ? 'none' : 'auto';
        if (active) node.style.zIndex = '8';
        return marker;
      });
    })();

    return () => {
      cancelled = true;
    };
  }, [
    mapListings,
    layerListings,
    layerPrices,
    mapReady,
    mapZoomTick,
    markerVisualMode,
    openListingDetail,
    selectedId,
  ]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    ensureUtilitiesClusterLayers(map);
    const source = map.getSource(UTILITIES_SOURCE_ID) as GeoJSONSource | undefined;
    if (!source) return;

    source.setData(utilitiesToGeoJson(visibleUtilities));
    const showLayer = visibleUtilities.length > 0;
    setUtilitiesLayerVisibility(map, showLayer);
    if (map.getLayer(UTILITIES_POINTS_LAYER_ID)) {
      map.setPaintProperty(
        UTILITIES_POINTS_LAYER_ID,
        'circle-color',
        utilityPointColorExpression(utilityKindNames) as never,
      );
    }

    const onClusterClick = (event: MapLayerMouseEvent) => {
      if (pinDropModeRef.current) {
        placeSearchPinRef.current(event.lngLat.lng, event.lngLat.lat);
        return;
      }
      const features = map.queryRenderedFeatures(event.point, {
        layers: [UTILITIES_CLUSTERS_LAYER_ID],
      });
      const clusterId = features[0]?.properties?.cluster_id;
      if (clusterId == null) return;
      const geoSource = map.getSource(UTILITIES_SOURCE_ID) as GeoJSONSource & {
        getClusterExpansionZoom: (
          clusterId: number,
          callback: (error: Error | null, zoom: number) => void,
        ) => void;
      };
      geoSource.getClusterExpansionZoom(Number(clusterId), (error, zoom) => {
        if (error) return;
        const coordinates = (features[0].geometry as GeoJSON.Point).coordinates as [
          number,
          number,
        ];
        map.easeTo({ center: coordinates, zoom: Math.min(Math.max(zoom, 14), 16) });
      });
    };

    const onClusterEnter = () => {
      if (pinDropModeRef.current) {
        map.getCanvas().style.cursor = 'crosshair';
        return;
      }
      map.getCanvas().style.cursor = 'pointer';
    };
    const onClusterLeave = () => {
      map.getCanvas().style.cursor = pinDropModeRef.current ? 'crosshair' : '';
    };

    map.on('click', UTILITIES_CLUSTERS_LAYER_ID, onClusterClick);
    map.on('mouseenter', UTILITIES_CLUSTERS_LAYER_ID, onClusterEnter);
    map.on('mouseleave', UTILITIES_CLUSTERS_LAYER_ID, onClusterLeave);

    return () => {
      map.off('click', UTILITIES_CLUSTERS_LAYER_ID, onClusterClick);
      map.off('mouseenter', UTILITIES_CLUSTERS_LAYER_ID, onClusterEnter);
      map.off('mouseleave', UTILITIES_CLUSTERS_LAYER_ID, onClusterLeave);
    };
  }, [layerUtilities, mapReady, mapZoomTick, utilityKindNames, visibleUtilities]);

  useEffect(() => {
    if (selectedId && !filteredListings.some((item) => item.id === selectedId)) {
      setSelectedId(null);
      setShowDetailPanel(false);
    }
  }, [filteredListings, selectedId]);

  /** Xã/phường (theo ranh giới) chứa điểm — null nếu ngoài ranh hoặc chưa tải ranh giới */
  const findWardAt = useCallback((lng: number, lat: number) => {
    const features = wardsGeoRef.current?.features || [];
    const pt = turfPoint([lng, lat]);
    return (
      features.find((f) => {
        const t = f.geometry?.type;
        if (t !== 'Polygon' && t !== 'MultiPolygon') return false;
        try {
          return booleanPointInPolygon(pt, f as unknown as Feature<Polygon | MultiPolygon>);
        } catch {
          return false;
        }
      }) ?? null
    );
  }, []);

  /** Xã/phường chứa điểm click (theo ranh giới) → nạp dịch vụ vào panel, tô sáng ranh xã/phường */
  const pickAreaWard = useCallback((lng: number, lat: number) => {
    const map = mapRef.current;
    const hit = findWardAt(lng, lat);
    setPanelCollapsed(false);
    const code = String(hit?.properties?.ma_xa || '').trim();
    if (!code) {
      setAreaWard(null);
      setAreaWardUnknown(true);
      if (map?.getLayer(WARD_HIGHLIGHT_ID)) map.setFilter(WARD_HIGHLIGHT_ID, ['==', ['get', 'ma_xa'], '']);
      return;
    }
    const unit = CAN_THO_WARDS_NEW.find((w) => w.id === code);
    setAreaWardUnknown(false);
    setAreaWard({
      code,
      name: unit?.fullName || String(hit?.properties?.ten_xa || code),
      slug: unit?.slug || code,
    });
    if (map?.getLayer(WARD_HIGHLIGHT_ID)) map.setFilter(WARD_HIGHLIGHT_ID, ['==', ['get', 'ma_xa'], code]);
  }, [findWardAt]);

  const startAreaExplore = useCallback(() => {
    if (areaExploreRef.current) return;
    areaExploreRef.current = true;
    areaSavedLayersRef.current = { listings: layerListings, prices: layerPrices, wards: layerWards };
    setAreaExplore(true);
    setAreaWard(null);
    setAreaWardUnknown(false);
    // Tắt tin đăng + nhãn giá; bật ranh xã/phường để thấy vùng đang chọn
    setLayerListings(false);
    setLayerPrices(false);
    setLayerWards(true);
    setSelectedId(null);
    setShowDetailPanel(false);
    setShowSearchForm(false);
    setShowFavoritesPanel(false);
    setShowSearchAlertPanel(false);
    setShowNotificationPanel(false);
    setShowAccountPanel(false);
    setShowUtilityKindsPanel(false);
    setPinDropModeSync(false);
    setPanelCollapsed(false);
  }, [layerListings, layerPrices, layerWards, setPinDropModeSync]);

  const stopAreaExplore = useCallback(() => {
    if (!areaExploreRef.current) return;
    areaExploreRef.current = false;
    setAreaExplore(false);
    setAreaWard(null);
    setAreaWardUnknown(false);
    const saved = areaSavedLayersRef.current;
    areaSavedLayersRef.current = null;
    if (saved) {
      setLayerListings(saved.listings);
      setLayerPrices(saved.prices);
      setLayerWards(saved.wards);
    }
    const map = mapRef.current;
    if (map?.getLayer(WARD_HIGHLIGHT_ID)) {
      map.setFilter(WARD_HIGHLIGHT_ID, ['==', ['get', 'ma_xa'], applied.ward !== 'all' ? applied.ward : '']);
    }
  }, [applied.ward]);

  // Mở panel khác (bộ lọc, tài khoản, chi tiết tin…) → thoát chế độ dịch vụ khu vực, trả lại các lớp đã bật
  useEffect(() => {
    if (
      areaExplore &&
      (showFavoritesPanel ||
        showSearchAlertPanel ||
        showNotificationPanel ||
        showAccountPanel ||
        showUtilityKindsPanel ||
        showSearchForm ||
        showDetailPanel)
    ) {
      stopAreaExplore();
    }
  }, [
    areaExplore,
    showFavoritesPanel,
    showSearchAlertPanel,
    showNotificationPanel,
    showAccountPanel,
    showUtilityKindsPanel,
    showSearchForm,
    showDetailPanel,
    stopAreaExplore,
  ]);

  /** Chấm xanh "bạn ở đây" (thay chấm cũ nếu có) */
  const showUserDot = useCallback(async (lng: number, lat: number) => {
    const map = mapRef.current;
    if (!map) return;
    const { default: mapboxgl } = await import('mapbox-gl');
    userMarkerRef.current?.remove();
    const el = document.createElement('div');
    el.setAttribute('aria-label', 'Vị trí của bạn');
    el.style.cssText =
      'width:16px;height:16px;border-radius:9999px;background:#2563EB;border:3px solid #fff;box-shadow:0 0 0 6px rgba(37,99,235,0.25),0 1px 4px rgba(15,23,42,0.4);';
    userMarkerRef.current = new mapboxgl.Marker({ element: el }).setLngLat([lng, lat]).addTo(map);
  }, []);

  useEffect(() => {
    if (!locateMsg) return;
    const t = window.setTimeout(() => setLocateMsg(null), 5000);
    return () => window.clearTimeout(t);
  }, [locateMsg]);

  /**
   * Nút "Tìm quanh tôi": lấy vị trí hiện tại → ghim tại đó và tìm tin trong bán kính đang chọn.
   * Đang bật chế độ "Dịch vụ theo khu vực" thì liệt kê dịch vụ của xã/phường nơi bạn đứng.
   */
  const searchNearMe = useCallback(() => {
    if (locating) return;
    if (!('geolocation' in navigator)) {
      setLocateMsg('Trình duyệt không hỗ trợ định vị.');
      return;
    }
    setLocating(true);
    setLocateMsg(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const { latitude: lat, longitude: lng } = pos.coords;
        const [[minLng, minLat], [maxLng, maxLat]] = CAN_THO_MAP_MAX_BOUNDS;
        if (lng < minLng || lng > maxLng || lat < minLat || lat > maxLat) {
          setLocateMsg('Vị trí của bạn nằm ngoài khu vực Cần Thơ nên chưa thể tìm quanh bạn.');
          return;
        }
        void showUserDot(lng, lat);
        setMobileRailOpen(false);
        if (areaExploreRef.current) {
          pickAreaWard(lng, lat);
          mapRef.current?.flyTo({ center: [lng, lat], zoom: 14, essential: true });
        } else {
          placeSearchPin(lng, lat);
        }
      },
      (err) => {
        setLocating(false);
        setLocateMsg(
          err.code === err.PERMISSION_DENIED
            ? 'Chưa được cấp quyền vị trí. Hãy cho phép vị trí cho trang này trong trình duyệt rồi thử lại.'
            : 'Không xác định được vị trí của bạn. Thử lại sau.',
        );
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60 * 1000 },
    );
  }, [locating, pickAreaWard, placeSearchPin, showUserDot]);

  /**
   * Cho ô "Tìm dịch vụ": lấy vị trí người dùng → mã xã/phường nơi họ đang đứng (để lọc dịch vụ theo khu vực đó).
   */
  const locateUserWard = useCallback(
    () =>
      new Promise<{ code: string } | { error: string }>((resolve) => {
        if (!('geolocation' in navigator)) {
          resolve({ error: 'Trình duyệt không hỗ trợ định vị.' });
          return;
        }
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const { latitude: lat, longitude: lng } = pos.coords;
            const hit = findWardAt(lng, lat);
            const code = String(hit?.properties?.ma_xa || '').trim();
            if (!code) {
              resolve({ error: 'Vị trí của bạn nằm ngoài các xã/phường của Cần Thơ.' });
              return;
            }
            void showUserDot(lng, lat);
            resolve({ code });
          },
          (err) =>
            resolve({
              error:
                err.code === err.PERMISSION_DENIED
                  ? 'Chưa được cấp quyền vị trí. Hãy cho phép vị trí cho trang này rồi thử lại.'
                  : 'Không xác định được vị trí của bạn. Thử lại sau.',
            }),
          { enableHighAccuracy: true, timeout: 12000, maximumAge: 60 * 1000 },
        );
      }),
    [findWardAt, showUserDot],
  );

  /**
   * Vừa vào /maps: xin vị trí người dùng (chỉ giữ trong trình duyệt, không gửi về máy chủ).
   * Cho phép (và đang ở Cần Thơ) → bay tới vị trí + chấm xanh "bạn ở đây"; từ chối / lỗi / ngoài Cần Thơ → về vị trí mặc định.
   * Bỏ qua khi vào bằng đường dẫn đã chỉ định chỗ xem (một tin, phường, bản đồ người đăng, khẩn cấp…).
   */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const deepLinked =
      Boolean(posterScope || emergency || initialId) ||
      Boolean(initialWardRaw) ||
      Boolean(searchParams.get('searchAlert') || searchParams.get('timTro') || searchParams.get('lop') || searchParams.get('phuong'));
    if (deepLinked) return;

    let cancelled = false;
    const goDefault = () =>
      map.easeTo({
        center: [CAN_THO_MAP_CENTER.lng, CAN_THO_MAP_CENTER.lat],
        zoom: CAN_THO_MAP_CENTER.zoom,
        duration: 900,
      });
    // Chờ lần fitBounds tin đăng ban đầu xong để không bị nó ghi đè
    const settle = (fn: () => void) =>
      window.setTimeout(() => {
        if (cancelled) return;
        if (map.isMoving()) map.once('moveend', () => !cancelled && fn());
        else fn();
      }, 500);

    if (!('geolocation' in navigator)) {
      settle(goDefault);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude: lat, longitude: lng } = pos.coords;
        const [[minLng, minLat], [maxLng, maxLat]] = CAN_THO_MAP_MAX_BOUNDS;
        const inside = lng >= minLng && lng <= maxLng && lat >= minLat && lat <= maxLat;
        if (!inside) {
          settle(goDefault);
          return;
        }
        settle(() => {
          map.flyTo({ center: [lng, lat], zoom: 15, essential: true });
          if (!cancelled) void showUserDot(lng, lat);
        });
      },
      () => settle(goDefault),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 5 * 60 * 1000 },
    );
    return () => {
      cancelled = true;
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
    };
    // chỉ xét 1 lần khi bản đồ sẵn sàng
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapReady]);

  /**
   * Panel / thao tác đang mở được ghi lên URL (?panel=…) để tải lại trang vẫn giữ nguyên, chia sẻ được:
   *   bo-loc · tim-tro · tim-dich-vu · yeu-thich · thong-bao · tai-khoan · tien-ich · dich-vu-khu-vuc (+ &phuong=<xã/phường>)
   * Chi tiết một tin vẫn dùng ?id=, bộ lọc dùng đường dẫn SEO / ?ward=… như trước.
   */
  const panelKey = areaExplore
    ? 'dich-vu-khu-vuc'
    : panelCollapsed
      ? ''
      : showFavoritesPanel
        ? 'yeu-thich'
        : showSearchAlertPanel
          ? findTab === 'service'
            ? 'tim-dich-vu'
            : 'tim-tro'
          : showNotificationPanel
            ? 'thong-bao'
            : showAccountPanel
              ? 'tai-khoan'
              : showUtilityKindsPanel
                ? 'tien-ich'
                : showSearchForm
                  ? 'bo-loc'
                  : '';

  // Khôi phục panel từ URL khi vào / tải lại trang
  useEffect(() => {
    const key = searchParams.get('panel') || '';
    const skip = emergency || initialId || searchParams.get('searchAlert') || searchParams.get('timTro');
    if (key && !skip) {
      switch (key) {
        case 'bo-loc':
          openFilters();
          break;
        case 'tim-tro':
          setFindTab('room');
          openSearchAlertPanel();
          break;
        case 'tim-dich-vu':
          setFindTab('service');
          openSearchAlertPanel();
          break;
        case 'yeu-thich':
          openFavoritesPanel();
          break;
        case 'thong-bao':
          openNotificationPanel();
          break;
        case 'tai-khoan':
          openAccountPanel();
          break;
        case 'tien-ich':
          openUtilityKindsPanel();
          break;
        case 'dich-vu-khu-vuc':
          restoreWardSlugRef.current = searchParams.get('phuong');
          startAreaExplore();
          break;
        default:
          break;
      }
    }
    setPanelHydrated(true);
    // chỉ lần đầu
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Ghi panel hiện tại lên URL (replaceState — không làm đầy lịch sử)
  useEffect(() => {
    if (!panelHydrated || emergency) return;
    const url = new URL(window.location.href);
    const wardSlug = areaExplore ? (areaWard?.slug ?? '') : '';
    if ((url.searchParams.get('panel') ?? '') === panelKey && (url.searchParams.get('phuong') ?? '') === wardSlug) return;
    if (panelKey) url.searchParams.set('panel', panelKey);
    else url.searchParams.delete('panel');
    if (wardSlug) url.searchParams.set('phuong', wardSlug);
    else url.searchParams.delete('phuong');
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
  }, [panelHydrated, panelKey, areaExplore, areaWard, emergency]);

  // Tải lại ở chế độ "dịch vụ khu vực" có &phuong= → chọn lại xã/phường đó
  useEffect(() => {
    const slug = restoreWardSlugRef.current;
    if (!areaExplore || !slug) return;
    restoreWardSlugRef.current = null;
    const unit = CAN_THO_WARDS_NEW.find((w) => w.slug === slug);
    if (unit) {
      restoreFitWardRef.current = true;
      setAreaWard({ code: unit.id, name: unit.fullName, slug: unit.slug });
    }
  }, [areaExplore]);

  // Tô sáng + bay tới xã/phường đã chọn khi khôi phục (ranh giới có thể tải sau khi vào trang)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !wardsLayerReady || !areaExplore || !areaWard) return;
    if (map.getLayer(WARD_HIGHLIGHT_ID)) map.setFilter(WARD_HIGHLIGHT_ID, ['==', ['get', 'ma_xa'], areaWard.code]);
    if (!restoreFitWardRef.current) return;
    const feature = (wardsGeoRef.current?.features || []).find((f) => String(f.properties?.ma_xa || '') === areaWard.code);
    const coords = (feature?.geometry as { coordinates?: unknown } | undefined)?.coordinates;
    if (!coords) return;
    let minLng = Infinity;
    let minLat = Infinity;
    let maxLng = -Infinity;
    let maxLat = -Infinity;
    const walk = (c: unknown) => {
      if (!Array.isArray(c)) return;
      if (typeof c[0] === 'number' && typeof c[1] === 'number') {
        minLng = Math.min(minLng, c[0]);
        maxLng = Math.max(maxLng, c[0]);
        minLat = Math.min(minLat, c[1]);
        maxLat = Math.max(maxLat, c[1]);
        return;
      }
      for (const child of c) walk(child);
    };
    walk(coords);
    restoreFitWardRef.current = false;
    if (Number.isFinite(minLng)) {
      map.fitBounds(
        [
          [minLng, minLat],
          [maxLng, maxLat],
        ],
        { padding: { top: 60, bottom: 60, left: isMobile ? 40 : 460, right: 60 }, maxZoom: 14.5, duration: 800 },
      );
    }
  }, [areaExplore, areaWard, wardsLayerReady, isMobile]);

  // Chế độ ghim: click map để đặt / dịch gim
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const onMapClick = (event: { lngLat: { lng: number; lat: number } }) => {
      if (polygonDrawModeRef.current || measureDrawModeRef.current) return;
      if (!pinDropModeRef.current) {
        if (areaExploreRef.current) pickAreaWard(event.lngLat.lng, event.lngLat.lat);
        return;
      }
      placeSearchPin(event.lngLat.lng, event.lngLat.lat);
    };

    map.on('click', onMapClick);
    return () => {
      map.off('click', onMapClick);
    };
  }, [mapReady, placeSearchPin, pickAreaWard]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    map.getCanvas().style.cursor =
      pinDropMode || polygonDrawMode || measureDrawMode ? 'crosshair' : '';
    markersRef.current.forEach((marker) => {
      marker.getElement().style.pointerEvents =
        pinDropMode || polygonDrawMode || measureDrawMode ? 'none' : 'auto';
    });
    return () => {
      if (mapRef.current) mapRef.current.getCanvas().style.cursor = '';
    };
  }, [mapReady, pinDropMode, polygonDrawMode, measureDrawMode, filteredListings, markerVisualMode]);

  // Gim + vòng bán kính
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    let cancelled = false;

    void (async () => {
      const mapboxgl = (await import('mapbox-gl')).default;
      if (cancelled || !mapRef.current) return;

      ensureSearchPinRadiusLayers(map);
      const source = map.getSource(SEARCH_PIN_SOURCE_ID) as GeoJSONSource | undefined;
      if (!source) return;

      if (!searchPin) {
        source.setData({ type: 'FeatureCollection', features: [] });
        if (searchPinMarkerRef.current) {
          searchPinMarkerRef.current.remove();
          searchPinMarkerRef.current = null;
        }
        return;
      }

      source.setData({
        type: 'FeatureCollection',
        features: [searchRadiusPolygon(searchPin.lng, searchPin.lat, searchRadiusKm)],
      });

      if (!searchPinMarkerRef.current) {
        const el = createSearchPinElement();
        const marker = new mapboxgl.Marker({
          element: el,
          anchor: 'bottom',
          draggable: true,
        })
          .setLngLat([searchPin.lng, searchPin.lat])
          .addTo(map);
        marker.on('dragend', () => {
          const lngLat = marker.getLngLat();
          placeSearchPin(lngLat.lng, lngLat.lat);
        });
        searchPinMarkerRef.current = marker;
      } else {
        searchPinMarkerRef.current.setLngLat([searchPin.lng, searchPin.lat]);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [mapReady, placeSearchPin, searchPin, searchRadiusKm]);

  // Vẽ polygon / đo khoảng cách (Mapbox Draw)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    let cancelled = false;

    const applyMeasureFromCoords = (coords: number[][]) => {
      if (coords.length < 2) {
        setMeasureResult(null);
        clearMeasureSegmentLabels(map);
        return;
      }
      const segments = buildMeasureSegments(coords);
      const km = segments.reduce((sum, item) => sum + item.km, 0);
      setMeasureResult({ km });
      setMeasureSegmentLabels(map, coords);
    };

    const syncDrawFeatures = (draw: MapboxDraw) => {
      const all = draw.getAll();
      const line = all.features.find((f) => f.geometry?.type === 'LineString');
      const poly = all.features.find(
        (f) => f.geometry?.type === 'Polygon' || f.geometry?.type === 'MultiPolygon',
      );

      if (line?.geometry?.type === 'LineString' && line.geometry.coordinates.length >= 2) {
        applyMeasureFromCoords(line.geometry.coordinates as number[][]);
      } else if (!measureDrawModeRef.current) {
        setMeasureResult(null);
        clearMeasureSegmentLabels(map);
      }

      if (
        poly?.geometry &&
        (poly.geometry.type === 'Polygon' || poly.geometry.type === 'MultiPolygon')
      ) {
        setSearchPolygon(poly.geometry);
        polygonDrawModeRef.current = false;
        setPolygonDrawMode(false);
        setPanelCollapsed(false);
        setShowListPanel(true);
        setShowDetailPanel(false);
        void ensureUtilities().then((n) => {
          if (n > 0) setLayerUtilities(true);
        });
        try {
          draw.changeMode('simple_select');
        } catch {
          // ignore
        }
      } else if (!polygonDrawModeRef.current) {
        setSearchPolygon(null);
      }
    };

    void (async () => {
      const MapboxDrawCtor = (await import('@mapbox/mapbox-gl-draw')).default;
      if (cancelled || !mapRef.current) return;
      if (drawControlRef.current) return;

      const draw = new MapboxDrawCtor({
        displayControlsDefault: false,
        defaultMode: 'simple_select',
        suppressAPIEvents: false,
      });
      map.addControl(draw as unknown as IControl, 'top-right');
      drawControlRef.current = draw;
      ensureMeasureSegmentLabelLayers(map);

      const onCreate = () => {
        syncDrawFeatures(draw);
        const modeWasMeasure = measureDrawModeRef.current;
        const modeWasPolygon = polygonDrawModeRef.current;
        if (modeWasMeasure) {
          measureDrawModeRef.current = false;
          setMeasureDrawMode(false);
          try {
            draw.changeMode('simple_select');
          } catch {
            // ignore
          }
        }
        if (modeWasPolygon) {
          // polygon finalize handled in syncDrawFeatures
        }
      };
      const onUpdate = () => syncDrawFeatures(draw);
      const onDelete = () => {
        setSearchPolygon(null);
        setMeasureResult(null);
        clearMeasureSegmentLabels(map);
      };
      const onRender = () => {
        if (!measureDrawModeRef.current) return;
        const all = draw.getAll();
        const line = all.features.find((f) => f.geometry?.type === 'LineString');
        if (line?.geometry?.type === 'LineString' && line.geometry.coordinates.length >= 2) {
          applyMeasureFromCoords(line.geometry.coordinates as number[][]);
        }
      };

      map.on('draw.create', onCreate);
      map.on('draw.update', onUpdate);
      map.on('draw.delete', onDelete);
      map.on('draw.render', onRender);

      (draw as unknown as { __landifiHandlers?: unknown }).__landifiHandlers = {
        onCreate,
        onUpdate,
        onDelete,
        onRender,
      };
    })();

    return () => {
      cancelled = true;
      const draw = drawControlRef.current;
      if (!draw || !mapRef.current) return;
      const handlers = (draw as unknown as {
        __landifiHandlers?: {
          onCreate: () => void;
          onUpdate: () => void;
          onDelete: () => void;
          onRender: () => void;
        };
      }).__landifiHandlers;
      if (handlers) {
        map.off('draw.create', handlers.onCreate);
        map.off('draw.update', handlers.onUpdate);
        map.off('draw.delete', handlers.onDelete);
        map.off('draw.render', handlers.onRender);
      }
      try {
        map.removeControl(draw as unknown as IControl);
      } catch {
        // ignore
      }
      drawControlRef.current = null;
    };
  }, [mapReady, ensureUtilities]);

  useEffect(() => {
    return () => {
      if (searchPinMarkerRef.current) {
        searchPinMarkerRef.current.remove();
        searchPinMarkerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!mapReady) return;
    if (!initialId) return;
    const found = allListings.find((item) => item.id === initialId);
    if (found) {
      setSelectedId(found.id);
      flyToListing(found);
      setShowSearchForm(false);
      setShowListPanel(true);
      setShowDetailPanel(true);
    }
  }, [allListings, flyToListing, initialId, mapReady]);

  if (!token) {
    return (
      <div className="flex min-h-[100svh] items-center justify-center bg-[#f4f8f6] px-4">
        <div className="max-w-md rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
          Thiếu <code className="font-semibold">NEXT_PUBLIC_MAPBOX_TOKEN</code> trong file{' '}
          <code className="font-semibold">.env</code>.
        </div>
      </div>
    );
  }

  const enabledUtilityCount = enabledUtilityKinds.length;
  const layerCount =
    (layerListings ? 1 : 0) +
    (layerPrices ? 1 : 0) +
    (layerWards ? 1 : 0) +
    (layerUtilities && enabledUtilityCount > 0 ? 1 : 0);

  return (
    <div className="relative h-[100svh] w-full overflow-hidden bg-slate-900 text-slate-900">
      <div ref={mapContainerRef} className="absolute inset-0 h-full w-full" />
      {locateMsg ? (
        <div
          role="status"
          className="pointer-events-none absolute top-3 left-1/2 z-40 w-[min(26rem,calc(100%-1.5rem))] -translate-x-1/2 rounded-xl bg-slate-900/90 px-3.5 py-2.5 text-center text-[13px] font-medium text-white shadow-lg backdrop-blur"
        >
          {locateMsg}
        </div>
      ) : null}
      {!mapReady ? (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-slate-900/40 text-sm font-medium text-white">
          Đang tải bản đồ…
        </div>
      ) : null}

      {sosCenter !== undefined ? (
        <SosPanel fallbackCenter={sosCenter} onClose={() => setSosCenter(undefined)} />
      ) : null}

      {/* Bản đồ dịch vụ công: bấm nền → thông tin xã/phường + điểm hỗ trợ */}
      {emergencyLayer.wardInfo ? (
        <WardInfoCard
          info={emergencyLayer.wardInfo}
          theme={emergencyLayer.theme}
          typeById={emergencyLayer.typeById}
          isMobile={isMobile}
          onClose={() => emergencyLayer.selectWard(null)}
          onSelectPoint={emergencyLayer.select}
        />
      ) : null}

      <div
        className={`pointer-events-none absolute top-3 right-3 z-30 flex flex-col items-end gap-1.5 ${
          !isMobile
            ? panelCollapsed
              ? ''
              : 'max-md:hidden'
            : (mobileToolsOpen ||
                  pinDropMode ||
                  Boolean(searchPin) ||
                  polygonDrawMode ||
                  Boolean(searchPolygon) ||
                  measureDrawMode ||
                  Boolean(measureResult)) &&
                (panelCollapsed || sheetSnap !== 'full')
              ? ''
              : 'hidden'
        }`}
      >
        {/* Thanh công cụ gọn: ghim · vùng · đo · lớp dữ liệu (bảng lớp bật ra bên trái) */}
        <div
          data-tour="map-tools"
          className="pointer-events-auto relative flex flex-col items-center gap-0.5 rounded-full border border-slate-200/90 bg-white p-1 shadow-[0_4px_14px_rgba(15,23,42,0.12)]"
        >
          <button
            type="button"
            onClick={searchNearMe}
            disabled={locating}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition disabled:cursor-wait ${
              locating ? 'bg-sky-100 text-sky-700' : 'text-sky-700 hover:bg-sky-50'
            }`}
            title="Tìm quanh vị trí của tôi"
            aria-label="Tìm quanh vị trí của tôi"
          >
            <svg viewBox="0 0 24 24" className={`h-4 w-4 ${locating ? 'animate-pulse' : ''}`} fill="none" aria-hidden>
              <circle cx="12" cy="12" r="3.2" stroke="currentColor" strokeWidth="1.7" />
              <circle cx="12" cy="12" r="7.2" stroke="currentColor" strokeWidth="1.5" />
              <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
            </svg>
          </button>
          <button
            type="button"
            onClick={startPinTool}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition ${
              pinDropMode || searchPin
                ? 'bg-landifi-yellow text-landifi-ink'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
            title="Ghim vị trí — tìm theo bán kính"
            aria-pressed={pinDropMode || Boolean(searchPin)}
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden>
              <path
                d="M12 21s5.5-4.8 5.5-9.2a5.5 5.5 0 1 0-11 0C6.5 16.2 12 21 12 21Z"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              <circle cx="12" cy="11.8" r="1.7" stroke="currentColor" strokeWidth="1.6" />
            </svg>
          </button>
          <button
            type="button"
            onClick={startPolygonTool}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition ${
              polygonDrawMode || searchPolygon
                ? 'bg-[#115E59] text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
            title="Vẽ polygon — tìm trong vùng"
            aria-pressed={polygonDrawMode || Boolean(searchPolygon)}
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden>
              <path
                d="M8 4.5h8l3.5 6L16 18.5H8L4.5 10.5Z"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
            </svg>
          </button>
          <button
            type="button"
            onClick={startMeasureTool}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition ${
              measureDrawMode || measureResult
                ? 'bg-landifi-yellow text-landifi-ink'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
            title="Đo khoảng cách"
            aria-pressed={measureDrawMode || Boolean(measureResult)}
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden>
              <path
                d="M4.5 19.5 19.5 4.5"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
              <path
                d="M7.2 16.8h.01M9.4 14.6h.01M11.6 12.4h.01M13.8 10.2h.01M16 8h.01"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <circle cx="4.5" cy="19.5" r="1.4" stroke="currentColor" strokeWidth="1.5" />
              <circle cx="19.5" cy="4.5" r="1.4" stroke="currentColor" strokeWidth="1.5" />
            </svg>
          </button>

          <span className="my-0.5 h-px w-5 bg-slate-200" aria-hidden />

          <button
            type="button"
            onClick={() => {
              setShowLayersPanel((v) => !v);
              setShowSearchForm(false);
            }}
            className={`relative inline-flex h-8 w-8 items-center justify-center rounded-full transition ${
              showLayersPanel ? 'bg-[#115E59] text-white' : 'text-slate-700 hover:bg-slate-100'
            }`}
            title="Lớp dữ liệu"
            aria-label="Lớp dữ liệu"
            aria-expanded={showLayersPanel}
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden>
              <path d="M12 4 3.5 8.5 12 13l8.5-4.5L12 4Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
              <path
                d="M3.5 12.5 12 17l8.5-4.5M3.5 16.5 12 21l8.5-4.5"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            {layerCount > 0 ? (
              <span className="absolute -top-1 -right-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">
                {layerCount}
              </span>
            ) : null}
          </button>

              {showLayersPanel ? (
                <div className="absolute top-0 right-full mr-2 flex max-h-[min(70svh,30rem)] w-56 flex-col overflow-hidden rounded-2xl border border-white/70 bg-white shadow-[0_12px_32px_rgba(15,23,42,0.22)]">
                  <div className="flex shrink-0 items-start justify-between gap-2 border-b border-slate-100 px-3 py-2.5">
                    <div>
                      <p className="text-sm font-bold text-slate-900">Lớp dữ liệu</p>
                      <p className="text-[10px] text-slate-500">Bật / tắt lớp trên bản đồ</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowLayersPanel(false)}
                      className="-mr-1 inline-flex h-7 w-7 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      aria-label="Đóng lớp dữ liệu"
                    >
                      <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                        <path d="M5 5l10 10M15 5 5 15" strokeLinecap="round" />
                      </svg>
                    </button>
                  </div>
                  <div className="min-h-0 flex-1 space-y-0.5 overflow-y-auto p-1.5">
                    <label
                      className={`flex cursor-pointer items-start gap-2.5 rounded-xl border px-2.5 py-2 ${
                        areaExplore ? 'border-[#115E59]/30 bg-[#F0FDFA]' : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={areaExplore}
                        onChange={(e) => (e.target.checked ? startAreaExplore() : stopAreaExplore())}
                        className="mt-0.5 h-4 w-4 shrink-0 accent-[#115E59]"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-slate-800">Dịch vụ theo khu vực</span>
                        <span className="block text-[10px] leading-snug text-slate-500">
                          Tắt tin đăng, click bản đồ để xem dịch vụ của xã/phường
                        </span>
                      </span>
                    </label>
                    {(
                      [
                        { key: 'listings', label: 'Tin đăng', on: layerListings, toggle: () => setLayerListings((v) => !v) },
                        { key: 'prices', label: 'Nhãn giá', on: layerPrices, toggle: () => setLayerPrices((v) => !v) },
                        { key: 'wards', label: 'Ranh xã/phường', on: layerWards, toggle: () => setLayerWards((v) => !v) },
                        {
                          key: 'utilities',
                          label:
                            mapUtilities.length > 0
                              ? `Tiện ích (${mapUtilities.length})`
                              : 'Tiện ích',
                          on: layerUtilities,
                          toggle: () => setLayerUtilities((v) => !v),
                          hint: utilitiesLoading
                            ? 'Đang tải dữ liệu tiện ích…'
                            : utilitiesHiddenByZoom
                              ? `Tạm ẩn (zoom < ${UTILITIES_MIN_ZOOM})`
                              : null,
                        },
                      ] as const
                    ).map((layer) => (
                      <button
                        key={layer.key}
                        type="button"
                        onClick={layer.toggle}
                        className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left ${
                          layer.on ? 'bg-[#F0FDFA]' : 'hover:bg-slate-50'
                        }`}
                      >
                        <span
                          className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full ${
                            layer.on ? 'bg-[#115E59]' : 'bg-slate-200'
                          }`}
                          aria-hidden
                        >
                          <span
                            className={`absolute h-3.5 w-3.5 rounded-full bg-white shadow transition ${
                              layer.on ? 'left-[18px]' : 'left-[3px]'
                            }`}
                          />
                        </span>
                        <span className="min-w-0 flex-1 text-left">
                          <span className="block text-sm font-semibold text-slate-800">{layer.label}</span>
                          {'hint' in layer && layer.hint ? (
                            <span className="block text-[10px] font-medium text-amber-700">{layer.hint}</span>
                          ) : null}
                        </span>
                      </button>
                    ))}

                    {utilityKinds.length > 0 ? (
                      <div className="mt-1.5 border-t border-slate-100 pt-1.5">
                        <div className="mb-1 flex items-center justify-between gap-2 px-2.5">
                          <button
                            type="button"
                            onClick={openUtilityKindsPanel}
                            className="text-[10px] font-bold tracking-wide text-slate-500 uppercase hover:text-[#115E59]"
                          >
                            Loại tiện ích →
                          </button>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setAllUtilityKinds(true)}
                              className="text-[10px] font-semibold text-[#115E59] hover:underline"
                            >
                              Tất cả
                            </button>
                            <span className="text-slate-300">·</span>
                            <button
                              type="button"
                              onClick={() => setAllUtilityKinds(false)}
                              className="text-[10px] font-semibold text-slate-500 hover:underline"
                            >
                              Tắt
                            </button>
                          </div>
                        </div>
                        <div>
                          {utilityKinds.map(({ kind, count }) => {
                            const on = layerUtilities && enabledUtilityKinds.includes(kind);
                            const color = utilityKindColor(kind, utilityKindNames);
                            return (
                              <button
                                key={kind}
                                type="button"
                                onClick={() => toggleUtilityKind(kind)}
                                className={`flex w-full items-center gap-2.5 px-2.5 py-1.5 text-left ${
                                  on ? 'bg-slate-50' : 'hover:bg-slate-50'
                                }`}
                              >
                                <span
                                  className="h-2 w-2 shrink-0 rounded-full"
                                  style={{ backgroundColor: color, opacity: on ? 1 : 0.35 }}
                                  aria-hidden
                                />
                                <span className="min-w-0 flex-1 truncate text-[12px] font-medium text-slate-700">
                                  {utilityKindLabel(kind)}
                                </span>
                                <span className="shrink-0 text-[10px] font-medium tabular-nums text-slate-400">
                                  {count}
                                </span>
                                <span
                                  className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full ${
                                    on ? 'bg-[#115E59]' : 'bg-slate-200'
                                  }`}
                                  aria-hidden
                                >
                                  <span
                                    className={`absolute h-3 w-3 rounded-full bg-white shadow transition ${
                                      on ? 'left-[13px]' : 'left-[2px]'
                                    }`}
                                  />
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <p className="px-2.5 py-2 text-[11px] text-slate-400">Chưa có dữ liệu tiện ích.</p>
                    )}
                  </div>
                </div>
              ) : null}
        </div>

        {pinDropMode ? (
          <p className="pointer-events-none max-w-[10.5rem] rounded-lg bg-black/65 px-2 py-1 text-right text-[10px] font-medium text-white">
            Chạm map để ghim
          </p>
        ) : null}

        {searchPin && !pinDropMode ? (
          <div className="pointer-events-auto w-[11.5rem] rounded-xl border border-slate-200/90 bg-white px-2 py-1.5 shadow-[0_4px_14px_rgba(15,23,42,0.1)]">
            <div className="mb-1 flex items-center justify-between gap-1">
              <span className="text-[10px] font-semibold text-slate-500">Bán kính</span>
              <button
                type="button"
                onClick={clearSearchPin}
                className="text-[10px] font-semibold text-slate-400 hover:text-rose-600"
              >
                Xóa
              </button>
            </div>
            <div className="flex flex-wrap gap-0.5">
              {SEARCH_RADIUS_KM_OPTIONS.map((km) => {
                const active = searchRadiusKm === km;
                return (
                  <button
                    key={km}
                    type="button"
                    onClick={() => setSearchRadiusKm(km)}
                    className={`h-6 min-w-7 rounded-md px-1.5 text-[10px] font-bold tabular-nums ${
                      active ? 'bg-[#115E59] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {km}
                  </button>
                );
              })}
            </div>
            {spatialAnalysis ? (
              <p className="mt-1 text-[10px] tabular-nums text-slate-500">
                {spatialAnalysis.listingCount} tin · {spatialAnalysis.utilityTotal} TI
              </p>
            ) : null}
          </div>
        ) : null}

        {polygonDrawMode && !searchPolygon ? (
          <p className="pointer-events-none max-w-[11rem] rounded-lg bg-black/65 px-2 py-1 text-right text-[10px] font-medium text-white">
            Click đỉnh · double-click đóng
          </p>
        ) : null}

        {measureDrawMode ? (
          <p className="pointer-events-none max-w-[11rem] rounded-lg bg-black/65 px-2 py-1 text-right text-[10px] font-medium text-white">
            Click các điểm · double-click kết thúc
          </p>
        ) : null}

        {measureResult && !measureDrawMode ? (
          <div className="pointer-events-auto w-[11.5rem] rounded-xl border border-slate-200/90 bg-white px-2 py-1.5 shadow-[0_4px_14px_rgba(15,23,42,0.1)]">
            <div className="mb-0.5 flex items-center justify-between gap-1">
              <span className="text-[10px] font-semibold text-slate-500">Khoảng cách</span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={startMeasureTool}
                  className="text-[10px] font-semibold text-[#115E59] hover:underline"
                >
                  Đo lại
                </button>
                <button
                  type="button"
                  onClick={clearMeasure}
                  className="text-[10px] font-semibold text-slate-400 hover:text-rose-600"
                >
                  Xóa
                </button>
              </div>
            </div>
            <p className="text-sm font-bold tabular-nums text-slate-900">
              Tổng {formatMeasureDistance(measureResult.km)}
            </p>
          </div>
        ) : null}

        {measureDrawMode && measureResult ? (
          <div className="pointer-events-none max-w-[11.5rem] rounded-lg bg-black/65 px-2 py-1 text-right">
            <p className="text-[11px] font-bold tabular-nums text-white">
              Tổng {formatMeasureDistance(measureResult.km)}
            </p>
          </div>
        ) : null}

        {searchPolygon && spatialAnalysis ? (
          <div className="pointer-events-auto w-[11.5rem] rounded-xl border border-slate-200/90 bg-white px-2 py-1.5 shadow-[0_4px_14px_rgba(15,23,42,0.1)]">
            <div className="mb-1 flex items-center justify-between gap-1">
              <span className="text-[10px] font-semibold text-slate-800">Vùng chọn</span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={startPolygonTool}
                  className="text-[10px] font-semibold text-[#115E59] hover:underline"
                >
                  Vẽ lại
                </button>
                <button
                  type="button"
                  onClick={clearSearchPolygon}
                  className="text-[10px] font-semibold text-slate-400 hover:text-rose-600"
                >
                  Xóa
                </button>
              </div>
            </div>
            <p className="text-[10px] tabular-nums text-slate-500">
              {spatialAnalysis.areaHa != null ? `${spatialAnalysis.areaHa} ha · ` : ''}
              {spatialAnalysis.listingCount} tin · {spatialAnalysis.utilityTotal} TI
            </p>
            {spatialAnalysis.avgPrice > 0 ? (
              <p className="mt-0.5 text-[10px] text-slate-600">
                TB {formatVnd(spatialAnalysis.avgPrice)}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>

      <style>{`
        .mapboxgl-ctrl-top-right .mapbox-gl-draw_ctrl-group {
          display: none !important;
        }
      `}</style>

      {tourSteps && tourSteps.length > 0 ? <MapOnboardingTour steps={tourSteps} onClose={closeTour} /> : null}

      {/* Google Maps–style: rail + collapsible panel + edge tab */}
      {isMobile ? (
        <>
          {/* Điện thoại: nút mở menu trái (ẩn khi bảng kéo lên toàn màn hình) */}
          {!mobileRailOpen && (panelCollapsed || sheetSnap !== 'full') ? (
            <button
              type="button"
              onClick={() => setMobileRailOpen(true)}
              data-tour="mobile-menu"
              className="pointer-events-auto absolute top-3 left-3 z-30 inline-flex h-12 items-center gap-2 rounded-full border border-white/80 bg-white/95 py-1 pr-3.5 pl-1.5 text-slate-700 shadow-[0_6px_20px_rgba(15,23,42,0.22)] backdrop-blur"
              aria-label="Mở menu"
              aria-expanded={false}
            >
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#CCFBF1]">
                <Image
                  src={BRAND_LOGO.icon}
                  alt=""
                  width={BRAND_LOGO_SIZE.icon.width}
                  height={BRAND_LOGO_SIZE.icon.height}
                  className="h-6 w-6 object-contain"
                  priority
                />
              </span>
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden>
                <path d="M4 7h16M4 12h12M4 17h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              {account ? <MapAccountAvatar account={account} className="-mr-2 h-8 w-8 text-[10px]" /> : null}
            </button>
          ) : null}
        </>
      ) : null}

      {/* Khi menu trái mở trên điện thoại: nâng cả khối lên trên cùng để lớp phủ che bản đồ + bảng, không che menu */}
      <div
        className={`pointer-events-none absolute inset-y-0 left-0 flex ${
          isMobile && mobileRailOpen ? 'z-50' : 'z-20'
        }`}
      >
        {isMobile ? (
          /* Lớp phủ — chạm ra ngoài để thu menu */
          <div
            className={`fixed inset-0 z-40 bg-slate-900/35 transition-opacity duration-200 ${
              mobileRailOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
            }`}
            onClick={() => setMobileRailOpen(false)}
            aria-hidden
          />
        ) : null}
        {isMobile ? (
          <MapMobileDrawer
            open={mobileRailOpen}
            onClose={() => setMobileRailOpen(false)}
            active={
              panelCollapsed
                ? null
                : showFavoritesPanel
                  ? 'favorites'
                  : showSearchAlertPanel
                  ? 'search-alerts'
                  : showNotificationPanel
                  ? 'notifications'
                  : showAccountPanel
                  ? 'account'
                  : showUtilityKindsPanel
                  ? 'utilities'
                  : showSearchForm
                    ? 'filters'
                    : showDetailPanel
                      ? null
                      : 'list'
            }
            listingCount={sortedListings.length}
            favoriteCount={favoriteIds.length}
            onOpenList={() => {
              stopAreaExplore();
              setPanelCollapsed(false);
              setShowFavoritesPanel(false);
              setShowDetailPanel(false);
              setShowSearchForm(false);
              setShowUtilityKindsPanel(false);
              setShowAccountPanel(false);
              setShowNotificationPanel(false);
              setShowSearchAlertPanel(false);
            }}
            onOpenFilters={() => {
              setPanelCollapsed(false);
              openFilters();
              setShowUtilityKindsPanel(false);
              setShowAccountPanel(false);
              setShowNotificationPanel(false);
              setShowSearchAlertPanel(false);
              setPinDropModeSync(false);
            }}
            toolsOn={mobileToolsOpen}
            onToggleTools={() => {
              setMobileToolsOpen((v) => !v);
              setShowLayersPanel(false);
            }}
            isLoggedIn={isLoggedIn}
            posterScope={posterScope ? { name: posterScope.name, listHref: posterScope.listHref } : null}
            account={account}
            onOpenAccount={openAccountPanel}
            onOpenNotifications={openNotificationPanel}
            onOpenSearchAlerts={openSearchAlertPanel}
            onOpenFavorites={openFavoritesPanel}
            onOpenGuide={startTour}
            onOpenSos={openSos}
          />
        ) : null}
        {/* Icon rail — máy tính (điện thoại dùng MapMobileDrawer) */}
        <div
          className={
            isMobile
              ? 'hidden'
              : 'pointer-events-auto flex h-full w-14 shrink-0 flex-col items-center border-r border-slate-200 bg-white py-2.5 shadow-[2px_0_12px_rgba(15,23,42,0.06)]'
          }
        >
          <Link
            href={posterScope?.listHref || '/'}
            className="mb-2 flex h-10 w-10 items-center justify-center"
            aria-label={posterScope ? 'Danh sách tin người đăng' : BRAND_NAME}
            title={posterScope ? 'Danh sách tin người đăng' : 'Trang chủ'}
          >
            <Image
              src={BRAND_LOGO.icon}
              alt={BRAND_NAME}
              width={BRAND_LOGO_SIZE.icon.width}
              height={BRAND_LOGO_SIZE.icon.height}
              className="h-8 w-8 object-contain"
              priority
            />
          </Link>

          <div className="flex w-full flex-1 flex-col items-center gap-2">
            <button
              type="button"
              onClick={() => {
                stopAreaExplore();
                setPanelCollapsed(false);
                setShowDetailPanel(false);
                setShowSearchForm(false);
                setShowUtilityKindsPanel(false);
                setShowAccountPanel(false);
                setShowNotificationPanel(false);
                setShowSearchAlertPanel(false);
              }}
              className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                !panelCollapsed &&
                !showDetailPanel &&
                !showSearchForm &&
                !showUtilityKindsPanel &&
                !showAccountPanel &&
                !showNotificationPanel &&
                !showSearchAlertPanel
                  ? 'bg-[#CCFBF1] text-[#115E59]'
                  : 'text-slate-500 hover:bg-slate-100'
              }`}
              title="Danh sách tin"
              aria-label="Danh sách tin"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden>
                <path d="M8 7h11M8 12h11M8 17h11" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                <path d="M5 7h.01M5 12h.01M5 17h.01" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => {
                setPanelCollapsed(false);
                openFilters();
                setShowUtilityKindsPanel(false);
                setShowAccountPanel(false);
                setShowNotificationPanel(false);
                setShowSearchAlertPanel(false);
                setPinDropModeSync(false);
              }}
              className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                showSearchForm ? 'bg-landifi-yellow text-landifi-ink' : 'text-slate-500 hover:bg-slate-100'
              }`}
              title="Bộ lọc"
              aria-label="Bộ lọc"
              data-tour="rail-filters"
            >
              <FilterIcon name="filter" className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => {
                if (!panelCollapsed && showSearchAlertPanel) setShowSearchAlertPanel(false);
                else openSearchAlertPanel();
              }}
              className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                !panelCollapsed && showSearchAlertPanel ? 'bg-[#CCFBF1] text-[#115E59]' : 'text-slate-500 hover:bg-slate-100'
              }`}
              title="Tìm trọ & dịch vụ — nhận phòng phù hợp, tìm dịch vụ quanh khu trọ"
              data-tour="rail-search-alert"
              aria-label="Tìm trọ và dịch vụ"
              aria-pressed={!panelCollapsed && showSearchAlertPanel}
            >
              <SearchAlertIcon />
            </button>

            <button
              type="button"
              onClick={() => {
                if (!panelCollapsed && showFavoritesPanel) setShowFavoritesPanel(false);
                else openFavoritesPanel();
              }}
              className={`relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                !panelCollapsed && showFavoritesPanel ? 'bg-rose-50 text-rose-600' : 'text-slate-500 hover:bg-slate-100 hover:text-rose-500'
              }`}
              title="Tin yêu thích"
              data-tour="rail-favorites"
              aria-label={`Tin yêu thích${favoriteIds.length ? ` (${favoriteIds.length})` : ''}`}
              aria-pressed={!panelCollapsed && showFavoritesPanel}
            >
              <FavoriteHeartIcon filled={!panelCollapsed && showFavoritesPanel} />
              {favoriteIds.length > 0 ? (
                <span className="absolute -top-0.5 -right-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] leading-none font-bold text-white tabular-nums ring-2 ring-white">
                  {favoriteIds.length > 99 ? '99+' : favoriteIds.length}
                </span>
              ) : null}
            </button>



            <div className="h-px w-8 shrink-0 bg-slate-200" aria-hidden />

            <div data-tour="rail-post" className="shrink-0">
              <PostListingButton
                isLoggedIn={isLoggedIn}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-landifi-yellow text-sm font-bold text-landifi-ink"
                title="Đăng tin"
                aria-label="Đăng tin"
              >
                +
              </PostListingButton>
            </div>
          </div>

          <div className="mt-2 flex w-full shrink-0 flex-col items-center gap-1.5 border-t border-slate-200 pt-2.5">
            <button
              type="button"
              onClick={openSos}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-rose-600 text-[10.5px] font-black tracking-tight text-white shadow-[0_4px_12px_rgba(225,29,72,0.4)] ring-2 ring-white transition hover:scale-105 hover:bg-rose-700"
              title="SOS — Gọi 113/114/115/111, Công an, cứu hộ gần bạn"
              aria-label="SOS — Hỗ trợ khẩn cấp"
              aria-haspopup="dialog"
            >
              SOS
            </button>
            <button
              type="button"
              onClick={startTour}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[15px] font-bold text-slate-500 ring-1 ring-slate-200 hover:bg-slate-100 hover:text-[#115E59]"
              title="Hướng dẫn sử dụng bản đồ"
              aria-label="Hướng dẫn sử dụng bản đồ"
            >
              ?
            </button>
            {account ? (
              <MapNotificationRailButton
                unread={account.unreadNotifications}
                active={!panelCollapsed && showNotificationPanel}
                onClick={() => {
                  if (!panelCollapsed && showNotificationPanel) setShowNotificationPanel(false);
                  else openNotificationPanel();
                }}
              />
            ) : null}
            <div data-tour="rail-account">
              <MapAccountRailButton
                account={account}
                active={!panelCollapsed && showAccountPanel}
                onClick={() => {
                  if (!panelCollapsed && showAccountPanel) setShowAccountPanel(false);
                  else openAccountPanel();
                }}
              />
            </div>
          </div>
        </div>

        {/* Main side panel */}
        {!panelCollapsed ? (
          <div
            ref={sheetRef}
            data-tour="list-panel"
            className={
              isMobile
                ? `pointer-events-auto fixed right-0 bottom-0 left-0 z-30 flex flex-col overflow-hidden rounded-t-2xl bg-white shadow-[0_-10px_30px_rgba(15,23,42,0.2)] ${
                    sheetDragPx == null ? 'transition-[height] duration-200 ease-out' : ''
                  }`
                : 'pointer-events-auto relative flex h-full w-[min(calc(100vw-4.25rem),22.5rem)] flex-col bg-white shadow-[4px_0_24px_rgba(15,23,42,0.12)]'
            }
            style={isMobile ? { height: sheetDragPx ?? SHEET_HEIGHT_CSS[sheetSnap] } : undefined}
          >
            {isMobile ? (
              /* Thanh nắm — kéo lên / xuống để đổi nấc, kéo hẳn xuống để đóng, chạm để phóng to / thu nhỏ */
              <div
                role="button"
                tabIndex={0}
                aria-label={sheetSnap === 'full' ? 'Thu nhỏ bảng' : 'Mở rộng bảng'}
                onPointerDown={onSheetPointerDown}
                onPointerMove={onSheetPointerMove}
                onPointerUp={onSheetPointerUp}
                onPointerCancel={onSheetPointerUp}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    setSheetSnap((snap) => (snap === 'full' ? 'half' : 'full'));
                  }
                }}
                className="flex h-6 shrink-0 cursor-grab touch-none items-center justify-center active:cursor-grabbing"
              >
                <span className="h-1.5 w-11 rounded-full bg-slate-300" aria-hidden />
              </div>
            ) : null}
            {/* Edge collapse tab — GMaps style (máy tính) */}
            <button
              type="button"
              onClick={() => {
                setPanelCollapsed(true);
                setShowSearchForm(false);
              }}
              className="absolute top-1/2 -right-3 z-30 flex h-12 w-6 -translate-y-1/2 items-center justify-center rounded-r-md border border-l-0 border-slate-200 bg-white text-slate-600 shadow-sm hover:bg-slate-50 max-md:hidden"
              title="Thu gọn bảng điều khiển"
              aria-label="Thu gọn bảng điều khiển"
            >
              <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <path d="M12 4.5 6.5 10 12 15.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>

            <div className="flex min-h-0 flex-1 flex-col">
            {areaExplore ? (
              <MapAreaServicesPanel ward={areaWard} wardUnknown={areaWardUnknown} onClose={stopAreaExplore} />
            ) : showFavoritesPanel ? (
              <MapFavoritesPanel
                items={favoritePanelData.items}
                missingCount={favoritePanelData.missing.length}
                onClose={() => setShowFavoritesPanel(false)}
                onOpen={(item) => openListingDetail(item.listing)}
                onRemove={toggleFavorite}
                onRemoveMissing={() => {
                  removeFavorites(favoritePanelData.missing);
                }}
                onClearAll={() => removeFavorites(favoriteIds)}
                onFilterOnMap={() => {
                  setOnlyFavorites(true);
                  setShowFavoritesPanel(false);
                  setShowDetailPanel(false);
                  setShowListPanel(true);
                  setPanelCollapsed(false);
                }}
              />
            ) : showSearchAlertPanel ? (
              <div className="flex h-full min-h-0 flex-col">
                <div role="tablist" aria-label="Tìm trọ và dịch vụ" className="flex shrink-0 gap-1 border-b border-slate-100 bg-white px-3 pt-2.5">
                  {(
                    [
                      { key: 'room', label: 'Tìm trọ', icon: '🏠' },
                      { key: 'service', label: 'Tìm dịch vụ', icon: '🛠️' },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      role="tab"
                      aria-selected={findTab === t.key}
                      onClick={() => setFindTab(t.key)}
                      className={`-mb-px inline-flex flex-1 items-center justify-center gap-1.5 rounded-t-xl border-b-2 px-3 py-2 text-[13px] font-bold transition ${
                        findTab === t.key
                          ? 'border-[#115E59] bg-[#F0FDFA] text-[#115E59]'
                          : 'border-transparent text-slate-500 hover:bg-slate-50 hover:text-slate-700'
                      }`}
                    >
                      <span aria-hidden>{t.icon}</span>
                      {t.label}
                    </button>
                  ))}
                </div>
                <div className="min-h-0 flex-1">
                {findTab === 'service' ? (
                  <MapServiceFinderPanel
                    areaExplore={areaExplore}
                    onToggleAreaExplore={(on) => (on ? startAreaExplore() : stopAreaExplore())}
                    onLocateWard={locateUserWard}
                  />
                ) : (
              <MapSearchAlertsPanel
                isLoggedIn={Boolean(account)}
                onClose={() => setShowSearchAlertPanel(false)}
                wardOptions={wardOptions}
                roomTypeOptions={roomTypes}
                amenityGroups={amenityGroups}
                currentFilters={mapFiltersSnapshot}
                getWardGeometry={getWardGeometry}
                onPickPoint={pickPointForAlert}
                draft={alertDraft}
                onDraftChange={setAlertDraft}
                focusAlertId={focusAlertId}
                onFocusHandled={() => setFocusAlertId(null)}
                onSelectListing={selectAlertListing}
                onApplyToMap={applySearchAlertToMap}
              />
                )}
                </div>
              </div>
            ) : showNotificationPanel ? (
              <MapNotificationsPanel
                isLoggedIn={Boolean(account)}
                onClose={() => setShowNotificationPanel(false)}
                onUnreadChange={setUnreadNotifications}
                onOpenAccount={openAccountPanel}
              />
            ) : showAccountPanel ? (
              <MapAccountPanel
                account={account}
                onClose={() => setShowAccountPanel(false)}
                onOpenSos={openSos}
                onAccountChanged={refreshAccount}
                onOpenNotifications={openNotificationPanel}
                onOpenSearchAlerts={(opts) => {
                  if (opts?.create) {
                    const wardName = mapFiltersSnapshot.wardCode
                      ? wardOptions.find((w) => w.code === mapFiltersSnapshot.wardCode)?.name
                      : null;
                    setAlertDraft(draftFromFilters(mapFiltersSnapshot, wardName));
                  } else {
                    setAlertDraft(null);
                  }
                  setFocusAlertId(opts?.alertId ?? null);
                  openSearchAlertPanel();
                }}
              />
            ) : showUtilityKindsPanel ? (
              <div className="flex h-full min-h-0 flex-col">
                <div className="flex items-center gap-2 border-b border-slate-100 px-3 py-2.5">
                  <button
                    type="button"
                    onClick={() => setShowUtilityKindsPanel(false)}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100"
                    aria-label="Quay lại"
                  >
                    <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                      <path d="M12.5 4.5 7 10l5.5 5.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-slate-900">Tiện ích</p>
                    <p className="text-[11px] tabular-nums text-slate-500">
                      {enabledUtilityKinds.length}/{utilityKinds.length} loại đang hiện
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLayerUtilities((v) => !v)}
                    className={`inline-flex h-8 shrink-0 items-center rounded-lg px-2.5 text-[11px] font-semibold ${
                      layerUtilities ? 'bg-[#115E59] text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                    aria-pressed={layerUtilities}
                  >
                    {layerUtilities ? 'Lớp bật' : 'Lớp tắt'}
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-3 py-1.5">
                  <span className="text-[11px] text-slate-400">Chọn nhanh</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setAllUtilityKinds(true)}
                      className="text-[11px] font-semibold text-[#115E59] hover:underline"
                    >
                      Tất cả
                    </button>
                    <span className="text-slate-200">|</span>
                    <button
                      type="button"
                      onClick={() => setAllUtilityKinds(false)}
                      className="text-[11px] font-semibold text-slate-500 hover:underline"
                    >
                      Bỏ chọn
                    </button>
                  </div>
                </div>
                {utilitiesHiddenByZoom ? (
                  <p className="border-b border-amber-100 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-800">
                    Zoom &lt; {UTILITIES_MIN_ZOOM} — tạm ẩn tiện ích. Zoom gần hơn để xem lại.
                  </p>
                ) : null}
                <div className="min-h-0 flex-1 overflow-y-auto">
                  {utilityKinds.length === 0 ? (
                    <p className="px-3 py-8 text-center text-xs text-slate-400">
                      Chưa có dữ liệu tiện ích.
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {utilityKinds.map(({ kind, count }) => {
                        const on = enabledUtilityKinds.includes(kind);
                        const color = utilityKindColor(kind, utilityKindNames);
                        const label = utilityKindLabel(kind);
                        return (
                          <li key={kind}>
                            <button
                              type="button"
                              onClick={() => toggleUtilityKind(kind)}
                              className={`flex w-full items-center gap-3 px-3 py-2.5 text-left transition ${
                                on ? 'bg-[#f6fbf9]' : 'hover:bg-slate-50'
                              }`}
                              aria-pressed={on}
                            >
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-full"
                                style={{ backgroundColor: color, opacity: on ? 1 : 0.35 }}
                                aria-hidden
                              />
                              <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-slate-800">
                                {label}
                              </span>
                              <span className="shrink-0 text-[11px] tabular-nums text-slate-400">
                                {count}
                              </span>
                              <span
                                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full ${
                                  on ? 'bg-[#115E59]' : 'bg-slate-200'
                                }`}
                                aria-hidden
                              >
                                <span
                                  className={`absolute h-3.5 w-3.5 rounded-full bg-white shadow transition ${
                                    on ? 'left-[18px]' : 'left-[3px]'
                                  }`}
                                />
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>
            ) : showSearchForm ? (
              <form onSubmit={onSearchSubmit} className="flex h-full min-h-0 flex-col">
                <div className="flex items-center gap-2 border-b border-slate-100 px-3 py-2.5">
                  <button
                    type="button"
                    onClick={() => setShowSearchForm(false)}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100"
                    aria-label="Quay lại"
                  >
                    <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                      <path d="M12.5 4.5 7 10l5.5 5.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-landifi-yellow text-landifi-ink">
                    <FilterIcon name="filter" className="h-[18px] w-[18px]" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-slate-900">Bộ lọc</p>
                    <p className="text-[11px] text-slate-500">Thu hẹp kết quả trên bản đồ</p>
                  </div>
                </div>
                <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-3">
                  <label className="block">
                    <span className="mb-1.5 flex text-[10px] font-bold tracking-wide text-slate-500 uppercase">
                      <FilterLabel icon="ward">Xã / phường</FilterLabel>
                    </span>
                    <select
                      value={ward}
                      onChange={(e) => setWard(e.target.value)}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[#115E59] focus:ring-2 focus:ring-[#115E59]/15"
                    >
                      <option value="all">Tất cả xã/phường</option>
                      {wardOptions.length > 0
                        ? wardOptions.map((item) => (
                            <option key={item.code || item.name} value={item.code}>
                              {item.fullName ||
                                (item.type ? `${item.type} ${item.name}` : item.name)}
                            </option>
                          ))
                        : wards.map((w) => (
                            <option key={w} value={w}>
                              {w}
                            </option>
                          ))}
                    </select>
                  </label>
                  <div>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="flex text-[10px] font-bold tracking-wide text-slate-500 uppercase">
                        <FilterLabel icon="roomType">Loại phòng</FilterLabel>
                      </span>
                      {selectedRoomTypes.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => setSelectedRoomTypes([])}
                          className="text-[11px] font-semibold text-[#115E59] hover:underline"
                        >
                          Bỏ chọn
                        </button>
                      ) : (
                        <span className="text-[10px] text-slate-400">Chọn nhiều</span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {roomTypes.map((t) => {
                        const active = selectedRoomTypes.includes(t);
                        return (
                          <button
                            key={t}
                            type="button"
                            onClick={() => toggleRoomType(t)}
                            className={`inline-flex items-center gap-1.5 rounded-full border py-1 pr-2.5 pl-2 text-[11px] font-semibold transition ${
                              active
                                ? 'border-[#115E59] bg-[#115E59] text-white'
                                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                            }`}
                          >
                            <RoomTypeIcon label={t} className={`h-3.5 w-3.5 ${active ? '' : 'text-[#115E59]'}`} />
                            {t}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <label className="block">
                    <span className="mb-1.5 flex text-[10px] font-bold tracking-wide text-slate-500 uppercase">
                      <FilterLabel icon="area">Diện tích ≥</FilterLabel>
                    </span>
                    <div className="relative">
                      <input
                        type="number"
                        min={0}
                        step={1}
                        value={areaMin || ''}
                        onChange={(e) => setAreaMin(Number(e.target.value) || 0)}
                        placeholder="0"
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 pr-9 text-sm outline-none focus:border-[#115E59]"
                      />
                      <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[11px] font-semibold text-slate-400">
                        m²
                      </span>
                    </div>
                  </label>
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="flex text-[10px] font-bold tracking-wide text-slate-500 uppercase">
                        <FilterLabel icon="price">Khoảng giá</FilterLabel>
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowPricePanel((v) => !v)}
                        className="text-[11px] font-semibold text-[#115E59] hover:underline"
                      >
                        {showPricePanel ? 'Thu gọn' : 'Chỉnh'}
                      </button>
                    </div>
                    <div
                      className={`rounded-xl border px-3 py-2.5 ${
                        priceIsFiltered ? 'border-[#115E59]/40 bg-[#F0FDFA]' : 'border-slate-200 bg-slate-50'
                      }`}
                    >
                      <p className="text-sm font-bold tabular-nums text-[#115E59]">{priceLabel}</p>
                      {showPricePanel ? (
                        <div className="mt-2">
                          <div className="relative h-7 select-none">
                            <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-slate-200" />
                            <div
                              className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-[#115E59]"
                              style={{
                                left: `${(priceMin / priceCeiling) * 100}%`,
                                right: `${100 - (Math.min(priceMax, priceCeiling) / priceCeiling) * 100}%`,
                              }}
                            />
                            <input
                              type="range"
                              min={0}
                              max={priceCeiling}
                              step={PRICE_STEP}
                              value={priceMin}
                              aria-label="Giá từ"
                              onChange={(e) => setPriceMin(Math.min(Number(e.target.value), priceMax - PRICE_STEP))}
                              className="map-price-range absolute inset-x-0 top-0 z-20 h-7 w-full appearance-none bg-transparent"
                            />
                            <input
                              type="range"
                              min={0}
                              max={priceCeiling}
                              step={PRICE_STEP}
                              value={Math.min(priceMax, priceCeiling)}
                              aria-label="Giá đến"
                              onChange={(e) => setPriceMax(Math.max(Number(e.target.value), priceMin + PRICE_STEP))}
                              className="map-price-range absolute inset-x-0 top-0 z-30 h-7 w-full appearance-none bg-transparent"
                            />
                          </div>
                          <div className="mt-0.5 flex justify-between text-[10px] tabular-nums text-slate-400">
                            <span>{formatVnd(0)}</span>
                            <span>{formatVnd(priceCeiling)}</span>
                          </div>
                        </div>
                      ) : null}
                    </div>
                  </div>
                  <div>
                    <span className="mb-1.5 flex text-[10px] font-bold tracking-wide text-slate-500 uppercase">
                      <FilterLabel icon="serviceFee">Phí dịch vụ</FilterLabel>
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { value: 'all', label: 'Tất cả' },
                          { value: 'yes', label: 'Có phí' },
                          { value: 'no', label: 'Không phí' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setServiceFeeFilter(opt.value)}
                          className={`h-9 rounded-xl border text-xs font-semibold ${
                            serviceFeeFilter === opt.value
                              ? 'border-[#115E59] bg-[#115E59] text-white'
                              : 'border-slate-200 bg-white text-slate-700'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="overflow-hidden rounded-xl border border-slate-200">
                    <button
                      type="button"
                      onClick={() => setShowAdvanced((v) => !v)}
                      className="flex w-full items-center justify-between bg-slate-50 px-3 py-2.5 text-left"
                    >
                      <span className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#CCFBF1] text-[#115E59]">
                          <FilterIcon name="amenities" className="h-4 w-4" />
                        </span>
                        Tiện nghi
                        {selectedAmenities.length > 0 ? (
                          <span className="rounded-md bg-[#F59E0B] px-1.5 text-[10px] font-bold text-slate-900">
                            {selectedAmenities.length}
                          </span>
                        ) : null}
                      </span>
                      <svg
                        viewBox="0 0 20 20"
                        fill="none"
                        className={`h-4 w-4 text-slate-500 transition ${showAdvanced ? 'rotate-180' : ''}`}
                        stroke="currentColor"
                        strokeWidth="2"
                        aria-hidden
                      >
                        <path d="M5 7.5 10 12.5 15 7.5" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </button>
                    {showAdvanced ? (
                      <div className="max-h-[min(55vh,28rem)] space-y-3.5 overflow-y-auto border-t border-slate-200 px-3 py-3">
                        {amenityGroups.map((group) => (
                          <div key={group.id}>
                            <p className="flex items-center gap-1.5 text-[10px] font-bold tracking-wide text-slate-400 uppercase">
                              <AmenityGroupIcon id={group.id} label={group.label} className="h-3.5 w-3.5 text-slate-400" />
                              {group.label}
                            </p>
                            <div className="mt-2 flex flex-wrap gap-2">
                              {group.items.map((name) => {
                                const active = selectedAmenities.includes(name);
                                return (
                                  <button
                                    key={name}
                                    type="button"
                                    onClick={() => toggleAmenity(name)}
                                    className={`inline-flex items-center gap-1.5 rounded-lg border py-1.5 pr-2.5 pl-2 text-[12px] font-semibold ${
                                      active
                                        ? 'border-[#115E59] bg-[#115E59] text-white'
                                        : 'border-slate-200 bg-white text-slate-700 hover:border-[#115E59]/35'
                                    }`}
                                  >
                                    <AmenityIcon label={name} className={`h-4 w-4 ${active ? '' : 'text-[#115E59]'}`} />
                                    {name}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </div>
                <div className="flex gap-2 border-t border-slate-100 px-3 py-3">
                  <button
                    type="button"
                    onClick={() => {
                      resetDraftFilters();
                      setApplied({
                        ward: 'all',
                        roomTypes: [],
                        priceMin: DEFAULT_PRICE_MIN,
                        priceMax: DEFAULT_PRICE_MAX,
                        areaMin: 0,
                        amenities: [],
                        serviceFeeFilter: 'all',
                      });
                    }}
                    className="inline-flex h-10 flex-1 items-center justify-center rounded-xl border border-slate-200 text-sm font-semibold text-slate-700"
                  >
                    Xóa lọc
                  </button>
                  <button
                    type="submit"
                    className="inline-flex h-10 flex-[1.4] items-center justify-center rounded-xl bg-[#F59E0B] text-sm font-bold text-slate-900"
                  >
                    Áp dụng
                  </button>
                </div>
                <style>{`
                  /* Mapbox gắn class vào element custom — giữ absolute để không xếp flow */
                  .room-map-marker.mapboxgl-marker,
                  .room-map-util-marker.mapboxgl-marker {
                    position: absolute !important;
                    top: 0;
                    left: 0;
                    will-change: transform;
                  }
                  .map-price-range { pointer-events: none; }
                  .map-price-range::-webkit-slider-thumb {
                    pointer-events: auto;
                    -webkit-appearance: none;
                    appearance: none;
                    height: 16px;
                    width: 16px;
                    border-radius: 9999px;
                    background: #115E59;
                    border: 2px solid #fff;
                    box-shadow: 0 1px 4px rgba(15,23,42,0.25);
                    cursor: pointer;
                  }
                  .map-price-range::-moz-range-thumb {
                    pointer-events: auto;
                    height: 16px;
                    width: 16px;
                    border-radius: 9999px;
                    background: #115E59;
                    border: 2px solid #fff;
                    cursor: pointer;
                  }
                  .map-price-range::-webkit-slider-runnable-track,
                  .map-price-range::-moz-range-track {
                    background: transparent;
                    border: none;
                    height: 8px;
                  }
                `}</style>
              </form>
            ) : showDetailPanel && selected ? (
              <div className="flex h-full min-h-0 flex-col">
                <div className="flex items-center gap-1 border-b border-slate-100 px-2 py-2">
                  <button
                    type="button"
                    onClick={() => setShowDetailPanel(false)}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100"
                    aria-label="Quay lại danh sách"
                  >
                    <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                      <path d="M12.5 4.5 7 10l5.5 5.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-slate-900">{selected.title}</p>
                    <p className="truncate text-[11px] text-slate-500">{selected.ward} · {selected.district}</p>
                  </div>
                  <div className="relative flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        void (async () => {
                          const result = await shareListingCard(selected);
                          if (result === 'copied' || result === 'shared') {
                            setDetailShareHint('Đã copy link chi tiết');
                            window.setTimeout(() => setDetailShareHint(null), 1600);
                          } else if (result === 'failed') {
                            setDetailShareHint('Không copy được link');
                            window.setTimeout(() => setDetailShareHint(null), 1600);
                          }
                        })();
                      }}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-[#115E59]"
                      title="Copy link trang chi tiết"
                      aria-label="Copy link trang chi tiết"
                    >
                      <ShareIcon className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleFavorite(baseListingId(selected))}
                      className={`inline-flex h-9 w-9 items-center justify-center rounded-full transition ${
                        favoriteIds.includes(baseListingId(selected))
                          ? 'bg-rose-500 text-white'
                          : 'text-slate-500 hover:bg-slate-100 hover:text-rose-500'
                      }`}
                      title={
                        favoriteIds.includes(baseListingId(selected)) ? 'Bỏ yêu thích' : 'Lưu yêu thích'
                      }
                      aria-label={
                        favoriteIds.includes(baseListingId(selected)) ? 'Bỏ yêu thích' : 'Lưu yêu thích'
                      }
                      aria-pressed={favoriteIds.includes(baseListingId(selected))}
                    >
                      <HeartIcon
                        filled={favoriteIds.includes(baseListingId(selected))}
                        className="h-4 w-4"
                      />
                    </button>
                    <ReportListingButton
                      listingId={selected.id}
                      isLoggedIn={isLoggedIn}
                      variant="icon"
                      iconSize="md"
                    />
                    {detailShareHint ? (
                      <span className="pointer-events-none absolute top-full right-0 z-10 mt-0.5 whitespace-nowrap rounded bg-slate-800 px-1.5 py-0.5 text-[9px] font-semibold text-white shadow">
                        {detailShareHint}
                      </span>
                    ) : null}
                  </div>
                </div>
                <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-3 py-3">
                  <div className="min-w-0">
                    <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-slate-200">
                      {(selected.images[detailImageIndex] || selected.images[0]) ? (
                        <button
                          type="button"
                          onClick={() => setDetailLightbox(Math.min(detailImageIndex, selected.images.length - 1))}
                          className="block h-full w-full cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#115E59]"
                          aria-label="Xem ảnh lớn hơn"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={selected.images[detailImageIndex] ?? selected.images[0]}
                            alt={selected.title}
                            className="h-full w-full object-cover"
                          />
                        </button>
                      ) : null}
                      {selected.images.length > 1 ? (
                        <>
                          <button
                            type="button"
                            aria-label="Ảnh trước"
                            onClick={() =>
                              setDetailImageIndex((i) => (i - 1 + selected.images.length) % selected.images.length)
                            }
                            className="absolute top-1/2 left-2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-lg font-bold text-white backdrop-blur transition hover:bg-black/60"
                          >
                            ‹
                          </button>
                          <button
                            type="button"
                            aria-label="Ảnh sau"
                            onClick={() => setDetailImageIndex((i) => (i + 1) % selected.images.length)}
                            className="absolute top-1/2 right-2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-lg font-bold text-white backdrop-blur transition hover:bg-black/60"
                          >
                            ›
                          </button>
                        </>
                      ) : null}
                      <span className="pointer-events-none absolute right-2 bottom-2 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-semibold text-white">
                        {Math.min(detailImageIndex, Math.max(selected.images.length - 1, 0)) + 1}/
                        {selected.images.length || 1}
                      </span>
                    </div>
                    {selected.images.length > 1 ? (
                      <div className="mt-2 min-w-0">
                        <div className="flex max-w-full gap-1.5 overflow-x-auto overscroll-x-contain pb-1 [scrollbar-width:thin]">
                          {selected.images.map((src, index) => (
                            <button
                              key={`${src}-${index}`}
                              type="button"
                              data-detail-thumb={index}
                              onClick={() => setDetailImageIndex(index)}
                              className={`relative h-14 w-20 shrink-0 grow-0 overflow-hidden rounded-lg border-2 ${
                                index === detailImageIndex
                                  ? 'border-[#115E59]'
                                  : 'border-transparent opacity-80'
                              }`}
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={src} alt="" className="h-full w-full object-cover" />
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>
                  <div>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <ListingValidityBadge listing={selected} />
                      <span className="rounded-full bg-[#F0FDFA] px-2.5 py-1 text-[11px] font-bold text-[#115E59]">
                        {selected.roomType}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                        {posterBadge(selected).label}
                      </span>
                      {selected.verifiedBroker && selected.posterType !== 'moi_gioi' ? (
                        <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                          Đã xác minh
                        </span>
                      ) : null}
                      {selected.locationVerified ? <VerifiedLocationBadge verifiedAt={selected.locationVerifiedAt} /> : null}
                      <ListingHighlightBadges listing={selected} />
                    </div>
                    {selected.code ? (
                      <p className="mt-2.5 flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                        Mã tin
                        <ListingCodeChip code={selected.code} />
                      </p>
                    ) : null}
                    {/* Giá thuê (trái) và DTSD / phòng (phải) cùng một hàng */}
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl bg-[#F0FDFA] px-3.5 py-2.5">
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold tracking-wide text-[#115E59]/70 uppercase">Giá thuê</p>
                        <p className="text-xl leading-tight font-extrabold whitespace-nowrap text-[#0F766E] tabular-nums">
                          {formatVnd(selected.price)}
                          <span className="text-xs font-medium text-slate-500">/tháng</span>
                        </p>
                      </div>
                      <ListingAreaStats listing={selected} />
                    </div>
                    <p className="mt-2 flex items-start gap-1.5 text-sm text-slate-600">
                      <svg viewBox="0 0 20 20" className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
                        <path d="M10 17.5s5-4.3 5-8.2a5 5 0 1 0-10 0c0 3.9 5 8.2 5 8.2Z" strokeLinejoin="round" />
                        <circle cx="10" cy="9.2" r="1.7" />
                      </svg>
                      <span className="min-w-0">{selected.address}</span>
                    </p>
                    {(selected.privacyLevel ?? 0) > 0 ? (
                      <LocationPrivacyNote radiusM={selected.privacyRadiusM} className="mt-1.5" />
                    ) : null}
                  </div>
                  <div className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-100 bg-slate-50 p-3 text-xs">
                    <div>
                      <p className="font-semibold text-slate-400">Tiền cọc</p>
                      <p className="mt-0.5 font-bold text-slate-800">{depositSummary(selected, formatVnd)}</p>
                    </div>
                    <div>
                      <p className="font-semibold text-slate-400">Phí DV</p>
                      <p className="mt-0.5 font-bold text-slate-800">
                        {selected.serviceFee > 0 ? formatVnd(selected.serviceFee) : 'Không'}
                      </p>
                    </div>
                    <div>
                      <p className="font-semibold text-slate-400">Điện</p>
                      <p className="mt-0.5 font-bold text-slate-800">{formatVnd(selected.electricPrice)}/kWh</p>
                    </div>
                    <div>
                      <p className="font-semibold text-slate-400">Nước</p>
                      <p className="mt-0.5 font-bold text-slate-800">{formatVnd(selected.waterPrice)}/m³</p>
                    </div>
                    {rentalTermRows(selected, { omitDeposit: true }).map((row) => (
                      <div key={row.key}>
                        <p className="font-semibold text-slate-400">{row.label}</p>
                        <p className="mt-0.5 font-bold text-slate-800">{row.value}</p>
                      </div>
                    ))}
                  </div>
                  <div>
                    <p className="text-xs font-bold tracking-wide text-slate-500 uppercase">Tiện nghi</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {selected.amenities.map((item) => {
                        const isSpecial = specialLabelSet.has(item);
                        const isNew = item === SPECIAL_AMENITY_NEWLY_BUILT;
                        return (
                          <span
                            key={item}
                            className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${
                              isNew
                                ? 'border border-amber-300 bg-amber-400 text-amber-950'
                                : isSpecial
                                  ? 'border border-sky-200 bg-sky-50 text-sky-800'
                                  : 'border border-slate-200 bg-white text-slate-700'
                            }`}
                          >
                            {item}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <p className="text-xs font-bold tracking-wide text-slate-500 uppercase">Mô tả</p>
                    <p className="mt-2 text-sm leading-relaxed whitespace-pre-line text-slate-700">
                      <ListingRichDescription source={selected.descriptionRich ?? selected.description} />
                    </p>
                  </div>
                  {selected.nearby.length > 0 ? (
                    <div>
                      <p className="text-xs font-bold tracking-wide text-slate-500 uppercase">Gần đây</p>
                      <ul className="mt-2 space-y-1">
                        {selected.nearby.map((item) => (
                          <li key={item} className="text-sm text-slate-600">
                            · {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  <ListingContactCard listing={selected} isLoggedIn={isLoggedIn} compact />
                  <ImageLightbox
                    images={selected.images}
                    index={detailLightbox}
                    title={selected.title}
                    onIndexChange={(next) => {
                      setDetailLightbox(next);
                      setDetailImageIndex(next);
                    }}
                    onClose={() => setDetailLightbox(null)}
                  />
                  {selected.postedAt || selected.availableFrom ? (
                    <p className="text-[11px] text-slate-500">
                      {selected.postedAt ? `Đăng ${formatListingDate(selected.postedAt)}` : null}
                      {selected.postedAt && selected.availableFrom ? ' · ' : null}
                      {selected.availableFrom
                        ? formatAvailableFromLabel(selected.availableFrom)
                        : null}
                    </p>
                  ) : null}
                </div>
                <div className="flex gap-2 border-t border-slate-100 p-3">
                  <button
                    type="button"
                    onClick={() => flyToListing(selected)}
                    className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-700"
                  >
                    Zoom
                  </button>
                  <Link
                    href={listingDetailPath(selected)}
                    className="inline-flex h-10 flex-1 items-center justify-center rounded-xl bg-[#115E59] text-sm font-semibold text-white hover:brightness-110"
                  >
                    Trang tin đầy đủ
                  </Link>
                </div>
              </div>
            ) : emergency ? (
              emergencyLayer.variant === 'all' ? (
                <PublicServiceListPanel layer={emergencyLayer} />
              ) : (
                <EmergencyListPanel layer={emergencyLayer} />
              )
            ) : (
              <div className="flex h-full min-h-0 flex-col">
                {posterScope ? (
                  <div className="border-b border-[#115E59]/15 bg-[#F0FDFA] px-3 py-2.5">
                    <p className="text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
                      Tin của người đăng
                    </p>
                    <p className="truncate text-sm font-bold text-slate-900">{posterScope.name}</p>
                    {posterScope.publicCode ? (
                      <p className="mt-0.5 font-mono text-[10px] text-slate-500">
                        {posterScope.publicCode}
                      </p>
                    ) : null}
                    <Link
                      href={posterScope.listHref}
                      className="mt-1.5 inline-flex text-[11px] font-semibold text-[#115E59] hover:underline"
                    >
                      ← Danh sách tin
                    </Link>
                  </div>
                ) : null}
                <div className="space-y-2 border-b border-slate-100 px-3 py-3">
                  <div className="relative">
                    <FilterIcon
                      name="keyword"
                      className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      type="search"
                      value={quickQuery}
                      onChange={(e) => setQuickQuery(e.target.value)}
                      placeholder="Tìm theo địa chỉ, tiêu đề…"
                      className="h-11 w-full rounded-full border border-slate-200 bg-slate-50 pr-11 pl-10 text-sm outline-none placeholder:text-slate-400 focus:border-[#115E59]/40 focus:bg-white"
                    />
                    <button
                      type="button"
                      onClick={openFilters}
                      className={`absolute top-1/2 right-1.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full transition ${
                        hasActiveFilters
                          ? 'bg-[#115E59] text-white'
                          : 'text-slate-500 hover:bg-slate-200/70 hover:text-slate-700'
                      }`}
                      title="Bộ lọc"
                      aria-label="Mở bộ lọc"
                    >
                      <FilterIcon name="filter" className="h-4 w-4" />
                    </button>
                  </div>
                  {searchPin || searchPolygon ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {searchPin ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#CCFBF1] px-2.5 py-1 text-[11px] font-semibold text-[#115E59]">
                          <button
                            type="button"
                            onClick={() => setPinDropModeSync(true)}
                            className="hover:underline"
                            title="Ghim lại"
                          >
                            {searchRadiusKm} km quanh gim
                          </button>
                          <button
                            type="button"
                            onClick={clearSearchPin}
                            className="rounded-full px-1 hover:bg-[#115E59]/15"
                            aria-label="Xóa gim"
                          >
                            ×
                          </button>
                        </span>
                      ) : null}
                      {searchPolygon ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#e8f0fe] px-2.5 py-1 text-[11px] font-semibold text-[#2563eb]">
                          <button
                            type="button"
                            onClick={startPolygonTool}
                            className="hover:underline"
                            title="Vẽ lại polygon"
                          >
                            Trong polygon
                          </button>
                          <button
                            type="button"
                            onClick={clearSearchPolygon}
                            className="rounded-full px-1 hover:bg-[#2563eb]/15"
                            aria-label="Xóa polygon"
                          >
                            ×
                          </button>
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                </div>
                <div ref={listScrollRef} className="min-h-0 flex-1 space-y-1.5 overflow-y-auto px-2 py-2">
                  <div className="space-y-2 px-1">
                    {!posterScope ? (
                      <h1 className="text-[13.5px] leading-snug font-bold text-slate-900">{appliedSeoMeta.heading}</h1>
                    ) : null}
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-500">
                        {sortedListings.length} kết quả
                        {onlyFavorites ? ' · đã lưu' : ''}
                      </p>
                      <button
                        type="button"
                        onClick={() => setOnlyFavorites((v) => !v)}
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-bold ${
                          onlyFavorites
                            ? 'bg-rose-500 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                        }`}
                        title="Chỉ hiện tin đã yêu thích"
                      >
                        <HeartIcon filled={onlyFavorites} className="h-3.5 w-3.5" />
                        Yêu thích{favoriteIds.length > 0 ? ` (${favoriteIds.length})` : ''}
                      </button>
                    </div>
                    {hasMultiZone ? (
                      <div className="flex items-center gap-1 text-[10px] font-semibold text-slate-500">
                        Hiển thị:
                        {(
                          [
                            ['auto', 'Mặc định'],
                            ['point', 'Theo điểm'],
                            ['zone', 'Theo khu'],
                          ] as const
                        ).map(([mode, label]) => (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => changeViewMode(mode)}
                            title={
                              mode === 'auto'
                                ? 'Theo thiết lập của người đăng'
                                : mode === 'point'
                                  ? 'Mỗi cơ sở 1 điểm'
                                  : 'Tách cơ sở nhiều khu thành từng khu'
                            }
                            className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                              viewMode === mode
                                ? 'bg-[#115E59] text-white'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    ) : null}
                    <div className="flex gap-1 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                      {LIST_SORT_OPTIONS.map((opt) => {
                        const active = listSort === opt.key;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => setListSort(opt.key)}
                            className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                              active
                                ? 'bg-[#115E59] text-white'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  {visibleListings.map((listing) => (
                    <MapListingCard
                      key={listing.id}
                      listing={listing}
                      active={listing.id === selectedId}
                      isFavorite={favoriteIds.includes(baseListingId(listing))}
                      isLoggedIn={isLoggedIn}
                      onOpen={() => openListingDetail(listing)}
                      onToggleFavorite={() => toggleFavorite(baseListingId(listing))}
                    />
                  ))}
                  {!sortedListings.length ? (
                    <div className="rounded-2xl border border-dashed border-slate-200 px-3 py-8 text-center text-sm text-slate-500">
                      {onlyFavorites
                        ? 'Chưa có tin yêu thích trong kết quả lọc.'
                        : allListings.length === 0
                          ? 'Chưa có tin đăng công khai từ hệ thống.'
                          : 'Không có tin phù hợp với bộ lọc hiện tại.'}
                    </div>
                  ) : null}
                  {hasMoreToLoad ? (
                    // Mốc cuối danh sách — lướt tới đây thì nạp thêm 15 tin
                    <div
                      ref={setListSentinel}
                      className="flex items-center justify-center gap-2 py-3 text-[11px] font-semibold text-slate-400"
                      aria-live="polite"
                    >
                      <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-slate-200 border-t-[#115E59]" aria-hidden />
                      Đang tải thêm tin…
                    </div>
                  ) : overflowCount > 0 ? (
                    <div className="mx-1 mt-1 rounded-2xl border border-[#115E59]/15 bg-gradient-to-br from-[#F0FDFA] to-white px-3.5 py-3.5 text-center">
                      <p className="text-[12.5px] font-semibold text-slate-800">
                        Đã xem {LIST_MAX} / {sortedListings.length} tin trên bản đồ
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        Xem tiếp {overflowCount} tin còn lại cùng bộ lọc tại trang Tin đăng.
                      </p>
                      <Link
                        href="/tin-dang-tro"
                        onClick={carryFiltersToBrowse}
                        className="mt-2.5 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-[#115E59] text-sm font-semibold text-white transition hover:brightness-110"
                      >
                        Xem thêm {overflowCount} tin
                        <span aria-hidden>→</span>
                      </Link>
                    </div>
                  ) : sortedListings.length > 0 ? (
                    <div className="flex flex-col items-center gap-1 py-3 text-center">
                      <p className="text-[11px] text-slate-400">Đã hiển thị tất cả {sortedListings.length} tin</p>
                      <Link
                        href="/tin-dang-tro"
                        onClick={carryFiltersToBrowse}
                        className="text-[12px] font-semibold text-[#115E59] hover:underline"
                      >
                        Xem dạng danh sách đầy đủ →
                      </Link>
                    </div>
                  ) : null}
                  {/* Tìm nhanh: liên kết URL SEO (bot đi theo được); bấm thì lọc ngay, không tải lại bản đồ */}
                  {!posterScope && !hasMoreToLoad ? (
                    <nav aria-label="Tìm nhanh" className="mx-1 mt-2 space-y-2.5 rounded-2xl border border-slate-100 bg-slate-50/70 px-3 py-3">
                      <p className="text-[10px] font-bold tracking-wide text-slate-400 uppercase">Tìm nhanh</p>
                      {seoLinks.map((g) => (
                        <div key={g.group}>
                          <p className="mb-1 text-[11px] font-semibold text-slate-500">{g.group}</p>
                          <div className="flex flex-wrap gap-1.5">
                            {g.items.map((item) => (
                              <a
                                key={item.href}
                                href={item.href}
                                onClick={(e) => {
                                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                                  e.preventDefault();
                                  // Giữ diện tích / phí dịch vụ đang lọc (URL gợi ý cho bot bỏ 2 tiêu chí này)
                                  applyAllFilters({
                                    ...seoToApplied(item.filters),
                                    areaMin: applied.areaMin,
                                    serviceFeeFilter: applied.serviceFeeFilter,
                                  });
                                  listScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
                                }}
                                aria-current={item.active ? 'page' : undefined}
                                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                                  item.active
                                    ? 'bg-[#115E59] text-white'
                                    : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:text-[#115E59] hover:ring-[#115E59]/30'
                                }`}
                              >
                                {item.label}
                              </a>
                            ))}
                          </div>
                        </div>
                      ))}
                    </nav>
                  ) : null}
                </div>
              </div>
            )}
            </div>
          </div>
        ) : isMobile ? (
          /* Sheet đang đóng (điện thoại): thanh kéo ở đáy — chạm hoặc vuốt lên để mở danh sách */
          <button
            type="button"
            onPointerDown={(event) => {
              collapsedSwipeRef.current = event.clientY;
            }}
            onPointerUp={() => {
              collapsedSwipeRef.current = null;
            }}
            onPointerMove={(event) => {
              const startY = collapsedSwipeRef.current;
              if (startY != null && startY - event.clientY > 24) {
                collapsedSwipeRef.current = null;
                setSheetSnap('half');
                setPanelCollapsed(false);
              }
            }}
            onClick={() => {
              setSheetSnap('half');
              setPanelCollapsed(false);
            }}
            className="pointer-events-auto fixed bottom-0 left-1/2 z-30 flex w-[min(16rem,calc(100vw-2rem))] -translate-x-1/2 touch-none flex-col items-center gap-1 rounded-t-2xl bg-white px-4 pt-2 pb-3 shadow-[0_-8px_24px_rgba(15,23,42,0.18)]"
            aria-label="Mở danh sách tin"
          >
            <span className="h-1.5 w-10 rounded-full bg-slate-300" aria-hidden />
            <span className="text-sm font-bold text-slate-800">
              {emergency
                ? `${emergencyLayer.visible.length} điểm ${emergencyLayer.variant === 'all' ? 'dịch vụ công' : 'khẩn cấp'}`
                : `${sortedListings.length} tin`}{' '}
              · <span
                className={`font-semibold ${
                  !emergency ? 'text-[#115E59]' : emergencyLayer.variant === 'all' ? 'text-amber-700' : 'text-rose-600'
                }`}
              >
                Kéo lên
              </span>
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setPanelCollapsed(false)}
            className="pointer-events-auto absolute top-1/2 left-14 z-30 flex h-12 w-6 -translate-y-1/2 items-center justify-center rounded-r-md border border-l-0 border-slate-200 bg-white text-slate-600 shadow-sm hover:bg-slate-50"
            title="Hiện bảng điều khiển"
            aria-label="Hiện bảng điều khiển"
          >
            <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="M7 4.5 12.5 10 7 15.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        )}
      </div>

    </div>
  );
}
