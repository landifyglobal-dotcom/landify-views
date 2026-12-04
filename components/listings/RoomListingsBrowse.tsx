'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useBrowseScrollRestore } from './useBrowseScrollRestore';

import {
  formatVnd,
  type SampleRoomListing,
} from '@/lib/sample-room-listings';
import type { CanThoWardListItem } from '@/lib/cantho-wards-geo-shared';
import { buildWardFullName } from '@/lib/can-tho-admin-units';
import {
  AMENITY_GROUPS,
  SPECIAL_AMENITIES,
  compareExpiredLast,
} from '@/lib/user-listings';
import {
  baseListingId,
  expandListingsByZone,
  type ListingZoneItem,
} from '@/lib/listing-zones';
import { BRAND_LOGO, BRAND_LOGO_SIZE, BRAND_NAME } from '@/lib/brand';

/** auto = theo thiết lập của từng tin; point / zone = người xem chọn */
type ListingViewMode = 'auto' | 'point' | 'zone';
const VIEW_MODE_STORAGE_KEY = 'landifi-listing-view-mode';
import { SiteFooterConnected } from '@/components/layout/SiteFooterConnected';
import { MARKETING_NAV_LINKS as BROWSE_NAV_LINKS } from '@/lib/marketing-nav';
import { NavDropdown } from '@/components/layout/NavDropdown';
import { ListingBrowseCard } from '@/components/listings/ListingBrowseCard';
import { AmenityGroupIcon, AmenityIcon, FilterIcon, FilterLabel, RoomTypeIcon } from '@/components/icons/FilterIcons';
import { PostListingButton } from '@/components/marketing/PostListingButton';
import { useSearchAnalyticsLogger, getOrCreateSearchAnonymousId } from '@/lib/search-analytics-client';
import {
  getSuggestedListingsAction,
  type SuggestedListingItem,
} from '@/app/actions/search-analytics.actions';
import {
  asServiceFeeFilter,
  asStringArray,
  clearLastPriceRange,
  loadBrowseSearchState,
  loadLastPriceRange,
  saveBrowseSearchState,
  saveLastPriceRange,
  type PersistedBrowseSearch,
} from '@/lib/search-ui-storage';
import type { BrowseUrlQuery } from '@/lib/listing-keywords';

type SortKey = 'newest' | 'price_asc' | 'price_desc' | 'area_desc';

/** Mặc định không lọc giá: từ 0, không giới hạn trên */
const DEFAULT_PRICE_MIN = 0;
const PRICE_UNBOUNDED = Number.MAX_SAFE_INTEGER;
const DEFAULT_PRICE_MAX = PRICE_UNBOUNDED;
/** Mặc định cũ (1–2tr) còn trong sessionStorage — coi như chưa chọn giá */
const LEGACY_DEFAULT_PRICE = { min: 1_000_000, max: 2_000_000 };
const PRICE_STEP = 100_000;
/** Thanh kéo giá cố định 500.000 – 15.000.000: mút trái = không giới hạn dưới, mút phải = "15 tr+" */
const PRICE_SLIDER_MIN = 500_000;
const PRICE_SLIDER_MAX = 15_000_000;

/** Đưa khoảng giá (kể cả đã lưu từ phiên trước) về thang trượt cố định. */
function normalizeSliderPrice(min: number, max: number) {
  const lo = min > PRICE_SLIDER_MIN ? Math.min(min, PRICE_SLIDER_MAX - PRICE_STEP) : DEFAULT_PRICE_MIN;
  const hi = max < PRICE_SLIDER_MAX ? Math.max(max, (lo || PRICE_SLIDER_MIN) + PRICE_STEP) : PRICE_UNBOUNDED;
  return { min: lo, max: hi };
}

/** Vị trí % trên thanh trượt (giá ngoài thang dồn về 2 mút). */
function sliderPct(value: number) {
  const v = Math.min(Math.max(value, PRICE_SLIDER_MIN), PRICE_SLIDER_MAX);
  return ((v - PRICE_SLIDER_MIN) / (PRICE_SLIDER_MAX - PRICE_SLIDER_MIN)) * 100;
}
const LISTINGS_PAGE_SIZE = 6;
const FAVORITES_STORAGE_KEY = 'landifi-map-favorites';

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function resolveSuggestedListing(
  item: SuggestedListingItem,
  listings: SampleRoomListing[],
): SampleRoomListing | null {
  const found = listings.find((row) => String(row.id) === String(item.id));
  if (found) return found;
  if (!item.title?.trim()) return null;
  const cover = item.coverImage?.trim();
  return {
    id: String(item.id),
    code: item.code,
    slug: item.slug,
    title: item.title,
    price: Number(item.price) || 0,
    area: Number(item.area) || 0,
    roomType: item.roomType?.name || 'Phòng trọ',
    ward: '—',
    district: 'Cần Thơ',
    address: item.address || '—',
    lat: 0,
    lng: 0,
    amenities: [],
    deposit: 0,
    electricPrice: 0,
    waterPrice: 0,
    serviceFee: 0,
    posterType: 'chu_nha',
    description: '',
    images: cover ? [cover] : [],
    postedAt: item.postedAt || '',
    expiresAt: '',
    contactName: '—',
    contactPhone: '—',
    nearby: [],
  };
}

