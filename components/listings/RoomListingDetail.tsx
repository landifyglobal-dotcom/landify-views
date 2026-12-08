'use client';

import Image from 'next/image';
import { useListingFavorites } from '@/lib/use-listing-favorites';
import { posterBadge } from '@/lib/poster-badge';
import { baseListingId } from '@/lib/listing-zones';
import Link from 'next/link';
import { ListingKeywords } from './ListingKeywords';
import { ListingAmenities } from './ListingAmenities';
import { ListingVideos } from './ListingVideos';
import type { AmenityCatalog } from '@/lib/amenity-catalog';
import { listingAreaSummary } from '@/lib/listing-area';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  formatVnd,
  type RoomListingPosterType,
  type SampleRoomListing,
} from '@/lib/sample-room-listings';
import { buildListingPublicPath } from '@/lib/listing-slug';
import type { ListingDetailPrefetch } from '@/lib/listing-detail-prefetch';
import {
  formatListingPostedAgo,
  formatListingTitleTiming,
  formatListingUpdatedAgo,
  isListingExpired,
  isListingRecentlyPosted,
  getListingValidityKind,
  LISTING_VALIDITY_META,
  shouldShowBedrooms,
  shouldShowUnitDetails,
} from '@/lib/user-listings';
import {
  ListingLocationMap,
  isValidListingMapCoords,
  type ListingMapNearbyMarker,
} from '@/components/maps/ListingLocationMap';
import { LocationPrivacyNote } from '@/components/listings/LocationPrivacyNote';
import { SiteFooterConnected } from '@/components/layout/SiteFooterConnected';
import { ListingContactCard } from '@/components/listings/ListingContactCard';
import { ListingNearbyAmenities } from '@/components/listings/ListingNearbyAmenities';
import { ReportListingButton } from '@/components/listings/ReportListingButton';
import { ListingPriceInsights } from '@/components/listings/ListingPriceInsights';
import { ListingServicePartners } from '@/components/service-partners/ListingServicePartners';
import { NearbyListingCardsSkeleton } from '@/components/listings/ListingDetailSkeletons';
import { MarketingHeader } from '@/components/layout/MarketingHeader';
import { PostListingButton } from '@/components/marketing/PostListingButton';
import { useDetailAsyncLoading } from '@/components/loading/useDetailAsyncLoading';
import {
  getNearbyListingsAction,
  type NearbyListingItem,
} from '@/app/actions/user-listings.actions';
import {
  getSuggestedListingsAction,
  type SuggestedListingItem,
} from '@/app/actions/search-analytics.actions';
import {
  getOrCreateSearchAnonymousId,
  readFavoriteListingIds,
  useListingDetailAnalytics,
} from '@/lib/search-analytics-client';
import type { NearbyPlaceAroundItem } from '@/app/actions/nearby-places.actions';
import { ListingRichDescription } from '@/components/listings/ListingRichDescription';
import { ListingZonesSection } from '@/components/listings/ListingZonesSection';
import { vacancyLabel } from '@/lib/listing-zones';
import { BRAND_LOGO, BRAND_LOGO_SIZE, BRAND_NAME } from '@/lib/brand';
import { depositSummary, rentalTermRows } from '@/lib/rental-terms';
import { VerifiedLocationBadge } from '@/components/listings/VerifiedLocationBadge';


function formatDistanceKm(km: number) {
  if (!Number.isFinite(km) || km <= 0) return '—';
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toFixed(2)} km`;
}

/** Nhãn "Mới" góc ảnh thẻ tin gợi ý / tin gần đây */
function CardNewBadge({ postedAt }: { postedAt?: string | null }) {
  if (!isListingRecentlyPosted({ postedAt: postedAt ?? undefined })) return null;
  return <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-bold text-white">Mới</span>;
}

/** Nhãn người đăng trên thẻ tin: Môi giới xác minh / chuyên nghiệp (nổi bật), Chủ nhà, Khách lẻ */
function CardPosterBadge({ posterType, isVerified }: { posterType?: string | null; isVerified?: boolean }) {
  if (!posterType) return null;
  const type: RoomListingPosterType =
    posterType === 'moi_gioi' || posterType === 'broker'
      ? 'moi_gioi'
      : posterType === 'chu_nha' || posterType === 'dang_thue' || posterType === 'khach'
        ? posterType
        : 'khach';
  const badge = posterBadge({ posterType: type, verifiedBroker: type === 'moi_gioi' || isVerified === true });
  const strong = badge.kind === 'broker' || badge.kind === 'brokerPro';
  return (
    <span
      title={badge.title}
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
        strong ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'
      }`}
    >
      {strong ? (
        <svg viewBox="0 0 16 16" className="h-2.5 w-2.5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="m3.5 8.5 3 3 6-6.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : null}
      {badge.label}
    </span>
  );
}

