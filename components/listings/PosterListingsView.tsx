'use client';

import dynamic from 'next/dynamic';
import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { ListingBrowseCard } from '@/components/listings/ListingBrowseCard';
import {
  POSTER_TYPE_LABEL,
  type SampleRoomListing,
} from '@/lib/sample-room-listings';
import { buildPosterPublicPath } from '@/lib/poster-public-path';
import { SPECIAL_AMENITIES } from '@/lib/user-listings';
import type { MapNearbyPlace } from '@/lib/map-nearby-places';
import { SiteFooterConnected } from '@/components/layout/SiteFooterConnected';
import { MARKETING_NAV_LINKS as NAV_LINKS } from '@/lib/marketing-nav';
import { NavDropdown } from '@/components/layout/NavDropdown';
import { BRAND_LOGO, BRAND_LOGO_SIZE, BRAND_NAME } from '@/lib/brand';

const RoomListingsMap = dynamic(
  () => import('@/components/maps/RoomListingsMap').then((mod) => mod.RoomListingsMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex min-h-[100svh] items-center justify-center bg-[#f4f8f6] text-sm font-medium text-slate-600">
        Đang tải bản đồ…
      </div>
    ),
  },
);

const FAVORITES_STORAGE_KEY = 'landifi-map-favorites';

function initialsFromName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase();
}

function viewToggleClass(active: boolean) {
  return active
    ? 'bg-[#115E59] text-white shadow-sm'
    : 'border border-slate-200 bg-white text-slate-700 hover:border-[#115E59]/35 hover:text-[#115E59]';
}

