'use client';

import Link from 'next/link';
import { useState } from 'react';

import { ListingCardThumbnails } from '@/components/listings/ListingCardThumbnails';
import { ReportListingButton } from '@/components/listings/ReportListingButton';
import { buildListingPublicPath } from '@/lib/listing-slug';
import { baseListingId, vacancyLabel } from '@/lib/listing-zones';
import { depositSummary } from '@/lib/rental-terms';
import { posterBadge } from '@/lib/poster-badge';
import { formatVnd, type SampleRoomListing } from '@/lib/sample-room-listings';
import {
  formatListingTitleTiming,
  getListingValidityKind,
  isNewlyBuiltListing,
  isPassRoomListing,
  isSharedRoomListing,
  LISTING_VALIDITY_META,
  SPECIAL_AMENITIES,
  SPECIAL_AMENITY_NEWLY_BUILT,
  SPECIAL_AMENITY_PASS,
  SPECIAL_AMENITY_SHARED,
} from '@/lib/user-listings';
import { VerifiedLocationBadge } from '@/components/listings/VerifiedLocationBadge';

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

async function copyListingDetailLink(listing: SampleRoomListing) {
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

function ListingSpecialBadges({ listing }: { listing: SampleRoomListing }) {
  const badges: { key: string; label: string; className: string }[] = [];
  if (isNewlyBuiltListing(listing)) {
    badges.push({
      key: 'new',
      label: SPECIAL_AMENITY_NEWLY_BUILT,
      className: 'border border-amber-300 bg-amber-400 text-amber-950',
    });
  }
  if (isSharedRoomListing(listing)) {
    badges.push({
      key: 'shared',
      label: SPECIAL_AMENITY_SHARED,
      className: 'border border-teal-200 bg-teal-50 text-teal-800',
    });
  }
  if (isPassRoomListing(listing)) {
    badges.push({
      key: 'pass',
      label: SPECIAL_AMENITY_PASS,
      className: 'border border-violet-200 bg-violet-50 text-violet-800',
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

export function ListingBrowseCard({
  listing,
  isFavorite,
  isLoggedIn = false,
  isSuggested = false,
  specialLabelSet,
  onToggleFavorite,
  onOpen,
  hidePosterBadge = false,
}: {
  listing: SampleRoomListing;
  isFavorite: boolean;
  isLoggedIn?: boolean;
  isSuggested?: boolean;
  specialLabelSet?: Set<string>;
  onToggleFavorite: () => void;
  onOpen?: () => void;
  /** Ẩn nhãn người đăng (Môi giới / Chủ nhà / Khách lẻ) — dùng trên trang hồ sơ của chính người đăng */
  hidePosterBadge?: boolean;
}) {
  const imageCount = listing.images.filter((src) => src?.trim()).length;
  const basePath = buildListingPublicPath({
    slug: listing.slug,
    code: listing.code,
    title: listing.title,
    id: baseListingId(listing),
  });
  // Mục hiển thị theo khu → mở chi tiết đúng khu
  const href = listing.zoneCode ? `${basePath}?khu=${encodeURIComponent(listing.zoneCode)}` : basePath;
  const vacancy = vacancyLabel(listing);
  const showPriceRange =
    listing.isMultiZone && listing.priceMax != null && listing.priceMax > listing.price;
  const [shareHint, setShareHint] = useState<string | null>(null);

  const onShare = async () => {
    const ok = await copyListingDetailLink(listing);
    setShareHint(ok ? 'Đã copy link chi tiết' : 'Không copy được link');
    window.setTimeout(() => setShareHint(null), 1600);
  };

  const listingTiming = formatListingTitleTiming(listing);
  const validity = getListingValidityKind(listing);
  const validityMeta = LISTING_VALIDITY_META[validity];
  const isExpired = validity === 'expired' || listing.isFull === true;
  const specials = specialLabelSet ?? new Set(SPECIAL_AMENITIES as readonly string[]);
  const normalAmenities = listing.amenities.filter((item) => !specials.has(item));
  const hasSpecial =
    isNewlyBuiltListing(listing) || isSharedRoomListing(listing) || isPassRoomListing(listing);

  return (
    <article
      className={`group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_2px_12px_rgba(15,23,42,0.04)] transition hover:-translate-y-0.5 hover:border-[#0F766E]/40 hover:shadow-[0_10px_28px_rgba(15,23,42,0.08)] ${
        isExpired ? 'opacity-80' : ''
      }`}
    >
      <Link
        href={href}
        onClick={() => onOpen?.()}
        className={`relative block overflow-hidden bg-slate-200 ${
          imageCount <= 1 ? 'h-40' : 'h-44'
        }`}
      >
        <ListingCardThumbnails images={listing.images} title={listing.title} />
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {isSuggested ? (
            <span className="rounded-full bg-[#115E59] px-2 py-0.5 text-[10px] font-bold text-white shadow-sm">
              Gợi ý
            </span>
          ) : null}
          {validity === 'recent' || validity === 'expired' ? (
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${validityMeta.className}`}
            >
              {validityMeta.label}
            </span>
          ) : null}
          {vacancy ? (
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                listing.isFull ? 'bg-slate-700 text-white' : 'bg-emerald-500 text-white'
              }`}
            >
              {vacancy}
            </span>
          ) : null}
          {listing.isMultiZone && !listing.zoneCode && (listing.zones?.length ?? 0) > 1 ? (
            <span className="rounded-full bg-white/95 px-2 py-0.5 text-[10px] font-bold text-slate-700">
              {listing.zones!.length} khu
            </span>
          ) : null}
          <span className="rounded-full bg-white/95 px-2 py-0.5 text-[10px] font-bold text-[#115E59]">
            {listing.roomType}
          </span>
          {listing.hasVideo ? (
            <span
              className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white shadow-sm"
              title="Tin có video phòng"
            >
              <svg viewBox="0 0 12 12" className="h-2.5 w-2.5" fill="currentColor" aria-hidden>
                <path d="M3 1.8v8.4a.6.6 0 0 0 .9.5l6.6-4.2a.6.6 0 0 0 0-1L3.9 1.3a.6.6 0 0 0-.9.5Z" />
              </svg>
              Video
            </span>
          ) : null}
          {listing.locationVerified ? (
            <VerifiedLocationBadge verifiedAt={listing.locationVerifiedAt} size="xs" tone="overlay" />
          ) : null}
          {hidePosterBadge ? null : (() => {
            const badge = posterBadge(listing);
            return badge.kind === 'broker' || badge.kind === 'brokerPro' ? (
              <span
                title={badge.title}
                className="rounded-full bg-landifi-yellow px-2 py-0.5 text-[10px] font-bold text-landifi-ink"
              >
                {badge.label}
              </span>
            ) : (
              <span
                title={badge.title}
                className="rounded-full bg-black/35 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur"
              >
                {badge.label}
              </span>
            );
          })()}
        </div>
        <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2">
          <p className="text-lg font-bold tabular-nums text-white drop-shadow">
            {showPriceRange ? <span className="text-xs font-medium text-white/85">Từ </span> : null}
            {formatVnd(listing.price)}
            {showPriceRange ? (
              <span className="text-sm font-semibold"> – {formatVnd(listing.priceMax!)}</span>
            ) : null}
            <span className="text-xs font-medium text-white/85">/tháng</span>
          </p>
          <p className="rounded-md bg-white/15 px-2 py-1 text-xs font-semibold text-white backdrop-blur">
            {listing.area} m²
          </p>
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <Link href={href} onClick={() => onOpen?.()} className="min-w-0 flex-1">
            <h2 className="font-display text-[15px] font-bold leading-snug tracking-[-0.01em] text-slate-900 group-hover:text-[#115E59]">
              {listing.title}
            </h2>
          </Link>
          <div className="relative flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              onClick={() => void onShare()}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-[#115E59]"
              title="Copy link trang chi tiết"
              aria-label="Copy link trang chi tiết"
            >
              <ShareIcon className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onToggleFavorite}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition ${
                isFavorite
                  ? 'bg-rose-500 text-white'
                  : 'text-slate-400 hover:bg-slate-100 hover:text-rose-500'
              }`}
              title={isFavorite ? 'Bỏ yêu thích' : 'Lưu yêu thích'}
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
              className="!h-8 !w-8"
            />
            {shareHint ? (
              <span className="pointer-events-none absolute top-full right-0 z-10 mt-1 whitespace-nowrap rounded bg-slate-800 px-1.5 py-0.5 text-[9px] font-semibold text-white shadow">
                {shareHint}
              </span>
            ) : null}
          </div>
        </div>

        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-500">{listing.address}</p>
        <p
          className={`mt-1 text-[11px] font-medium ${
            listingTiming.kind === 'expired' ? 'font-semibold text-slate-600' : 'text-slate-500'
          }`}
        >
          {listingTiming.text}
        </p>

        {hasSpecial || normalAmenities.length > 0 ? (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <ListingSpecialBadges listing={listing} />
            {normalAmenities.slice(0, 3).map((item) => (
              <span
                key={item}
                className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600"
              >
                {item}
              </span>
            ))}
            {normalAmenities.length > 3 ? (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                +{normalAmenities.length - 3}
              </span>
            ) : null}
          </div>
        ) : null}

        <dl className="mt-3 grid grid-cols-2 gap-x-2 gap-y-1 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
          <div>
            Cọc <span className="font-semibold text-slate-700">{depositSummary(listing, formatVnd, { short: true })}</span>
          </div>
          <div>
            Điện{' '}
            <span className="font-semibold text-slate-700">
              {formatVnd(listing.electricPrice)}
              <span className="font-normal text-slate-400">/kWh</span>
            </span>
          </div>
          <div>
            Nước{' '}
            <span className="font-semibold text-slate-700">
              {formatVnd(listing.waterPrice)}
              <span className="font-normal text-slate-400">/m³</span>
            </span>
          </div>
          <div>
            DV <span className="font-semibold text-slate-700">{formatVnd(listing.serviceFee)}</span>
          </div>
        </dl>

        <div className="mt-4 flex gap-2">
          <Link
            href={href}
            className="inline-flex flex-1 items-center justify-center rounded-lg bg-[#115E59] px-3 py-2 text-xs font-semibold text-white transition hover:brightness-110"
          >
            Xem chi tiết
          </Link>
          <Link
            href={`/maps?id=${encodeURIComponent(listing.id)}`}
            className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Bản đồ
          </Link>
        </div>
      </div>
    </article>
  );
}