/** Nhãn giải thích vì sao tin được gợi ý: so với tin đang xem (cùng loại phòng / tầm giá / diện tích / phường) */
function suggestedMatchLabels(
  current: SampleRoomListing,
  item: { price?: string | number | null; area?: string | number | null; address?: string | null; roomType?: { name?: string } | null },
): string[] {
  const labels: string[] = [];
  const price = Number(item.price) || 0;
  const area = Number(item.area) || 0;
  const norm = (v?: string | null) => (v ?? '').trim().toLowerCase();
  if (current.roomType && norm(item.roomType?.name) === norm(current.roomType)) labels.push('Cùng loại phòng');
  if (price > 0 && current.price > 0 && Math.abs(price - current.price) / current.price <= 0.15) labels.push('Cùng tầm giá');
  if (area > 0 && current.area > 0 && Math.abs(area - current.area) / current.area <= 0.2) labels.push('Diện tích tương đương');
  if (current.ward && norm(item.address).includes(norm(current.ward))) labels.push('Cùng phường');
  return labels.slice(0, 3);
}

function listingCardMeta(parts: Array<string | false | null | undefined>) {
  return parts.filter((part): part is string => Boolean(part)).join(' · ');
}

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
      <path
        d="M8.2 13.2 15.8 17.3M15.8 6.7 8.2 10.8"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

async function copyDetailLink(listing: SampleRoomListing) {
  const path = buildListingPublicPath({
    slug: listing.slug,
    code: listing.code,
    title: listing.title,
    id: listing.id,
  });
  const url = new URL(path, window.location.origin).toString();

  try {
    await navigator.clipboard.writeText(url);
    return true;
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
      return ok;
    } catch {
      return false;
    }
  }
}