export function RoomListingsBrowse({
  listings = [],
  isLoggedIn = false,
  amenityFilterGroups,
  specialAmenityLabels,
  urlQuery = null,
}: {
  listings?: SampleRoomListing[];
  /** Bộ lọc từ URL (?phuong=…&loai=…&gia=…) — vd bấm từ khoá ở trang chi tiết tin; có thì thay bộ lọc đã lưu */
  urlQuery?: BrowseUrlQuery | null;
  isLoggedIn?: boolean;
  /** Từ admin amenity-catalog — nếu thiếu fallback hardcode */
  amenityFilterGroups?: Array<{ id: string; label: string; items: string[] }>;
  specialAmenityLabels?: string[];
}) {
  const ROOM_TYPES = useMemo(
    () => Array.from(new Set(listings.map((x) => x.roomType))).sort(),
    [listings],
  );

  const [wardOptions, setWardOptions] = useState<CanThoWardListItem[]>([]);

  useEffect(() => {
    let cancelled = false;
    void fetch('/api/geo/wards/list')
      .then((res) => (res.ok ? res.json() : Promise.reject(res.status)))
      .then((data: { items?: CanThoWardListItem[] }) => {
        if (cancelled) return;
        setWardOptions(Array.isArray(data.items) ? data.items : []);
      })
      .catch(() => {
        if (!cancelled) setWardOptions([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const WARDS = useMemo(() => {
    if (wardOptions.length > 0) {
      return wardOptions.map((w) => ({
        value: w.name,
        label: w.fullName || buildWardFullName(w.name, w.type) || w.name,
      }));
    }
    const fromListings = Array.from(
      new Set(listings.map((l) => l.ward).filter(Boolean)),
    ).sort((a, b) => a.localeCompare(b, 'vi'));
    return fromListings.map((name) => ({ value: name, label: name }));
  }, [wardOptions, listings]);

  const catalogSpecialLabels = useMemo(() => {
    if (specialAmenityLabels && specialAmenityLabels.length > 0) {
      return specialAmenityLabels;
    }
    return [...SPECIAL_AMENITIES] as string[];
  }, [specialAmenityLabels]);

  const specialLabelSet = useMemo(
    () => new Set(catalogSpecialLabels),
    [catalogSpecialLabels],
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
    const extras = Array.from(new Set(listings.flatMap((x) => x.amenities)))
      .filter((a) => a && !known.has(a))
      .sort((a, b) => a.localeCompare(b, 'vi'));

    return [
      ...base,
      ...(extras.length
        ? [{ id: 'other', label: 'Khác trên tin đăng', items: extras }]
        : []),
    ];
  }, [amenityFilterGroups, listings]);

  // Link có tham số lọc → bắt đầu từ đúng bộ lọc đó (giữ cách sắp xếp đã chọn); không có → trạng thái đã lưu của tab
  const persistedBrowse = useMemo((): PersistedBrowseSearch | null => {
    const saved = loadBrowseSearchState();
    if (!urlQuery) return saved;
    return {
      v: 1,
      keyword: urlQuery.q ?? '',
      draftKeyword: urlQuery.q ?? '',
      ward: urlQuery.ward ?? 'all',
      roomTypes: urlQuery.roomTypes ?? [],
      priceMin: urlQuery.priceMin ?? DEFAULT_PRICE_MIN,
      priceMax: urlQuery.priceMax ?? PRICE_UNBOUNDED,
      areaMin: urlQuery.areaMin ?? 0,
      amenities: urlQuery.amenities ?? [],
      serviceFeeFilter: 'all',
      videoOnly: Boolean(urlQuery.video),
      sortKey: saved?.sortKey ?? 'newest',
      showAdvanced: Boolean(urlQuery.amenities?.length),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ đọc lúc vào trang
  }, []);
  // Khoảng giá ban đầu: trạng thái tab hiện tại → khoảng giá tìm gần nhất → không lọc
  const initialPrice = useMemo(() => {
    const pMin = persistedBrowse?.priceMin;
    const pMax = persistedBrowse?.priceMax;
    const hasPersisted =
      typeof pMin === 'number' &&
      Number.isFinite(pMin) &&
      typeof pMax === 'number' &&
      Number.isFinite(pMax) &&
      !(pMin === LEGACY_DEFAULT_PRICE.min && pMax === LEGACY_DEFAULT_PRICE.max);
    if (hasPersisted) return normalizeSliderPrice(pMin, pMax);
    const last = loadLastPriceRange();
    if (last) return normalizeSliderPrice(last.priceMin, last.priceMax ?? PRICE_UNBOUNDED);
    return { min: DEFAULT_PRICE_MIN, max: DEFAULT_PRICE_MAX };
  }, [persistedBrowse]);

  const [keyword, setKeyword] = useState(() =>
    typeof persistedBrowse?.keyword === 'string' ? persistedBrowse.keyword : '',
  );
  const [ward, setWard] = useState(() =>
    typeof persistedBrowse?.ward === 'string' && persistedBrowse.ward
      ? persistedBrowse.ward
      : 'all',
  );
  const [selectedRoomTypes, setSelectedRoomTypes] = useState<string[]>(() =>
    asStringArray(persistedBrowse?.roomTypes),
  );
  const [priceMin, setPriceMin] = useState(() => initialPrice.min);
  const [priceMax, setPriceMax] = useState(() => initialPrice.max);
  const [areaMin, setAreaMin] = useState(() =>
    typeof persistedBrowse?.areaMin === 'number' && Number.isFinite(persistedBrowse.areaMin)
      ? persistedBrowse.areaMin
      : 0,
  );
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>(() =>
    asStringArray(persistedBrowse?.amenities),
  );
  const [serviceFeeFilter, setServiceFeeFilter] = useState<'all' | 'yes' | 'no'>(() =>
    asServiceFeeFilter(persistedBrowse?.serviceFeeFilter),
  );
  const [videoOnly, setVideoOnly] = useState(() => persistedBrowse?.videoOnly === true);
  const [showAdvanced, setShowAdvanced] = useState(() => Boolean(persistedBrowse?.showAdvanced));
  const [showPricePanel, setShowPricePanel] = useState(false);
  const [showRoomTypeSelect, setShowRoomTypeSelect] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>(() => {
    const raw = persistedBrowse?.sortKey;
    if (
      raw === 'newest' ||
      raw === 'price_asc' ||
      raw === 'price_desc' ||
      raw === 'area_desc'
    ) {
      return raw;
    }
    return 'newest';
  });
  const [draftKeyword, setDraftKeyword] = useState(() =>
    typeof persistedBrowse?.draftKeyword === 'string'
      ? persistedBrowse.draftKeyword
      : typeof persistedBrowse?.keyword === 'string'
        ? persistedBrowse.keyword
        : '',
  );
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [favoritesReady, setFavoritesReady] = useState(false);
  const roomTypeSelectRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showRoomTypeSelect) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!roomTypeSelectRef.current?.contains(event.target as Node)) {
        setShowRoomTypeSelect(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowRoomTypeSelect(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [showRoomTypeSelect]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(FAVORITES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          setFavoriteIds(parsed.filter((id): id is string => typeof id === 'string'));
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

  const toggleFavorite = useCallback((id: string) => {
    setFavoriteIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }, []);

  const priceMaxUnbounded = priceMax >= PRICE_UNBOUNDED;
  const priceLabel =
    priceMin <= 0 && priceMaxUnbounded
      ? 'Tất cả mức giá'
      : priceMaxUnbounded
        ? `Từ ${formatVnd(priceMin)}`
        : priceMin <= 0
          ? `Đến ${formatVnd(priceMax)}`
          : `${formatVnd(priceMin)} — ${formatVnd(priceMax)}`;
  const priceIsFiltered =
    priceMin !== DEFAULT_PRICE_MIN || priceMax !== DEFAULT_PRICE_MAX;
  const roomTypeSelectLabel =
    selectedRoomTypes.length === 0
      ? 'Tất cả'
      : selectedRoomTypes.length === 1
        ? selectedRoomTypes[0]
        : `${selectedRoomTypes.length} loại`;

  const advancedActiveCount =
    selectedAmenities.length + (serviceFeeFilter !== 'all' ? 1 : 0);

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

  const applySearch = (event: FormEvent) => {
    event.preventDefault();
    setKeyword(draftKeyword);
  };

  const resetFilters = () => {
    setDraftKeyword('');
    setKeyword('');
    setWard('all');
    setSelectedRoomTypes([]);
    setPriceMin(DEFAULT_PRICE_MIN);
    setPriceMax(DEFAULT_PRICE_MAX);
    clearLastPriceRange();
    setAreaMin(0);
    setSelectedAmenities([]);
    setServiceFeeFilter('all');
    setVideoOnly(false);
    setShowPricePanel(false);
    setShowRoomTypeSelect(false);
    setSortKey('newest');
  };

  // Lưu khoảng giá tìm gần nhất (localStorage) mỗi khi người dùng đổi giá
  const priceTouchedRef = useRef(false);
  useEffect(() => {
    if (!priceTouchedRef.current) {
      priceTouchedRef.current = true; // bỏ qua lần render đầu (giá khôi phục, không phải thao tác)
      return;
    }
    if (priceMin <= DEFAULT_PRICE_MIN && priceMax >= PRICE_UNBOUNDED) {
      clearLastPriceRange();
      return;
    }
    const timer = window.setTimeout(() => {
      saveLastPriceRange({
        priceMin,
        priceMax: priceMax >= PRICE_UNBOUNDED ? null : priceMax,
      });
    }, 400);
    return () => window.clearTimeout(timer);
  }, [priceMin, priceMax]);

  useEffect(() => {
    saveBrowseSearchState({
      v: 1,
      keyword,
      draftKeyword,
      ward,
      roomTypes: selectedRoomTypes,
      priceMin,
      priceMax,
      areaMin,
      amenities: selectedAmenities,
      serviceFeeFilter,
      videoOnly,
      sortKey,
      showAdvanced,
    });
  }, [
    areaMin,
    draftKeyword,
    keyword,
    priceMax,
    priceMin,
    selectedAmenities,
    selectedRoomTypes,
    serviceFeeFilter,
    showAdvanced,
    sortKey,
    videoOnly,
    ward,
  ]);

  // Hiển thị theo điểm / theo khu (người xem chọn; "auto" = theo thiết lập của người đăng)
  const [viewMode, setViewMode] = useState<ListingViewMode>('auto');
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(VIEW_MODE_STORAGE_KEY);
      if (saved === 'point' || saved === 'zone' || saved === 'auto') setViewMode(saved);
    } catch {
      // ignore
    }
  }, []);
  const changeViewMode = (mode: ListingViewMode) => {
    setViewMode(mode);
    try {
      window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, mode);
    } catch {
      // ignore
    }
  };
  const hasMultiZone = useMemo(() => listings.some((l) => l.isMultiZone && (l.zones?.length ?? 0) > 0), [listings]);
  const viewListings = useMemo(
    () =>
      listings.flatMap((l) =>
        viewMode === 'zone' || (viewMode === 'auto' && l.displayMode === 'zone')
          ? expandListingsByZone([l])
          : [l],
      ),
    [listings, viewMode],
  );

  const filtered = useMemo(() => {
    const q = normalizeText(keyword);
    // Cơ sở nhiều khu hiển thị theo điểm: khớp nếu có ít nhất 1 khu khớp điều kiện
    const zonesOf = (item: (typeof viewListings)[number]): ListingZoneItem[] | null =>
      item.isMultiZone && !item.zoneCode && (item.zones?.length ?? 0) > 0 ? item.zones! : null;
    let rows = viewListings.filter((item) => {
      const zones = zonesOf(item);
      if (ward !== 'all' && item.ward !== ward) return false;
      if (selectedRoomTypes.length > 0) {
        const types = zones ? zones.map((z) => z.roomType || item.roomType) : [item.roomType];
        if (!types.some((t) => selectedRoomTypes.includes(t))) return false;
      }
      if (zones) {
        if (!zones.some((z) => {
          const p = z.price ?? item.price;
          return p >= priceMin && p <= priceMax;
        })) return false;
        if (!zones.some((z) => (z.area ?? item.area) >= areaMin)) return false;
      } else {
        if (item.price < priceMin || item.price > priceMax) return false;
        if (item.area < areaMin) return false;
      }
      if (selectedAmenities.length > 0) {
        const have = new Set(item.amenities);
        if (!selectedAmenities.every((a) => have.has(a))) return false;
      }
      if (serviceFeeFilter === 'yes' && !(item.serviceFee > 0)) return false;
      if (serviceFeeFilter === 'no' && item.serviceFee > 0) return false;
      if (videoOnly && !item.hasVideo) return false;
      if (q) {
        const hay = normalizeText(
          `${item.title} ${item.address} ${item.ward} ${item.district} ${item.roomType} ${item.amenities.join(' ')}`,
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    rows = [...rows];
    // Tin hết hạn luôn nằm cuối; sortKey chỉ áp dụng trong từng nhóm còn hạn / hết hạn
    const today = new Date();
    const byKey = (a: (typeof rows)[number], b: (typeof rows)[number]) => {
      if (sortKey === 'price_asc') return a.price - b.price;
      if (sortKey === 'price_desc') return b.price - a.price;
      if (sortKey === 'area_desc') return b.area - a.area;
      if (sortKey === 'newest') return String(b.postedAt).localeCompare(String(a.postedAt));
      return 0;
    };
    rows.sort((a, b) => compareExpiredLast(a, b, today) || byKey(a, b));
    return rows;
  }, [
    viewListings,
    areaMin,
    keyword,
    priceMax,
    priceMin,
    selectedRoomTypes,
    selectedAmenities,
    serviceFeeFilter,
    sortKey,
    videoOnly,
    ward,
  ]);

  const { logFilters, logClick } = useSearchAnalyticsLogger('browse', {
    priceMin: DEFAULT_PRICE_MIN,
    priceMax: DEFAULT_PRICE_MAX,
  });
  const [suggested, setSuggested] = useState<SuggestedListingItem[]>([]);
  const [suggestedReason, setSuggestedReason] = useState<string | undefined>();
  const [visibleCount, setVisibleCount] = useState(LISTINGS_PAGE_SIZE);

  const hasPersonalizedSuggestions = suggestedReason === 'ok';

  const suggestedListings = useMemo(() => {
    if (!hasPersonalizedSuggestions) return [];
    return suggested
      .map((item) => resolveSuggestedListing(item, listings))
      .filter((item): item is SampleRoomListing => Boolean(item));
  }, [hasPersonalizedSuggestions, listings, suggested]);

  const tailSuggestedListings = useMemo(() => {
    if (!hasPersonalizedSuggestions) return [];
    const mainIds = new Set(filtered.map((item) => String(item.id)));
    return suggestedListings.filter((item) => !mainIds.has(String(item.id)));
  }, [filtered, hasPersonalizedSuggestions, suggestedListings]);

  const tailSuggestedIdSet = useMemo(
    () => new Set(tailSuggestedListings.map((item) => String(item.id))),
    [tailSuggestedListings],
  );

  const combinedListings = useMemo(
    () => [...filtered, ...tailSuggestedListings],
    [filtered, tailSuggestedListings],
  );

  const visibleListings = useMemo(
    () => combinedListings.slice(0, visibleCount),
    [combinedListings, visibleCount],
  );

  const hasMoreListings = visibleCount < combinedListings.length;

  // Đổi bộ lọc / sắp xếp → về 6 tin đầu. Không chạy lúc vừa vào trang (để khôi phục số tin khi quay lại)
  // và không chạy khi gợi ý tải xong (gợi ý chỉ nối vào cuối danh sách).
  const filterKey = JSON.stringify([
    areaMin,
    keyword,
    priceMax,
    priceMin,
    selectedAmenities,
    selectedRoomTypes,
    serviceFeeFilter,
    sortKey,
    videoOnly,
    ward,
  ]);
  const filterKeyRef = useRef(filterKey);
  useEffect(() => {
    if (filterKeyRef.current === filterKey) return;
    filterKeyRef.current = filterKey;
    setVisibleCount(LISTINGS_PAGE_SIZE);
    // Người dùng tự đổi bộ lọc → bỏ tham số lọc cũ trên URL (tải lại / chia sẻ không áp lại bộ lọc cũ)
    if (window.location.search) {
      window.history.replaceState(window.history.state, '', window.location.pathname);
    }
  }, [filterKey]);

  const { onGridClickCapture } = useBrowseScrollRestore({ visibleCount, setVisibleCount });

  useEffect(() => {
    logFilters(
      {
        ward,
        roomTypes: selectedRoomTypes,
        priceMin,
        priceMax,
        areaMin,
        amenities: selectedAmenities,
        serviceFeeFilter,
        q: keyword,
      },
      filtered.length,
      keyword.trim() ? 'query' : 'filter_apply',
    );
  }, [
    areaMin,
    filtered.length,
    keyword,
    logFilters,
    priceMax,
    priceMin,
    selectedAmenities,
    selectedRoomTypes,
    serviceFeeFilter,
    ward,
  ]);

  useEffect(() => {
    let cancelled = false;
    const anon = getOrCreateSearchAnonymousId();
    if (!anon) return;
    const timer = window.setTimeout(() => {
      void getSuggestedListingsAction({
        anonymousId: anon,
        limit: 6,
        favoriteIds,
      }).then((res) => {
        if (!cancelled) {
          setSuggested(res.items);
          setSuggestedReason(res.reason);
        }
      });
    }, 900);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [filtered.length, ward, selectedRoomTypes, priceMin, priceMax, keyword, favoriteIds]);

  return (
    <div className="min-h-screen bg-[#f4f8f6] text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-3 sm:gap-4 sm:px-6 sm:py-3.5">
          <Link href="/" className="min-w-0 shrink" aria-label={`Trang chủ ${BRAND_NAME}`}>
            <Image
              src={BRAND_LOGO.horizontal}
              alt={BRAND_NAME}
              width={BRAND_LOGO_SIZE.horizontal.width}
              height={BRAND_LOGO_SIZE.horizontal.height}
              className="h-10 w-auto max-w-full sm:h-12 lg:h-14"
              priority
            />
          </Link>

          <nav className="ml-1 hidden flex-1 items-center justify-center gap-1 md:flex lg:gap-2">
            {BROWSE_NAV_LINKS.map((link) => {
              const active = link.href === '/tin-dang-tro';
              if (link.children) {
                return (
                  <NavDropdown
                    key={link.href}
                    link={link}
                    className="rounded-lg py-2 pl-3 pr-1 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                  />
                );
              }
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
                    active
                      ? 'bg-[#CCFBF1] text-[#115E59]'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                  aria-current={active ? 'page' : undefined}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
            <nav className="flex items-center gap-0.5 md:hidden">
              {BROWSE_NAV_LINKS.filter((l) => l.children).map((link) => (
                <NavDropdown
                  key={link.href}
                  link={link}
                  align="right"
                  className="rounded-md py-1.5 pl-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                />
              ))}
              <Link
                href="/about"
                className="hidden rounded-md px-2 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 min-[420px]:inline-flex"
              >
                Giới thiệu
              </Link>
            </nav>
            <PostListingButton
              isLoggedIn={isLoggedIn}
              className="whitespace-nowrap rounded-lg bg-landifi-yellow px-3 py-2 text-sm font-bold text-landifi-ink transition hover:brightness-105"
            />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <section className="rounded-2xl border border-slate-200 bg-white shadow-[0_2px_14px_rgba(15,23,42,0.04)]">
          <div className="rounded-t-2xl border-b border-slate-100 bg-gradient-to-r from-[#F0FDFA] to-white px-4 py-4 sm:px-5">
            <h1 className="font-display text-2xl font-bold tracking-[-0.02em] text-slate-900 sm:text-3xl">
              Tìm phòng trọ tại Cần Thơ
            </h1>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-600">
              Lọc theo khu vực, giá, diện tích, loại phòng và tiện nghi. Chi phí cọc / điện / nước / dịch vụ hiển thị rõ trên từng tin.
            </p>
          </div>

          <form onSubmit={applySearch} className="space-y-3 px-4 py-4 sm:px-5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:gap-2.5">
              <label className="block min-w-0 flex-1">
                <span className="mb-1 flex text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <FilterLabel icon="keyword">Từ khóa</FilterLabel>
                </span>
                <span className="relative block">
                  <FilterIcon
                    name="keyword"
                    className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    value={draftKeyword}
                    onChange={(e) => setDraftKeyword(e.target.value)}
                    placeholder="VD: ĐH Cần Thơ, máy lạnh…"
                    className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pr-3 pl-9 text-sm outline-none transition focus:border-[#0F766E] focus:bg-white focus:ring-2 focus:ring-[#0F766E]/15"
                  />
                </span>
              </label>

              <label className="block w-full shrink-0 lg:w-[9.5rem]">
                <span className="mb-1 flex text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <FilterLabel icon="ward">Xã / phường</FilterLabel>
                </span>
                <select
                  value={ward}
                  onChange={(e) => setWard(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-sm outline-none focus:border-[#0F766E]"
                >
                  <option value="all">Tất cả</option>
                  {WARDS.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </label>

              <div ref={roomTypeSelectRef} className="relative z-30 block w-full shrink-0 lg:w-[11.5rem]">
                <span className="mb-1 flex text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <FilterLabel icon="roomType">Loại phòng</FilterLabel>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setShowRoomTypeSelect((v) => !v);
                    setShowPricePanel(false);
                  }}
                  aria-haspopup="listbox"
                  aria-expanded={showRoomTypeSelect}
                  className={`flex h-10 w-full items-center justify-between gap-1.5 rounded-lg border px-2 text-left text-sm outline-none transition focus:border-[#0F766E] ${
                    selectedRoomTypes.length > 0 || showRoomTypeSelect
                      ? 'border-[#0F766E] bg-[#F0FDFA] text-[#115E59]'
                      : 'border-slate-200 bg-white text-slate-800'
                  }`}
                >
                  <span className="truncate text-[13px] font-medium">{roomTypeSelectLabel}</span>
                  <svg
                    viewBox="0 0 20 20"
                    fill="none"
                    className={`h-4 w-4 shrink-0 text-slate-500 transition ${showRoomTypeSelect ? 'rotate-180' : ''}`}
                    stroke="currentColor"
                    strokeWidth="2"
                    aria-hidden
                  >
                    <path d="M5 7.5 10 12.5 15 7.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>

                {showRoomTypeSelect ? (
                  <div
                    role="listbox"
                    aria-multiselectable="true"
                    className="absolute left-0 top-[calc(100%+4px)] z-50 w-[min(18rem,calc(100vw-2rem))] overflow-hidden rounded-lg border border-slate-200 bg-white shadow-[0_10px_28px_rgba(15,23,42,0.14)]"
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-2.5 py-2">
                      <span className="text-[11px] text-slate-400">Chọn nhiều</span>
                      {selectedRoomTypes.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => setSelectedRoomTypes([])}
                          className="text-[11px] font-semibold text-[#115E59] hover:underline"
                        >
                          Bỏ chọn
                        </button>
                      ) : null}
                    </div>
                    <ul className="max-h-56 overflow-y-auto py-1">
                      {ROOM_TYPES.map((name) => {
                        const active = selectedRoomTypes.includes(name);
                        return (
                          <li key={name} role="option" aria-selected={active}>
                            <button
                              type="button"
                              onClick={() => toggleRoomType(name)}
                              className={`flex w-full items-center gap-2.5 px-2.5 py-2 text-left text-sm transition ${
                                active ? 'bg-[#F0FDFA] text-[#115E59]' : 'text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              <span
                                className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                  active
                                    ? 'border-[#115E59] bg-[#115E59] text-white'
                                    : 'border-slate-300 bg-white'
                                }`}
                                aria-hidden
                              >
                                {active ? (
                                  <svg viewBox="0 0 12 12" className="h-2.5 w-2.5" fill="none" stroke="currentColor" strokeWidth="2">
                                    <path d="M2.5 6.2 4.8 8.5 9.5 3.5" strokeLinecap="round" strokeLinejoin="round" />
                                  </svg>
                                ) : null}
                              </span>
                              <RoomTypeIcon label={name} className="h-4 w-4 shrink-0 text-[#115E59]" />
                              <span className="min-w-0 flex-1 truncate font-medium">{name}</span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ) : null}
              </div>

              <div className="block w-full shrink-0 lg:w-[11.5rem]">
                <span className="mb-1 flex text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <FilterLabel icon="price">Khoảng giá</FilterLabel>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setShowPricePanel((v) => !v);
                    setShowRoomTypeSelect(false);
                  }}
                  aria-expanded={showPricePanel}
                  className={`flex h-10 w-full items-center justify-between gap-1.5 rounded-lg border px-2 text-left text-sm outline-none transition focus:border-[#0F766E] ${
                    priceIsFiltered || showPricePanel
                      ? 'border-[#0F766E] bg-[#F0FDFA] text-[#115E59]'
                      : 'border-slate-200 bg-white text-slate-800'
                  }`}
                >
                  <span className="truncate text-[13px] font-medium tabular-nums">{priceLabel}</span>
                  <svg
                    viewBox="0 0 20 20"
                    fill="none"
                    className={`h-4 w-4 shrink-0 text-slate-500 transition ${showPricePanel ? 'rotate-180' : ''}`}
                    stroke="currentColor"
                    strokeWidth="2"
                    aria-hidden
                  >
                    <path d="M5 7.5 10 12.5 15 7.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              </div>

              <label className="block w-full shrink-0 lg:w-[7rem]">
                <span className="mb-1 flex text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <FilterLabel icon="area">Diện tích (m²)</FilterLabel>
                </span>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={areaMin || ''}
                  onChange={(e) => setAreaMin(Number(e.target.value) || 0)}
                  placeholder="0"
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-sm outline-none focus:border-[#0F766E]"
                />
              </label>

              <div className="flex w-full shrink-0 gap-2 lg:w-auto">
                <button
                  type="submit"
                  className="inline-flex h-10 flex-1 items-center justify-center rounded-lg bg-[#115E59] px-4 text-sm font-semibold text-white transition hover:brightness-110 lg:flex-none"
                >
                  Tìm kiếm
                </button>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex h-10 items-center justify-center rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Xóa lọc
                </button>
              </div>
            </div>

            {showPricePanel ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-3">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-600">Kéo để chọn khoảng giá</span>
                  <span className="text-sm font-semibold tabular-nums text-[#115E59]">{priceLabel}</span>
                </div>
                <div className="relative h-8 select-none px-1">
                  <div className="absolute left-1 right-1 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-slate-200" />
                  <div
                    className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-[#115E59]"
                    style={{
                      left: `calc(${sliderPct(priceMin)}% + 4px)`,
                      right: `calc(${100 - sliderPct(priceMax)}% + 4px)`,
                    }}
                  />
                  <input
                    type="range"
                    min={PRICE_SLIDER_MIN}
                    max={PRICE_SLIDER_MAX}
                    step={PRICE_STEP}
                    value={Math.max(priceMin, PRICE_SLIDER_MIN)}
                    aria-label="Giá từ"
                    aria-valuetext={priceMin > 0 ? formatVnd(priceMin) : 'Không giới hạn dưới'}
                    onChange={(e) => {
                      const hi = Math.min(priceMax, PRICE_SLIDER_MAX);
                      const next = Math.min(Number(e.target.value), hi - PRICE_STEP);
                      // Kéo về mút trái (500k) = không giới hạn dưới
                      setPriceMin(next <= PRICE_SLIDER_MIN ? DEFAULT_PRICE_MIN : next);
                    }}
                    className="price-range-thumb absolute inset-x-0 top-0 z-20 h-8 w-full appearance-none bg-transparent"
                  />
                  <input
                    type="range"
                    min={PRICE_SLIDER_MIN}
                    max={PRICE_SLIDER_MAX}
                    step={PRICE_STEP}
                    value={Math.min(priceMax, PRICE_SLIDER_MAX)}
                    aria-label="Giá đến"
                    aria-valuetext={priceMaxUnbounded ? 'Không giới hạn trên' : formatVnd(priceMax)}
                    onChange={(e) => {
                      const next = Number(e.target.value);
                      // Kéo hết thanh (15 tr) = không giới hạn trên
                      setPriceMax(
                        next >= PRICE_SLIDER_MAX
                          ? PRICE_UNBOUNDED
                          : Math.max(next, Math.max(priceMin, PRICE_SLIDER_MIN) + PRICE_STEP),
                      );
                    }}
                    className="price-range-thumb absolute inset-x-0 top-0 z-30 h-8 w-full appearance-none bg-transparent"
                  />
                </div>
                <div className="mt-1 flex justify-between text-[10px] font-medium tabular-nums text-slate-400">
                  <span>{formatVnd(PRICE_SLIDER_MIN)}</span>
                  <span>{formatVnd(PRICE_SLIDER_MAX)}+</span>
                </div>
              </div>
            ) : null}

            <style>{`
              .price-range-thumb {
                pointer-events: none;
              }
              .price-range-thumb::-webkit-slider-thumb {
                pointer-events: auto;
                -webkit-appearance: none;
                appearance: none;
                height: 18px;
                width: 18px;
                border-radius: 9999px;
                background: #115E59;
                border: 2px solid #ffffff;
                box-shadow: 0 1px 4px rgba(15, 23, 42, 0.25);
                cursor: pointer;
                margin-top: 0;
              }
              .price-range-thumb::-moz-range-thumb {
                pointer-events: auto;
                height: 18px;
                width: 18px;
                border: 2px solid #ffffff;
                border-radius: 9999px;
                background: #115E59;
                box-shadow: 0 1px 4px rgba(15, 23, 42, 0.25);
                cursor: pointer;
              }
              .price-range-thumb::-webkit-slider-runnable-track {
                background: transparent;
                height: 8px;
              }
              .price-range-thumb::-moz-range-track {
                background: transparent;
                height: 8px;
                border: none;
              }
            `}</style>

            <div className="rounded-xl border border-slate-200 bg-slate-50/80">
              <div className="flex items-stretch">
                <button
                  type="button"
                  onClick={() => setShowAdvanced((v) => !v)}
                  aria-expanded={showAdvanced}
                  className="flex min-w-0 flex-1 items-center justify-between gap-3 px-3.5 py-3 text-left"
                >
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#CCFBF1] text-[#115E59]">
                    <FilterIcon name="filter" className="h-[18px] w-[18px]" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-slate-800">
                      Bộ lọc chi tiết
                      {advancedActiveCount > 0 ? (
                        <span className="ml-2 inline-flex rounded-full bg-[#115E59] px-2 py-0.5 text-[11px] font-bold text-white">
                          {advancedActiveCount}
                        </span>
                      ) : null}
                    </span>
                    <span className="mt-0.5 block text-xs text-slate-500">
                      Tiện nghi, điều kiện đặc biệt, phí dịch vụ
                    </span>
                  </span>
                  <span
                    className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition ${showAdvanced ? 'rotate-180' : ''}`}
                    aria-hidden
                  >
                    <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="2">
                      <path d="M5 7.5 10 12.5 15 7.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                </button>
                {/* Lọc nhanh luôn hiện (không cần mở bộ lọc chi tiết): tin có video tải lên hoặc YouTube / TikTok */}
                <div className="flex shrink-0 items-center border-l border-slate-200 px-2 sm:px-3.5">
                  <button
                    type="button"
                    onClick={() => setVideoOnly((v) => !v)}
                    aria-pressed={videoOnly}
                    title="Chỉ hiện tin có video phòng (tải lên hoặc YouTube / TikTok)"
                    className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-sm font-semibold whitespace-nowrap transition sm:px-3 ${
                      videoOnly
                        ? 'border-[#115E59] bg-[#115E59] text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-[#0F766E]/50'
                    }`}
                  >
                    <FilterIcon name="video" className="h-4 w-4" />
                    <span className="sm:hidden">Video</span>
                    <span className="hidden sm:inline">Có video</span>
                  </button>
                </div>
              </div>

              {showAdvanced ? (
                <div className="space-y-5 border-t border-slate-200 px-3.5 py-4">
                  {amenityGroups.map((group) => (
                    <div key={group.id}>
                      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        <AmenityGroupIcon id={group.id} label={group.label} className="h-4 w-4 text-slate-400" />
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
                              className={`inline-flex items-center gap-1.5 rounded-full border py-1.5 pr-3 pl-2.5 text-xs font-semibold transition ${
                                active
                                  ? 'border-[#115E59] bg-[#115E59] text-white'
                                  : 'border-slate-200 bg-white text-slate-700 hover:border-[#0F766E]/50'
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

                  <div>
                    <p className="flex text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      <FilterLabel icon="serviceFee">Phí dịch vụ</FilterLabel>
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {(
                        [
                          { value: 'all', label: 'Tất cả' },
                          { value: 'yes', label: 'Có phát sinh phí DV' },
                          { value: 'no', label: 'Không phát sinh phí DV' },
                        ] as const
                      ).map((opt) => {
                        const active = serviceFeeFilter === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setServiceFeeFilter(opt.value)}
                            className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                              active
                                ? 'border-[#115E59] bg-[#115E59] text-white'
                                : 'border-slate-200 bg-white text-slate-700 hover:border-[#0F766E]/50'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {advancedActiveCount > 0 ? (
                    <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3">
                      <span className="text-xs text-slate-500">Đang chọn:</span>
                      {selectedAmenities.map((name) => (
                        <button
                          key={name}
                          type="button"
                          onClick={() => toggleAmenity(name)}
                          className="inline-flex items-center gap-1 rounded-full bg-[#CCFBF1] py-1 pr-2.5 pl-2 text-[11px] font-semibold text-[#115E59] hover:bg-[#d5ebe5]"
                        >
                          <AmenityIcon label={name} className="h-3.5 w-3.5" />
                          {name} ×
                        </button>
                      ))}
                      {serviceFeeFilter === 'yes' ? (
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
                          Có phí DV
                        </span>
                      ) : null}
                      {serviceFeeFilter === 'no' ? (
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
                          Không phí DV
                        </span>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedAmenities([]);
                          setServiceFeeFilter('all');
                        }}
                        className="text-xs font-semibold text-[#115E59] hover:underline"
                      >
                        Xóa chi tiết
                      </button>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          </form>
        </section>

        {/* Bố cục cố định: câu đếm 1 dòng (cắt "…"), cụm điều khiển riêng — đổi chế độ / gợi ý tải xong không làm nhảy dòng */}
        <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <p
            className="min-w-0 truncate text-sm text-slate-600 tabular-nums lg:flex-1"
            title={
              tailSuggestedListings.length > 0
                ? `${tailSuggestedListings.length} gợi ý theo lịch sử tìm kiếm`
                : undefined
            }
          >
            Hiển thị{' '}
            <span className="font-semibold text-slate-900">
              {combinedListings.length ? Math.min(visibleCount, combinedListings.length) : 0}
            </span>{' '}
            / <span className="font-semibold text-slate-900">{combinedListings.length}</span> tin
            đăng
            {tailSuggestedListings.length > 0 ? (
              <span className="text-slate-400">
                {' '}
                · {tailSuggestedListings.length} gợi ý theo lịch sử tìm kiếm
              </span>
            ) : null}
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 lg:shrink-0 lg:flex-nowrap lg:justify-end">
            {hasMultiZone ? (
              <div className="flex shrink-0 items-center gap-2 text-sm text-slate-600">
                <span className="whitespace-nowrap">Cơ sở nhiều khu</span>
                <div className="inline-flex shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white">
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
                            ? 'Mỗi cơ sở 1 mục'
                            : 'Tách cơ sở nhiều khu thành từng khu'
                      }
                      aria-pressed={viewMode === mode}
                      className={`whitespace-nowrap px-2.5 py-1.5 text-sm font-semibold ${
                        viewMode === mode ? 'bg-[#115E59] text-white' : 'text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
            <label className="flex shrink-0 items-center gap-2 text-sm text-slate-600">
              <span className="whitespace-nowrap">Sắp xếp</span>
              <select
                value={sortKey}
                onChange={(e) => setSortKey(e.target.value as SortKey)}
                className="h-9 w-36 rounded-lg border border-slate-200 bg-white px-2.5 text-sm outline-none focus:border-[#0F766E]"
              >
                <option value="newest">Mới nhất</option>
                <option value="price_asc">Giá tăng dần</option>
                <option value="price_desc">Giá giảm dần</option>
                <option value="area_desc">Diện tích lớn</option>
              </select>
            </label>
          </div>
        </div>

        {combinedListings.length ? (
          <>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3" onClickCapture={onGridClickCapture}>
              {visibleListings.map((listing) => (
                <div key={listing.id} data-listing-id={String(listing.id)} className="grid min-w-0">
                  <ListingBrowseCard
                    listing={listing}
                    isFavorite={favoriteIds.includes(baseListingId(listing))}
                    isLoggedIn={isLoggedIn}
                    isSuggested={tailSuggestedIdSet.has(String(listing.id))}
                    specialLabelSet={specialLabelSet}
                    onToggleFavorite={() => toggleFavorite(baseListingId(listing))}
                    onOpen={() =>
                      logClick(baseListingId(listing), {
                        ward,
                        roomTypes: selectedRoomTypes,
                        priceMin,
                        priceMax,
                        areaMin,
                        amenities: selectedAmenities,
                        serviceFeeFilter,
                        q: keyword,
                      })
                    }
                  />
                </div>
              ))}
            </div>
            {hasMoreListings ? (
              <div className="mt-6 flex justify-center">
                <button
                  type="button"
                  onClick={() =>
                    setVisibleCount((count) =>
                      Math.min(count + LISTINGS_PAGE_SIZE, combinedListings.length),
                    )
                  }
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-[#115E59]/25 bg-white px-5 text-sm font-semibold text-[#115E59] shadow-sm transition hover:border-[#115E59]/45 hover:bg-[#f3faf7]"
                >
                  Tải thêm tin ({combinedListings.length - visibleCount} còn lại)
                </button>
              </div>
            ) : null}
          </>
        ) : (
          <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-12 text-center">
            <p className="font-display text-lg font-bold text-slate-800">Không tìm thấy tin phù hợp</p>
            <p className="mt-1 text-sm text-slate-500">Thử nới rộng khoảng giá hoặc xóa bớt bộ lọc.</p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 inline-flex rounded-lg bg-[#115E59] px-4 py-2 text-sm font-semibold text-white hover:brightness-110"
            >
              Xóa tất cả bộ lọc
            </button>
          </div>
        )}
      </main>

      <SiteFooterConnected note="Danh sách tin đăng phòng trọ tại Cần Thơ." />
    </div>
  );
}