export function PosterListingsView({
  posterName,
  posterType,
  avatarUrl,
  publicCode,
  userKey,
  accountId,
  listings,
  total,
  isLoggedIn = false,
  utilities = [],
  amenityFilterGroups,
  specialAmenityLabels,
}: {
  posterName: string;
  posterType?: SampleRoomListing['posterType'];
  avatarUrl?: string | null;
  publicCode?: string | null;
  userKey: string;
  accountId: number;
  listings: SampleRoomListing[];
  total: number;
  isLoggedIn?: boolean;
  utilities?: MapNearbyPlace[];
  amenityFilterGroups?: Array<{ id: string; label: string; items: string[] }>;
  specialAmenityLabels?: string[];
}) {
  const searchParams = useSearchParams();
  const view = searchParams.get('view') === 'map' ? 'map' : 'list';
  const posterHref = buildPosterPublicPath({ publicCode, accountId: userKey || accountId });
  const listHref = posterHref;
  const mapHref = `${posterHref}?view=map`;
  const mapListings = listings.filter(
    (item) => Number.isFinite(item.lat) && Number.isFinite(item.lng),
  );
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [favoritesReady, setFavoritesReady] = useState(false);

  const specialLabelSet = useMemo(
    () => new Set(specialAmenityLabels ?? SPECIAL_AMENITIES),
    [specialAmenityLabels],
  );

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(FAVORITES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setFavoriteIds(parsed.filter((id) => typeof id === 'string'));
        }
      }
    } catch {
      // ignore
    } finally {
      setFavoritesReady(true);
    }
  }, []);

  useEffect(() => {
    if (!favoritesReady) return;
    try {
      window.localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favoriteIds));
    } catch {
      // ignore
    }
  }, [favoriteIds, favoritesReady]);

  const toggleFavorite = useCallback((listingId: string) => {
    setFavoriteIds((prev) =>
      prev.includes(listingId) ? prev.filter((id) => id !== listingId) : [...prev, listingId],
    );
  }, []);

  if (view === 'map') {
    if (!mapListings.length) {
      return (
        <div className="flex min-h-[100svh] flex-col items-center justify-center bg-[#f4f8f6] px-4 text-center">
          <p className="font-display text-lg font-bold text-slate-800">Chưa có tin có vị trí trên bản đồ</p>
          <p className="mt-1 max-w-sm text-sm text-slate-500">
            Các tin của {posterName} chưa có tọa độ hoặc chưa được hiển thị công khai.
          </p>
          <Link
            href={listHref}
            className="mt-4 inline-flex rounded-xl bg-[#115E59] px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110"
          >
            ← Danh sách tin
          </Link>
        </div>
      );
    }

    return (
      <RoomListingsMap
        listings={mapListings}
        isLoggedIn={isLoggedIn}
        utilities={utilities}
        amenityFilterGroups={amenityFilterGroups}
        specialAmenityLabels={specialAmenityLabels}
        posterScope={{
          name: posterName,
          publicCode,
          listHref,
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#f4f7f6] text-slate-900">
      <header className="relative z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" className="shrink-0" aria-label="Trang chủ">
            <Image
              src={BRAND_LOGO.horizontal}
              alt={BRAND_NAME}
              width={BRAND_LOGO_SIZE.horizontal.width}
              height={BRAND_LOGO_SIZE.horizontal.height}
              className="h-10 w-auto max-w-full sm:h-12 lg:h-14"
              priority
            />
          </Link>
          <nav className="hidden items-center gap-1 sm:flex">
            {NAV_LINKS.map((link) =>
              link.children ? (
                <NavDropdown
                  key={link.href}
                  link={link}
                  className="rounded-lg py-1.5 pl-2.5 pr-1 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                />
              ) : (
                <Link
                  key={link.href}
                  href={link.href}
                  className="rounded-lg px-2.5 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                >
                  {link.label}
                </Link>
              ),
            )}
          </nav>
          <Link
            href="/tin-dang-tro"
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-semibold text-slate-700 transition hover:border-[#115E59]/40 hover:text-[#115E59]"
          >
            ← Tất cả tin
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_2px_14px_rgba(15,23,42,0.04)]">
          <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-full border border-slate-200 bg-[#115E59]">
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              <span className="flex h-full w-full items-center justify-center text-lg font-bold text-white">
                {initialsFromName(posterName)}
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
              Người đăng
            </p>
            <h1 className="mt-0.5 truncate font-display text-2xl font-bold tracking-[-0.02em] text-slate-900">
              {posterName}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {posterType ? POSTER_TYPE_LABEL[posterType] : 'Chủ tin'}
              <span className="mx-1.5 text-slate-300">·</span>
              <span className="font-semibold text-[#115E59]">{total}</span> tin đang hiển thị
            </p>
            {publicCode ? (
              <p className="mt-1.5 font-mono text-[11px] tracking-wide text-slate-500">
                Mã định danh: <span className="font-semibold text-slate-700">{publicCode}</span>
              </p>
            ) : null}
          </div>
          {mapListings.length > 0 ? (
            <div className="flex w-full shrink-0 flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
              <div className="inline-flex rounded-xl bg-slate-100 p-1">
                <Link
                  href={listHref}
                  className={`inline-flex h-9 items-center rounded-lg px-3.5 text-sm font-semibold transition ${viewToggleClass(true)}`}
                >
                  Danh sách
                </Link>
                <Link
                  href={mapHref}
                  className={`inline-flex h-9 items-center rounded-lg px-3.5 text-sm font-semibold transition ${viewToggleClass(false)}`}
                >
                  Bản đồ
                </Link>
              </div>
            </div>
          ) : null}
        </div>

        {listings.length ? (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {listings.map((item) => (
              <ListingBrowseCard
                key={item.id}
                listing={item}
                isFavorite={favoriteIds.includes(item.id)}
                isLoggedIn={isLoggedIn}
                specialLabelSet={specialLabelSet}
                onToggleFavorite={() => toggleFavorite(item.id)}
              />
            ))}
          </div>
        ) : (
          <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-14 text-center">
            <p className="font-display text-lg font-bold text-slate-800">Chưa có tin đang hiển thị</p>
            <p className="mt-1 text-sm text-slate-500">Người này hiện không có tin đăng công khai.</p>
            <Link
              href="/tin-dang-tro"
              className="mt-4 inline-flex rounded-xl bg-[#115E59] px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110"
            >
              Xem tin khác
            </Link>
          </div>
        )}
      </main>

      <SiteFooterConnected note="Danh sách tin đăng theo người đăng trên LANDIFI." />
    </div>
  );
}
