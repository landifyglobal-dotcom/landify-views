/**
 * URL SEO cho trang bản đồ /maps — dùng chung server (metadata, sitemap, redirect) và client (đồng bộ bộ lọc).
 *
 *   /maps/{loai-hinh}/{khu-vuc}/{khoang-gia}/{tien-ich…}   (thứ tự cố định, mỗi phần không bắt buộc)
 *   vd. /maps/phong-don · /maps/phuong-cai-rang · /maps/can-ho-mini/phuong-ninh-kieu/gia-3-5-trieu/may-lanh
 *
 * Bộ lọc không có dạng đường dẫn đi vào query: ?loai= (nhiều loại), ?gia=min-max (khoảng tự chọn),
 * ?dt= (diện tích tối thiểu), ?phi=co|khong (phí dịch vụ).
 */
import { CAN_THO_WARDS_NEW } from '@/lib/can-tho-admin-units';
import { AMENITY_OPTIONS } from '@/lib/user-listings';

export const MAP_SEO_BASE = '/maps';
const CITY = 'Cần Thơ';

/** Bỏ dấu → chữ thường → gạch nối ("Phường Cái Răng" → "phuong-cai-rang") */
export function seoSlug(raw: string): string {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/* ---------------------------------------------------------------- loại hình */

export type RoomTypeSeo = {
  slug: string;
  /** Nhãn loại phòng trong dữ liệu tin (khớp bộ lọc) */
  label: string;
  /** Tên hiển thị ở tiêu đề — kèm từ khoá người dùng hay tìm */
  title: string;
  /** Slug phụ (từ khoá tìm kiếm) → chuyển hướng 301 về slug chính */
  aliases: string[];
};

export const ROOM_TYPE_SEO: RoomTypeSeo[] = [
  { slug: 'phong-don', label: 'Phòng đơn', title: 'Phòng trọ đơn', aliases: ['phong-tro-don', 'phong-don-cho-thue'] },
  { slug: 'studio', label: 'Studio', title: 'Phòng studio', aliases: ['phong-studio', 'can-ho-studio'] },
  {
    slug: 'can-ho-mini',
    label: 'Căn hộ mini',
    title: 'Căn hộ mini (minihouse)',
    aliases: ['minihouse', 'mini-house', 'chung-cu-mini', 'nha-tro-mini', 'can-ho-dich-vu'],
  },
  { slug: 'nguyen-can', label: 'Nguyên căn', title: 'Nhà nguyên căn', aliases: ['nha-nguyen-can', 'nha-cho-thue'] },
];

/** "phong-tro" = mọi loại → trang gốc /maps */
const ALL_TYPES_ALIASES = new Set(['phong-tro', 'phong-tro-cho-thue', 'nha-tro', 'thue-tro']);

export function roomTypeSeoByLabel(label: string): RoomTypeSeo | null {
  const key = seoSlug(label);
  return ROOM_TYPE_SEO.find((t) => t.slug === key || seoSlug(t.label) === key) ?? null;
}

/* ---------------------------------------------------------------- khu vực */

type Ward = (typeof CAN_THO_WARDS_NEW)[number];

/** Slug chính của xã/phường: theo tên đầy đủ ("phuong-cai-rang", "xa-thoi-lai") */
export function wardSeoSlug(ward: Pick<Ward, 'fullName'>): string {
  return seoSlug(ward.fullName);
}

const WARD_BY_CANONICAL = new Map<string, Ward>(CAN_THO_WARDS_NEW.map((w) => [wardSeoSlug(w), w]));
/** Slug ngắn ("cai-rang") → 301 về slug chính */
const WARD_BY_SHORT = new Map<string, Ward>(CAN_THO_WARDS_NEW.map((w) => [w.slug, w]));

export function wardByCode(code: string | null | undefined): Ward | null {
  if (!code) return null;
  return CAN_THO_WARDS_NEW.find((w) => w.id === String(code)) ?? null;
}

/* ---------------------------------------------------------------- khoảng giá */

export type PriceBand = { slug: string; label: string; min: number; max: number | null };

const M = 1_000_000;
export const PRICE_BANDS: PriceBand[] = [
  { slug: 'gia-duoi-1-trieu', label: 'dưới 1 triệu', min: 0, max: 1 * M },
  { slug: 'gia-1-2-trieu', label: '1–2 triệu', min: 1 * M, max: 2 * M },
  { slug: 'gia-2-3-trieu', label: '2–3 triệu', min: 2 * M, max: 3 * M },
  { slug: 'gia-3-5-trieu', label: '3–5 triệu', min: 3 * M, max: 5 * M },
  { slug: 'gia-5-10-trieu', label: '5–10 triệu', min: 5 * M, max: 10 * M },
  { slug: 'gia-tren-10-trieu', label: 'trên 10 triệu', min: 10 * M, max: null },
];

/** Khoảng giá đang lọc có trùng 1 mức SEO không (`unboundedFrom`: giá trần coi như "không giới hạn") */
export function priceBandOf(min: number, max: number, unboundedFrom: number): PriceBand | null {
  const open = max >= unboundedFrom;
  return (
    PRICE_BANDS.find((b) => b.min === min && (b.max == null ? open : !open && b.max === max)) ?? null
  );
}

/* ---------------------------------------------------------------- tiện ích */

/** Nhãn tiện ích → slug ("Máy lạnh" → "may-lanh"); danh mục admin có thể thêm nhãn */
export function amenitySeoSlug(label: string): string {
  return seoSlug(label);
}

function amenityIndex(extraLabels: readonly string[] = []) {
  const map = new Map<string, string>();
  for (const label of [...AMENITY_OPTIONS, ...extraLabels]) {
    const slug = amenitySeoSlug(label);
    if (slug && !map.has(slug)) map.set(slug, label);
  }
  return map;
}

/** Tiện ích nổi bật — đưa vào sitemap & gợi ý liên kết */
export const POPULAR_AMENITIES = [
  'Máy lạnh',
  'WC riêng',
  'Wifi',
  'Chỗ để xe',
  'Nóng lạnh',
  'Máy giặt',
  'Ban công',
  'Thang máy',
  'Trọ mới xây',
  'Ở ghép',
  'Giờ giấc tự do',
  'Không chung chủ',
] as const;

/* ---------------------------------------------------------------- parse / build */

export type MapSeoFilters = {
  /** Một loại hình ở đường dẫn; nhiều loại → query ?loai= */
  roomTypes: string[];
  /** Mã xã/phường (ma_xa) hoặc null */
  wardCode: string | null;
  priceMin: number;
  /** null = không giới hạn trên */
  priceMax: number | null;
  areaMin: number;
  amenities: string[];
  serviceFee: 'all' | 'yes' | 'no';
};

export const EMPTY_MAP_SEO_FILTERS: MapSeoFilters = {
  roomTypes: [],
  wardCode: null,
  priceMin: 0,
  priceMax: null,
  areaMin: 0,
  amenities: [],
  serviceFee: 'all',
};

export type ParsedMapSeo =
  | { kind: 'ok'; filters: MapSeoFilters; canonicalPath: string; hasFilters: boolean }
  | { kind: 'redirect'; to: string }
  | { kind: 'notFound' };

type QueryLike = Record<string, string | string[] | undefined>;
const q1 = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

/**
 * Đường dẫn + query → bộ lọc. Phần không hợp lệ → notFound;
 * slug phụ / sai thứ tự / ?ward= cũ → redirect về URL chuẩn (giữ các query khác).
 */
export function parseMapSeo(segments: string[], query: QueryLike, extraAmenityLabels: readonly string[] = []): ParsedMapSeo {
  const amenities = amenityIndex(extraAmenityLabels);
  const f: MapSeoFilters = { ...EMPTY_MAP_SEO_FILTERS, roomTypes: [], amenities: [] };
  let nonCanonical = false;

  for (const raw of segments) {
    const seg = seoSlug(decodeURIComponent(raw));
    if (!seg) continue;
    if (seg !== raw) nonCanonical = true;
    if (ALL_TYPES_ALIASES.has(seg)) {
      nonCanonical = true;
      continue;
    }
    const type = ROOM_TYPE_SEO.find((t) => t.slug === seg || t.aliases.includes(seg));
    if (type && f.roomTypes.length === 0) {
      if (type.slug !== seg) nonCanonical = true;
      f.roomTypes = [type.label];
      continue;
    }
    const band = PRICE_BANDS.find((b) => b.slug === seg);
    if (band && f.priceMin === 0 && f.priceMax == null) {
      f.priceMin = band.min;
      f.priceMax = band.max;
      continue;
    }
    const ward = WARD_BY_CANONICAL.get(seg) ?? WARD_BY_SHORT.get(seg);
    if (ward && !f.wardCode) {
      if (wardSeoSlug(ward) !== seg) nonCanonical = true;
      f.wardCode = ward.id;
      continue;
    }
    const amenity = amenities.get(seg);
    if (amenity && !f.amenities.includes(amenity)) {
      f.amenities.push(amenity);
      continue;
    }
    return { kind: 'notFound' };
  }

  // Query: ?ward= (link cũ), ?loai=, ?gia=, ?dt=, ?phi=
  const legacyWard = q1(query.ward).trim();
  if (legacyWard && !f.wardCode) {
    const key = seoSlug(legacyWard);
    const ward =
      CAN_THO_WARDS_NEW.find((w) => w.id === legacyWard) ?? WARD_BY_CANONICAL.get(key) ?? WARD_BY_SHORT.get(key);
    if (ward) {
      f.wardCode = ward.id;
      nonCanonical = true;
    }
  }
  const loai = q1(query.loai)
    .split(',')
    .map((s) => ROOM_TYPE_SEO.find((t) => t.slug === seoSlug(s) || t.aliases.includes(seoSlug(s)))?.label)
    .filter((x): x is string => Boolean(x));
  if (loai.length) f.roomTypes = [...new Set([...f.roomTypes, ...loai])];
  const gia = /^(\d+)-(\d*)$/.exec(q1(query.gia).trim());
  if (gia && f.priceMin === 0 && f.priceMax == null) {
    f.priceMin = Number(gia[1]) || 0;
    f.priceMax = gia[2] ? Number(gia[2]) : null;
  }
  const dt = Math.trunc(Number(q1(query.dt)));
  if (dt > 0) f.areaMin = dt;
  const phi = q1(query.phi);
  if (phi === 'co') f.serviceFee = 'yes';
  else if (phi === 'khong') f.serviceFee = 'no';

  const built = buildMapSeoUrl(f);
  const currentPath = `${MAP_SEO_BASE}${segments.length ? `/${segments.join('/')}` : ''}`;
  const currentFilterQuery = new URLSearchParams();
  for (const k of FILTER_QUERY_KEYS) if (k !== 'ward' && q1(query[k])) currentFilterQuery.set(k, q1(query[k]));
  if (
    nonCanonical ||
    built.path !== currentPath ||
    currentFilterQuery.toString() !== sortedQuery(built.query).toString()
  ) {
    return { kind: 'redirect', to: mapSeoHref(built, query) };
  }
  const hasFilters =
    f.roomTypes.length > 0 ||
    Boolean(f.wardCode) ||
    f.priceMin > 0 ||
    f.priceMax != null ||
    f.areaMin > 0 ||
    f.amenities.length > 0 ||
    f.serviceFee !== 'all';
  return { kind: 'ok', filters: f, canonicalPath: built.path, hasFilters };
}

/** Query thuộc bộ lọc (được thay khi đồng bộ); các query khác (id, poster, timTro…) giữ nguyên */
export const FILTER_QUERY_KEYS = ['ward', 'loai', 'gia', 'dt', 'phi'] as const;

function sortedQuery(q: URLSearchParams) {
  const out = new URLSearchParams();
  for (const k of FILTER_QUERY_KEYS) {
    const v = q.get(k);
    if (v) out.set(k, v);
  }
  return out;
}

/** URL đầy đủ: đường dẫn SEO + query bộ lọc + các query khác của URL hiện tại */
export function mapSeoHref(built: { path: string; query: URLSearchParams }, current: QueryLike | URLSearchParams = {}): string {
  const out = new URLSearchParams();
  const entries: Array<[string, string]> =
    current instanceof URLSearchParams
      ? [...current.entries()]
      : Object.entries(current).flatMap(([k, v]) => (v == null ? [] : (Array.isArray(v) ? v : [v]).map((x) => [k, x] as [string, string])));
  for (const [k, v] of entries) {
    if (!(FILTER_QUERY_KEYS as readonly string[]).includes(k)) out.append(k, v);
  }
  for (const [k, v] of sortedQuery(built.query)) out.set(k, v);
  const qs = out.toString();
  return qs ? `${built.path}?${qs}` : built.path;
}

/** Bộ lọc → đường dẫn chuẩn + query cho phần không có dạng đường dẫn */
export function buildMapSeoUrl(f: MapSeoFilters): { path: string; query: URLSearchParams } {
  const parts: string[] = [];
  const query = new URLSearchParams();

  const typeSeos = f.roomTypes.map((t) => roomTypeSeoByLabel(t));
  if (f.roomTypes.length === 1 && typeSeos[0]) {
    parts.push(typeSeos[0].slug);
  } else if (f.roomTypes.length > 0) {
    const slugs = typeSeos.filter((t): t is RoomTypeSeo => Boolean(t)).map((t) => t.slug);
    if (slugs.length) query.set('loai', slugs.join(','));
  }

  const ward = wardByCode(f.wardCode);
  if (ward) parts.push(wardSeoSlug(ward));

  if (f.priceMin > 0 || f.priceMax != null) {
    const band = PRICE_BANDS.find((b) => b.min === f.priceMin && b.max === f.priceMax);
    if (band) parts.push(band.slug);
    else query.set('gia', `${f.priceMin}-${f.priceMax ?? ''}`);
  }

  // Tiện ích: theo thứ tự cố định (slug) để mỗi tổ hợp chỉ có 1 URL
  const amenitySlugs = [...new Set(f.amenities.map(amenitySeoSlug).filter(Boolean))].sort();
  parts.push(...amenitySlugs);

  if (f.areaMin > 0) query.set('dt', String(Math.trunc(f.areaMin)));
  if (f.serviceFee === 'yes') query.set('phi', 'co');
  if (f.serviceFee === 'no') query.set('phi', 'khong');

  return { path: `${MAP_SEO_BASE}${parts.length ? `/${parts.join('/')}` : ''}`, query };
}

/* ---------------------------------------------------------------- nội dung SEO */

export type MapSeoMeta = {
  /** Tiêu đề chính (h1) */
  heading: string;
  title: string;
  description: string;
  /** Chỉ cho index trang có ≤ 2 tiêu chí đường dẫn (≤ 1 tiện ích) và không có query lọc */
  indexable: boolean;
};

export function mapSeoMeta(f: MapSeoFilters): MapSeoMeta {
  const type = f.roomTypes.length === 1 ? roomTypeSeoByLabel(f.roomTypes[0]!) : null;
  const ward = wardByCode(f.wardCode);
  const band = PRICE_BANDS.find((b) => b.min === f.priceMin && b.max === f.priceMax) ?? null;
  const customPrice = !band && (f.priceMin > 0 || f.priceMax != null);

  const noun = type ? type.title : f.roomTypes.length > 1 ? 'Phòng trọ' : 'Phòng trọ';
  const place = ward ? `${ward.fullName}, ${CITY}` : CITY;
  const pricePart = band ? ` giá ${band.label}` : customPrice ? ' theo khoảng giá' : '';
  const amenityPart = f.amenities.length ? ` – ${f.amenities.slice(0, 3).join(', ').toLowerCase()}` : '';

  const heading = `${noun} cho thuê tại ${place}${pricePart}${amenityPart}`;
  const title = `${heading} | Bản đồ LANDIFI`;
  const description =
    `Bản đồ ${noun.toLowerCase()} cho thuê tại ${place}${pricePart}${amenityPart}: ` +
    'xem vị trí trên bản đồ, giá thuê, diện tích, chi phí điện nước, tiện nghi và liên hệ chủ nhà. Cập nhật mỗi ngày.';

  const pathDims = (type ? 1 : 0) + (ward ? 1 : 0) + (band ? 1 : 0) + Math.min(f.amenities.length, 2);
  const indexable =
    pathDims <= 2 &&
    f.amenities.length <= 1 &&
    !customPrice &&
    f.roomTypes.length <= 1 &&
    f.areaMin === 0 &&
    f.serviceFee === 'all';

  return { heading, title, description, indexable };
}

/**
 * Liên kết gợi ý trong panel (và để bot đi theo): đổi 1 tiêu chí, giữ các tiêu chí còn lại.
 * Chip đang chọn trỏ tới URL bỏ tiêu chí đó (bấm lại = bỏ lọc).
 */
export function relatedMapSeoLinks(
  f: MapSeoFilters,
): Array<{ group: string; items: Array<{ label: string; href: string; filters: MapSeoFilters; active: boolean }> }> {
  const base: MapSeoFilters = { ...f, roomTypes: f.roomTypes.length === 1 ? f.roomTypes : [], areaMin: 0, serviceFee: 'all' };
  const link = (label: string, on: MapSeoFilters, off: MapSeoFilters, active: boolean) => {
    const filters = active ? off : on;
    return { label, href: buildMapSeoUrl(filters).path, filters, active };
  };
  const typeActive = (label: string) => f.roomTypes.length === 1 && f.roomTypes[0] === label;
  return [
    {
      group: 'Loại hình',
      items: ROOM_TYPE_SEO.map((t) =>
        link(t.label, { ...base, roomTypes: [t.label] }, { ...base, roomTypes: [] }, typeActive(t.label)),
      ),
    },
    {
      group: 'Khoảng giá',
      items: PRICE_BANDS.map((b) =>
        link(
          b.label.charAt(0).toUpperCase() + b.label.slice(1),
          { ...base, priceMin: b.min, priceMax: b.max },
          { ...base, priceMin: 0, priceMax: null },
          f.priceMin === b.min && f.priceMax === b.max,
        ),
      ),
    },
    {
      group: 'Tiện ích',
      items: POPULAR_AMENITIES.slice(0, 8).map((a) =>
        link(
          a,
          { ...base, amenities: [...new Set([...base.amenities, a])] },
          { ...base, amenities: base.amenities.filter((x) => x !== a) },
          f.amenities.includes(a),
        ),
      ),
    },
  ];
}