function DetailGallery({ images, title }: { images: string[]; title: string }) {
  const [active, setActive] = useState(0);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const safeIndex = Math.min(active, Math.max(images.length - 1, 0));
  const current = images[safeIndex] ?? images[0];
  const hasMany = images.length > 1;

  const go = (delta: number) => {
    if (!hasMany) return;
    setActive((prev) => {
      const len = images.length;
      return (prev + delta + len) % len;
    });
  };

  const openAt = (index: number) => {
    setActive(index);
    setLightbox(index);
  };

  const lightboxIndex =
    lightbox == null ? null : Math.min(lightbox, Math.max(images.length - 1, 0));

  useEffect(() => {
    if (lightboxIndex == null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightbox(null);
      if (e.key === 'ArrowLeft') {
        setLightbox((prev) => {
          if (prev == null) return 0;
          const next = (prev - 1 + images.length) % images.length;
          setActive(next);
          return next;
        });
      }
      if (e.key === 'ArrowRight') {
        setLightbox((prev) => {
          if (prev == null) return 0;
          const next = (prev + 1) % images.length;
          setActive(next);
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxIndex, images.length]);

  const lightboxUi =
    lightboxIndex != null && images[lightboxIndex] ? (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Xem ảnh lớn"
        className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-4"
        onClick={() => setLightbox(null)}
      >
        <button
          type="button"
          className="absolute top-4 right-4 rounded-full bg-white/15 px-3 py-1.5 text-sm font-semibold text-white hover:bg-white/25"
          onClick={() => setLightbox(null)}
        >
          Đóng
        </button>
        {hasMany ? (
          <button
            type="button"
            aria-label="Ảnh trước"
            className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-2xl text-white hover:bg-white/25 sm:left-6"
            onClick={(e) => {
              e.stopPropagation();
              setLightbox((prev) => {
                if (prev == null) return 0;
                const next = (prev - 1 + images.length) % images.length;
                setActive(next);
                return next;
              });
            }}
          >
            ‹
          </button>
        ) : null}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={images[lightboxIndex]}
          alt={`${title} — ảnh ${lightboxIndex + 1}`}
          className="max-h-[85vh] max-w-[min(96vw,1100px)] rounded-lg object-contain"
          onClick={(e) => e.stopPropagation()}
        />
        {hasMany ? (
          <button
            type="button"
            aria-label="Ảnh sau"
            className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-2xl text-white hover:bg-white/25 sm:right-6"
            onClick={(e) => {
              e.stopPropagation();
              setLightbox((prev) => {
                if (prev == null) return 0;
                const next = (prev + 1) % images.length;
                setActive(next);
                return next;
              });
            }}
          >
            ›
          </button>
        ) : null}
        <span className="absolute bottom-5 left-1/2 -translate-x-1/2 rounded-full bg-black/50 px-3 py-1 text-xs font-semibold text-white">
          {lightboxIndex + 1}/{images.length}
        </span>
      </div>
    ) : null;

  return (
    <div className="min-w-0">
      <div className="relative aspect-[16/10] overflow-hidden bg-slate-200 sm:aspect-[16/9]">
        {current ? (
          <button
            type="button"
            onClick={() => openAt(safeIndex)}
            className="block h-full w-full cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#115E59]"
            aria-label={`Xem ảnh ${safeIndex + 1} lớn hơn`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={current}
              alt={`${title} — ảnh ${safeIndex + 1}`}
              className="h-full w-full object-cover"
            />
          </button>
        ) : (
          <div className="flex h-full w-full items-center justify-center text-sm font-semibold text-slate-400">
            Chưa có ảnh
          </div>
        )}
        <div className="pointer-events-none absolute right-3 bottom-3 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur">
          {safeIndex + 1}/{images.length || 1}
        </div>
        {hasMany ? (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              aria-label="Ảnh trước"
              className="absolute top-1/2 left-2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-lg font-bold text-white backdrop-blur transition hover:bg-black/60"
            >
              ‹
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              aria-label="Ảnh sau"
              className="absolute top-1/2 right-2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-lg font-bold text-white backdrop-blur transition hover:bg-black/60"
            >
              ›
            </button>
          </>
        ) : null}
      </div>
      {hasMany ? (
        <div className="min-w-0 border-t border-slate-100 bg-white p-2 sm:p-3">
          <div className="-mx-0.5 flex max-w-full gap-2 overflow-x-auto overscroll-x-contain px-0.5 pb-1 [scrollbar-width:thin]">
            {images.map((src, index) => (
              <button
                key={`${src}-${index}`}
                type="button"
                onClick={() => setActive(index)}
                className={`relative h-14 w-20 shrink-0 grow-0 overflow-hidden rounded-lg border-2 transition sm:h-16 sm:w-24 ${
                  index === safeIndex
                    ? 'border-[#115E59]'
                    : 'border-transparent opacity-80 hover:opacity-100'
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {lightboxUi}
    </div>
  );
}

function StatCell({
  label,
  value,
  hint,
  title,
}: {
  label: string;
  value: string;
  /** Dòng chữ nhỏ dưới giá trị (vd dài × rộng) */
  hint?: string | null;
  /** Giải thích nhãn viết tắt khi rê chuột (vd DTSD) */
  title?: string;
}) {
  return (
    <div className="min-w-0 px-2.5 first:pl-0 last:pr-0 sm:px-4">
      <dt className="detail-eyebrow truncate">
        {title ? (
          <abbr title={title} className="no-underline">
            {label}
          </abbr>
        ) : (
          label
        )}
      </dt>
      <dd className="mt-0.5 text-base font-bold whitespace-nowrap text-slate-900 tabular-nums">{value}</dd>
      {hint ? <dd className="text-[11px] leading-tight whitespace-nowrap text-slate-500 tabular-nums">{hint}</dd> : null}
    </div>
  );
}

export function RoomListingDetail({
  listing,
  isLoggedIn = false,
  prefetch = null,
  amenityCatalog = null,
}: {
  listing: SampleRoomListing;
  isLoggedIn?: boolean;
  /** Cấu hình tiện ích (admin) — xếp nhóm mục Tiện nghi khi tin có nhiều tiện nghi */
  amenityCatalog?: AmenityCatalog | null;
  /** Dữ liệu chỉ-đọc lấy sẵn trên server — các khối không phải gọi server action khi mở trang */
  prefetch?: ListingDetailPrefetch | null;
}) {
  // Điều kiện thuê: cọc kèm số tiền ước tính khi tin không ghi tiền cọc cụ thể
  // Cọc hiển thị gộp ở ô "Tiền cọc" (depositSummary) — không lặp trong Điều kiện thuê
  const rentalTerms = rentalTermRows(listing, { omitDeposit: true });
  const areaSummary = listingAreaSummary(listing);
  const [nearbyMapPlaces, setNearbyMapPlaces] = useState<NearbyPlaceAroundItem[]>([]);
  const [nearbyRadiusKm, setNearbyRadiusKm] = useState(prefetch?.radiusKm ?? 3);
  const onActiveNearbyPlaces = useCallback((places: NearbyPlaceAroundItem[], radiusKm: number) => {
    setNearbyMapPlaces(places);
    setNearbyRadiusKm(radiusKm);
  }, []);
  const nearbyMapMarkers = useMemo<ListingMapNearbyMarker[]>(
    () =>
      nearbyMapPlaces
        .filter((p) => isValidListingMapCoords(p.lat, p.lng))
        .map((p) => ({
          id: p.id,
          name: p.name,
          lat: p.lat,
          lng: p.lng,
          distanceLabel:
            p.distanceKm < 1
              ? `${Math.round(p.distanceKm * 1000)} m`
              : `${p.distanceKm.toFixed(2)} km`,
        })),
    [nearbyMapPlaces],
  );
  const validity = getListingValidityKind(listing);
  const validityMeta = LISTING_VALIDITY_META[validity];

  // Lưu tin gắn với tài khoản; khách bấm lưu → chuyển tới đăng nhập
  const { favoriteIds: savedIds, toggleFavorite: toggleSaved } = useListingFavorites(isLoggedIn);
  const isFavorite = savedIds.includes(baseListingId(listing));
  const [shareHint, setShareHint] = useState<string | null>(null);
  const [suggested, setSuggested] = useState<SuggestedListingItem[]>([]);
  const [nearbyListings, setNearbyListings] = useState<NearbyListingItem[]>(prefetch?.nearbyListings ?? []);
  const [nearbyListingsPending, setNearbyListingsPending] = useState(false);
  const { track } = useDetailAsyncLoading();
  const { logDetailView, logClick } = useListingDetailAnalytics();

  const seedFilters = useMemo(
    () => ({
      ward: listing.ward || undefined,
      roomTypes: listing.roomType ? [listing.roomType] : undefined,
      priceMin: listing.price ? Math.round(listing.price * 0.75) : undefined,
      priceMax: listing.price ? Math.round(listing.price * 1.35) : undefined,
      areaMin: listing.area ? Math.round(listing.area * 0.8) : undefined,
    }),
    [listing.area, listing.price, listing.roomType, listing.ward],
  );

  useEffect(() => {
    logDetailView(listing.id, seedFilters);
  }, [listing.id, logDetailView, seedFilters]);

  useEffect(() => {
    let cancelled = false;
    const anon = getOrCreateSearchAnonymousId();
    if (!anon) return;
    const timer = window.setTimeout(() => {
      void track(() =>
        getSuggestedListingsAction({
          anonymousId: anon,
          limit: 6,
          excludeListingId: listing.id,
          seedWard: listing.ward,
          seedRoomType: listing.roomType,
          seedPrice: listing.price,
          seedArea: listing.area,
          ...(isValidListingMapCoords(listing.lat, listing.lng)
            ? { seedLat: listing.lat, seedLng: listing.lng }
            : {}),
          favoriteIds: readFavoriteListingIds(),
        }).then((res) => {
          if (!cancelled) setSuggested(res.items);
        }),
      );
    }, 600);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    listing.area,
    listing.id,
    listing.lat,
    listing.lng,
    listing.price,
    listing.roomType,
    listing.ward,
    track,
  ]);

  // Tin gần đây theo bán kính — gồm dữ liệu lấy sẵn; đổi bán kính qua lại không gọi lại API
  const nearbyCacheRef = useRef(
    new Map<string, NearbyListingItem[]>(
      prefetch?.nearbyListings ? [[`${listing.id}:${prefetch.radiusKm}`, prefetch.nearbyListings]] : [],
    ),
  );

  useEffect(() => {
    if (!isValidListingMapCoords(listing.lat, listing.lng)) {
      setNearbyListings([]);
      setNearbyListingsPending(false);
      return;
    }
    const key = `${listing.id}:${nearbyRadiusKm}`;
    const cached = nearbyCacheRef.current.get(key);
    if (cached) {
      setNearbyListings(cached);
      setNearbyListingsPending(false);
      return;
    }
    let cancelled = false;
    setNearbyListingsPending(true);
    void track(async () => {
      try {
        const items = await getNearbyListingsAction({
          lat: listing.lat,
          lng: listing.lng,
          radiusKm: nearbyRadiusKm,
          limit: 6,
          excludeListingId: listing.id,
        });
        nearbyCacheRef.current.set(key, items);
        if (!cancelled) setNearbyListings(items);
      } finally {
        if (!cancelled) setNearbyListingsPending(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [listing.id, listing.lat, listing.lng, nearbyRadiusKm, track]);

  const toggleFavorite = useCallback(() => {
    toggleSaved(baseListingId(listing));
  }, [toggleSaved, listing]);

  const onShare = async () => {
    const ok = await copyDetailLink(listing);
    setShareHint(ok ? 'Đã copy link chi tiết' : 'Không copy được link');
    window.setTimeout(() => setShareHint(null), 1600);
  };

  const placeLine = [listing.ward, listing.district, 'Cần Thơ'].filter(Boolean).join(', ');
  // Tin ẩn vị trí đang chờ tính ghim công khai → không có toạ độ thật để vẽ
  const hasValidCoords = !listing.locationPending && isValidListingMapCoords(listing.lat, listing.lng);
  const locationHidden = (listing.privacyLevel ?? 0) > 0;
  const titleTiming = isListingExpired(listing)
    ? { kind: 'expired' as const, text: 'Tin hết hạn' }
    : { kind: 'updated' as const, text: formatListingUpdatedAgo(listing) || formatListingTitleTiming(listing).text };

  return (
    <div className="min-h-screen bg-[#f4f8f6] text-slate-900">
      <MarketingHeader isLoggedIn={isLoggedIn} currentPath="/tin-dang-tro" />

      <main className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-6">
        <nav className="mb-4 flex min-w-0 items-center gap-1 text-[13px] text-slate-500" aria-label="Breadcrumb">
          <Link href="/tin-dang-tro" className="shrink-0 rounded-md px-1.5 py-1 hover:bg-slate-100 hover:text-slate-800">
            Tin đăng
          </Link>
          <span className="shrink-0 text-slate-300">/</span>
          <span className="min-w-0 truncate px-1 text-slate-700">{listing.title}</span>
        </nav>

        <div className="grid min-w-0 gap-6 lg:grid-cols-[1.6fr_0.85fr]">
          <div className="min-w-0 space-y-5">
            <section className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_2px_14px_rgba(15,23,42,0.04)]">
              <DetailGallery images={listing.images} title={listing.title} />

              <div className="space-y-3 p-4 sm:p-5">
                <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 flex-1 flex-wrap gap-1.5 pt-1.5">
                  <span
                    className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${validityMeta.className}`}
                  >
                    {validityMeta.label}
                  </span>
                  <span className="rounded-full bg-[#F0FDFA] px-2.5 py-1 text-[11px] font-bold text-[#115E59]">
                    {listing.roomType}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                    {posterBadge(listing).label}
                  </span>
                  {listing.verifiedBroker && listing.posterType !== 'moi_gioi' ? (
                    <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                      Đã xác minh
                    </span>
                  ) : null}
                  {listing.locationVerified ? <VerifiedLocationBadge verifiedAt={listing.locationVerifiedAt} /> : null}
                </div>
                  <div className="relative flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => void onShare()}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-[#115E59]"
                      title="Copy link trang chi tiết"
                      aria-label="Copy link trang chi tiết"
                    >
                      <ShareIcon className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={toggleFavorite}
                      className={`inline-flex h-9 w-9 items-center justify-center rounded-full transition ${
                        isFavorite
                          ? 'bg-rose-500 text-white'
                          : 'text-slate-500 hover:bg-slate-100 hover:text-rose-500'
                      }`}
                      title={isFavorite ? 'Bỏ yêu thích' : 'Lưu yêu thích'}
                      aria-label={isFavorite ? 'Bỏ yêu thích' : 'Lưu yêu thích'}
                      aria-pressed={isFavorite}
                    >
                      <HeartIcon filled={isFavorite} className="h-4 w-4" />
                    </button>
                    <ReportListingButton
                      listingId={listing.id}
                      isLoggedIn={isLoggedIn}
                      variant="icon"
                      iconSize="md"
                    />
                    {shareHint ? (
                      <span className="pointer-events-none absolute top-full right-0 z-10 mt-1 whitespace-nowrap rounded bg-slate-800 px-2 py-1 text-[10px] font-semibold text-white shadow">
                        {shareHint}
                      </span>
                    ) : null}
                  </div>
                </div>

                <div>
                  <div className="min-w-0">
                    <h1 className="detail-title">{listing.title}</h1>
                    <div className="mt-2 flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                      <p className="flex min-w-0 flex-1 basis-56 items-start gap-1.5 text-sm text-slate-600">
                        <svg viewBox="0 0 20 20" className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
                          <path d="M10 17.5s5-4.3 5-8.2a5 5 0 1 0-10 0c0 3.9 5 8.2 5 8.2Z" strokeLinejoin="round" />
                          <circle cx="10" cy="9.2" r="1.7" />
                        </svg>
                        <span className="min-w-0">{listing.address}</span>
                      </p>
                      <p
                        className={`shrink-0 pl-[22px] text-[12px] whitespace-nowrap sm:pl-0 sm:pt-0.5 ${titleTiming.kind === 'expired' ? 'text-slate-400' : 'text-slate-500'}`}
                      >
                        {titleTiming.text}
                      </p>
                    </div>
                    {locationHidden ? (
                      <LocationPrivacyNote radiusM={listing.privacyRadiusM} className="mt-2" />
                    ) : null}
                  </div>
                </div>

                {/* Giá là thông tin chính → khối nhấn; diện tích / phòng là phụ */}
                <div className="flex flex-col gap-3 rounded-xl bg-[#F0FDFA] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
                  <div className="min-w-0">
                    <p className="detail-eyebrow text-[#115E59]/70">Giá thuê</p>
                    <p className="mt-1 flex flex-wrap items-baseline gap-x-1.5 font-display leading-tight font-extrabold text-[#0F766E] tabular-nums">
                      {listing.isMultiZone && listing.priceMax != null && listing.priceMax > listing.price ? (
                        <span className="text-[13px] font-medium text-slate-500">Từ</span>
                      ) : null}
                      <span className="text-2xl whitespace-nowrap sm:text-[28px]">{formatVnd(listing.price)}</span>
                      {listing.isMultiZone && listing.priceMax != null && listing.priceMax > listing.price ? (
                        <span className="text-xl whitespace-nowrap sm:text-[22px]">– {formatVnd(listing.priceMax)}</span>
                      ) : null}
                      <span className="text-[13px] font-medium whitespace-nowrap text-slate-500">/tháng</span>
                    </p>
                  </div>
                  <dl className="flex shrink-0 divide-x divide-teal-200/70">
                    {/* Diện tích phòng (kèm dài × rộng) + DTSD; tin không nhập diện tích phòng → chỉ hiện DTSD */}
                    {areaSummary.room ? (
                      <StatCell label="Diện tích" value={areaSummary.room} hint={areaSummary.dimensions} />
                    ) : null}
                    {areaSummary.usable ? (
                      <StatCell
                        label="DTSD"
                        title="Diện tích sử dụng (gồm cả gác lửng nếu có)"
                        value={areaSummary.usable}
                        hint={areaSummary.room ? null : areaSummary.dimensions}
                      />
                    ) : null}
                    {shouldShowBedrooms(listing) ? (
                      <StatCell
                        label="Phòng ngủ"
                        value={listing.bedrooms != null ? String(listing.bedrooms) : '—'}
                      />
                    ) : null}
                    {shouldShowUnitDetails(listing) ? (
                      <StatCell
                        label="WC"
                        value={listing.bathrooms != null ? String(listing.bathrooms) : '—'}
                      />
                    ) : null}
                  </dl>
                </div>
              </div>
            </section>

            {listing.isMultiZone && (listing.zones?.length ?? 0) > 0 ? (
              <ListingZonesSection
                zones={listing.zones!}
                totalRooms={listing.totalRooms}
                vacantRooms={listing.vacantRooms}
              />
            ) : null}

            {/* Chi phí + điều kiện thuê + tiện nghi gộp một thẻ: dòng nhãn — giá trị, không ô trống */}
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_2px_14px_rgba(15,23,42,0.04)] sm:p-5">
              <h2 className="detail-h2">Chi phí &amp; điều kiện thuê</h2>
              <dl className="mt-3 grid grid-cols-1 gap-x-10 sm:grid-cols-2">
                {[
                  ['Tiền cọc', depositSummary(listing, formatVnd)],
                  ['Phí dịch vụ', listing.serviceFee > 0 ? `${formatVnd(listing.serviceFee)}/tháng` : 'Không'],
                  ['Điện', `${formatVnd(listing.electricPrice)}/kWh`],
                  ['Nước', `${formatVnd(listing.waterPrice)}/m³`],
                  ...rentalTerms.map((row) => [row.label, row.value] as [string, string]),
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="flex items-baseline justify-between gap-4 border-b border-slate-100 py-2.5 last:border-b-0 sm:[&:nth-last-child(2):nth-child(odd)]:border-b-0"
                  >
                    <dt className="text-sm text-slate-500">{label}</dt>
                    <dd className="text-right text-sm font-bold text-slate-900 tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
              <ListingAmenities amenities={listing.amenities} catalog={amenityCatalog} embedded />
            </section>

            <ListingVideos videoUrl={listing.videoUrl} reviewLinks={listing.reviewLinks} />

            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_2px_14px_rgba(15,23,42,0.04)] sm:p-5">
              <h2 className="detail-h2">
                Mô tả
              </h2>
              <p className="mt-2.5 text-[15px] leading-7 whitespace-pre-line text-slate-700">
                <ListingRichDescription source={listing.descriptionRich ?? listing.description} />
              </p>
            </section>

            <ListingNearbyAmenities
              lat={listing.lat}
              lng={listing.lng}
              listingId={listing.id}
              fallbackNearby={listing.nearby}
              onActivePlacesChange={onActiveNearbyPlaces}
              initialItems={prefetch?.nearbyPlaces ?? null}
              initialRadiusKm={prefetch?.radiusKm}
            />

            <ListingPriceInsights listing={listing} initial={prefetch?.priceInsights ?? null} />

            {/* Đối tác vận chuyển / sửa chữa / lắp đặt hoạt động tại phường của tin */}
            <ListingServicePartners wardId={listing.wardId} initial={prefetch?.servicePartners ?? null} />
          </div>

          <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
            <ListingContactCard listing={listing} isLoggedIn={isLoggedIn} />

            {hasValidCoords ? (
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_2px_14px_rgba(15,23,42,0.06)]">
                <div className="border-b border-slate-100 px-4 pt-3 pb-2 sm:px-5">
                  <p className="detail-eyebrow">Vị trí tin đăng</p>
                  <p className="mt-0.5 truncate text-[13px] text-slate-600">{placeLine || listing.address}</p>
                </div>
                <ListingLocationMap
                  lat={listing.lat}
                  lng={listing.lng}
                  title={listing.title}
                  heightClass="h-52 sm:h-56"
                  compact
                  className="px-3 pt-3"
                  nearbyPlaces={nearbyMapMarkers}
                  radiusKm={nearbyRadiusKm}
                />
                {locationHidden ? (
                  // Ghim chỉ là ước tính trên tuyến đường — không đưa toạ độ / chỉ đường để tránh dẫn người thuê sai chỗ
                  <p className="px-4 py-2.5 text-[11px] leading-snug text-slate-500 sm:px-5">
                    Ghim trên bản đồ chỉ là vị trí ước tính trong bán kính khoảng {listing.privacyRadiusM || '—'} m.
                  </p>
                ) : (
                <div className="flex items-center justify-between gap-2 px-4 py-2.5 text-[11px] text-slate-500 sm:px-5">
                  <span>
                    {listing.lat.toFixed(5)}, {listing.lng.toFixed(5)}
                  </span>
                  <a
                    href={`https://www.google.com/maps?q=${listing.lat},${listing.lng}`}
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-[#115E59] hover:underline"
                  >
                    Google Maps
                  </a>
                </div>
                )}
                <Link
                  href={`/maps?id=${encodeURIComponent(listing.id)}`}
                  className="flex items-center gap-3 bg-[#115E59] px-4 py-3.5 text-white transition hover:brightness-110 sm:px-5"
                >
                  <Image
                    src={BRAND_LOGO.iconWhite}
                    alt=""
                    width={BRAND_LOGO_SIZE.icon.width}
                    height={BRAND_LOGO_SIZE.icon.height}
                    className="h-9 w-auto shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold">Xem trên bản đồ {BRAND_NAME}</p>
                    <p className="mt-0.5 truncate text-xs text-white/70">{placeLine}</p>
                  </div>
                  <span className="text-lg text-landifi-yellow" aria-hidden>
                    →
                  </span>
                </Link>
              </div>
            ) : null}
          </aside>
        </div>

        <ListingKeywords listing={listing} />

        {hasValidCoords && (nearbyListingsPending || nearbyListings.length > 0) ? (
          <section className="mt-10">
            <div className="mb-1">
              <p className="text-[11px] font-semibold tracking-wide text-[#115E59] uppercase">
                Gần vị trí này
              </p>
              <h2 className="detail-h2-lg">
                Tin đăng gần nhất
              </h2>
            </div>
            {nearbyListingsPending && nearbyListings.length === 0 ? (
              <NearbyListingCardsSkeleton count={3} />
            ) : (
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {nearbyListings.map((item) => {
                  const cover = item.coverImage || null;
                  const vacancy = vacancyLabel(item);
                  const showPriceRange =
                    item.isMultiZone && item.priceMax != null && item.priceMax > item.price;
                  return (
                    <Link
                      key={item.id}
                      href={buildListingPublicPath({
                        slug: item.slug ?? undefined,
                        code: item.code ?? undefined,
                        title: item.title,
                        id: item.id,
                      })}
                      onClick={() => logClick(item.id)}
                      className={`overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:border-[#0F766E]/35 hover:shadow-md ${
                        item.isExpired || item.isFull ? 'opacity-75' : ''
                      }`}
                    >
                      <div className="relative h-36 bg-slate-200">
                        {cover ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={cover} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-xs font-semibold text-slate-400">
                            Chưa có ảnh
                          </div>
                        )}
                        <div className="absolute left-2 top-2 flex flex-wrap gap-1">
                          {item.isExpired ? null : <CardNewBadge postedAt={item.postedAt} />}
                          {item.isExpired || vacancy ? (
                            <>
                            {item.isExpired ? (
                              <span className="rounded-full bg-slate-700 px-2 py-0.5 text-[10px] font-bold text-white">
                                Hết hạn
                              </span>
                            ) : null}
                            {vacancy ? (
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold text-white ${
                                  item.isFull ? 'bg-slate-700' : 'bg-emerald-500'
                                }`}
                              >
                                {vacancy}
                              </span>
                            ) : null}
                            </>
                          ) : null}
                        </div>
                        {item.distanceKm > 0 ? (
                          <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur">
                            <svg viewBox="0 0 20 20" className="h-2.5 w-2.5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                              <path d="M10 17.5s5-4.3 5-8.2a5 5 0 1 0-10 0c0 3.9 5 8.2 5 8.2Z" strokeLinejoin="round" />
                            </svg>
                            Cách {formatDistanceKm(item.distanceKm)}
                          </span>
                        ) : null}
                      </div>
                      <div className="p-3">
                        <CardPosterBadge posterType={item.posterType} isVerified={item.isVerified} />
                        <p className="mt-1.5 line-clamp-2 text-sm font-semibold text-slate-900">{item.title}</p>
                        <p className="mt-1 text-sm font-bold text-[#115E59]">
                          {showPriceRange ? <span className="text-xs font-medium text-slate-500">Từ </span> : null}
                          {formatVnd(item.price)}
                          {showPriceRange ? ` – ${formatVnd(item.priceMax!)}` : null}/tháng
                        </p>
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          {listingCardMeta([
                            item.area > 0 ? `${item.area} m²` : null,
                            item.roomType || item.address || '—',
                            formatListingPostedAgo(item) || null,
                          ])}
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        ) : null}

        {suggested.length ? (
          <section className="mt-10">
            <div className="mb-1">
              <p className="text-[11px] font-semibold tracking-wide text-[#115E59] uppercase">
                Gợi ý cho bạn
              </p>
              <h2 className="detail-h2-lg">
                Tin phù hợp với tin đang xem
              </h2>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {suggested.map((item) => {
                const price = Number(item.price) || 0;
                const area = Number(item.area) || 0;
                const cover = item.coverImage || null;
                const matchLabels = suggestedMatchLabels(listing, item);
                return (
                  <Link
                    key={item.id}
                    href={buildListingPublicPath({
                      slug: item.slug,
                      code: item.code,
                      title: item.title,
                      id: item.id,
                    })}
                    onClick={() => logClick(item.id)}
                    className="overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:border-[#0F766E]/35 hover:shadow-md"
                  >
                    <div className="relative h-36 bg-slate-200">
                      {cover ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={cover} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-xs font-semibold text-slate-400">
                          Chưa có ảnh
                        </div>
                      )}
                      {item.isExpired ? (
                        <span className="absolute left-2 top-2 rounded-full bg-slate-700 px-2 py-0.5 text-[10px] font-bold text-white">
                          Hết hạn
                        </span>
                      ) : (
                        <span className="absolute left-2 top-2 flex gap-1">
                          <CardNewBadge postedAt={item.postedAt} />
                        </span>
                      )}
                    </div>
                    <div className="p-3">
                      <CardPosterBadge posterType={item.posterType} isVerified={item.isVerified} />
                      <p className="mt-1.5 line-clamp-2 text-sm font-semibold text-slate-900">{item.title}</p>
                      <p className="mt-1 text-sm font-bold text-[#115E59]">
                        {formatVnd(price)}/tháng
                      </p>
                      <p className="mt-0.5 truncate text-xs text-slate-500">
                        {listingCardMeta([
                          area > 0 ? `${area} m²` : null,
                          item.roomType?.name || item.address || '—',
                          formatListingPostedAgo(item) || null,
                        ])}
                      </p>
                      {matchLabels.length > 0 ? (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {matchLabels.map((label) => (
                            <span
                              key={label}
                              className="rounded-full border border-[#0F766E]/20 bg-[#F0FDFA] px-2 py-0.5 text-[10px] font-semibold text-[#115E59]"
                            >
                              {label}
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        ) : null}
      </main>

      <SiteFooterConnected note="Chi tiết tin đăng phòng trọ tại Cần Thơ." />
    </div>
  );
}
