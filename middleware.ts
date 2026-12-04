import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { getNestApiBaseUrl } from '@/lib/nest-api';
// Edge runtime: ký request tới Nest (không dùng data cache — middleware tự cache trong RAM)
import { signedFetch } from '@/lib/server/nest-signature';
import { buildAmenityFilterGroups, normalizeAmenityCatalog } from '@/lib/amenity-catalog';
import { parseMapSeo } from '@/lib/map-seo';
import { brokerCodeFromSlug, brokerProfilePath } from '@/lib/broker-profile';

const protectedPaths = ['/dashboard', '/admin'];
const ADMIN_ROLES = new Set(['ADMIN', 'MANAGER']);

function readRoleFromJwt(token?: string) {
  if (!token) return '';
  try {
    const payloadPart = token.split('.')[1];
    if (!payloadPart) return '';
    const base64 = payloadPart.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const json = atob(padded);
    const payload = JSON.parse(json) as {
      role?: unknown;
    };
    return typeof payload.role === 'string' ? payload.role.trim().toUpperCase() : '';
  } catch {
    return '';
  }
}

/**
 * Tin tức: kiểm tra bài / danh mục tồn tại TRƯỚC khi render.
 * Trang dùng loading.tsx (stream) nên notFound() trong page chỉ cho HTTP 200 (soft-404) —
 * rewrite sang đường dẫn không tồn tại để Next trả HTTP 404 thật cho Google.
 */
const existsCache = new Map<string, { ok: boolean; at: number }>();
const EXISTS_TTL_MS = 60_000;

async function resourceExists(apiPath: string): Promise<boolean> {
  const hit = existsCache.get(apiPath);
  if (hit && Date.now() - hit.at < EXISTS_TTL_MS) return hit.ok;
  try {
    const res = await signedFetch(`${getNestApiBaseUrl()}${apiPath}`, { cache: 'no-store' });
    if (res.status >= 500) return true; // API lỗi → để trang tự xử lý, không báo 404 nhầm
    const ok = res.ok;
    if (existsCache.size > 500) existsCache.clear();
    existsCache.set(apiPath, { ok, at: Date.now() });
    return ok;
  } catch {
    return true;
  }
}

/** Slug danh mục tin tức, cache 60s trong RAM (thay cho next.revalidate — header ký đổi mỗi request) */
let categorySlugsCache: { slugs: Set<string>; at: number } | null = null;

async function articleCategorySlugs(): Promise<Set<string> | null> {
  if (categorySlugsCache && Date.now() - categorySlugsCache.at < EXISTS_TTL_MS) return categorySlugsCache.slugs;
  const res = await signedFetch(`${getNestApiBaseUrl()}/articles/categories`, { cache: 'no-store' });
  if (!res.ok) return null;
  const rows = (await res.json()) as Array<{ slug?: string }>;
  const slugs = new Set(rows.map((r) => r.slug).filter((v): v is string => typeof v === 'string'));
  categorySlugsCache = { slugs, at: Date.now() };
  return slugs;
}

async function checkNewsRoute(request: NextRequest): Promise<NextResponse | null> {
  const parts = request.nextUrl.pathname.split('/').filter(Boolean); // ['tin-tuc', ...]
  if (parts[0] !== 'tin-tuc' || parts.length < 2) return null;
  let exists = true;
  if (parts.length === 2 && parts[1] !== 'danh-muc') {
    exists = await resourceExists(`/articles/${encodeURIComponent(decodeURIComponent(parts[1]))}`);
  } else if (parts.length === 3 && parts[1] === 'danh-muc') {
    const slug = decodeURIComponent(parts[2]);
    try {
      const slugs = await articleCategorySlugs();
      exists = slugs ? slugs.has(slug) : true;
    } catch {
      exists = true;
    }
  }
  if (exists) return null;
  return NextResponse.rewrite(new URL('/__khong-tim-thay__', request.url));
}

/** Nhãn tiện ích admin cấu hình (cache 60s) — slug tiện ích mới cũng là URL /maps hợp lệ */
let amenityLabelsCache: { labels: string[]; at: number } | null = null;
async function amenityLabels(): Promise<string[]> {
  if (amenityLabelsCache && Date.now() - amenityLabelsCache.at < EXISTS_TTL_MS) return amenityLabelsCache.labels;
  try {
    const res = await signedFetch(`${getNestApiBaseUrl()}/amenity-catalog`, { cache: 'no-store' });
    const catalog = normalizeAmenityCatalog(res.ok ? await res.json() : null);
    const labels = buildAmenityFilterGroups(catalog).flatMap((g) => g.items);
    amenityLabelsCache = { labels, at: Date.now() };
    return labels;
  } catch {
    return [];
  }
}

/**
 * Bản đồ SEO /maps/{loai-hinh}/{khu-vuc}/{gia}/{tien-ich}: trang dùng loading.tsx (stream) nên
 * redirect()/notFound() trong page chỉ là chuyển hướng phía trình duyệt + HTTP 200.
 * Xử lý ở đây để Google nhận 301 (slug phụ, sai thứ tự, ?ward= cũ) và 404 thật (slug lạ).
 */
/** Trang tĩnh dưới /maps (không phải slug SEO) — bỏ qua kiểm tra slug */
const MAPS_STATIC_PATHS = new Set(['/maps/dich-vu-cong', '/maps/dich-vu-cong/khan-cap']);
/** Đường dẫn cũ → mới (giữ query, vd. ?loai=) */
const MAPS_MOVED_PATHS = new Map([['/maps/khan-cap', '/maps/dich-vu-cong/khan-cap']]);

async function checkMapsRoute(request: NextRequest): Promise<NextResponse | null> {
  const { pathname, searchParams } = request.nextUrl;
  const cleanPath = pathname.replace(/\/+$/, '');
  if (MAPS_STATIC_PATHS.has(cleanPath)) return null;
  const movedTo = MAPS_MOVED_PATHS.get(cleanPath);
  if (movedTo) {
    const url = request.nextUrl.clone();
    url.pathname = movedTo;
    const res = NextResponse.redirect(url, 301);
    res.headers.set('Cache-Control', 'public, max-age=3600');
    return res;
  }
  if (searchParams.get('poster')) return null;
  const segments = pathname.split('/').filter(Boolean).slice(1); // bỏ 'maps'
  const query = Object.fromEntries(searchParams.entries());
  let parsed = parseMapSeo(segments, query);
  if (parsed.kind === 'notFound') parsed = parseMapSeo(segments, query, await amenityLabels());
  if (parsed.kind === 'redirect') {
    const res = NextResponse.redirect(new URL(parsed.to, request.url), 301);
    // 301 không kèm cache → Chrome lưu vĩnh viễn; đổi quy tắc slug sau này khách cũ vẫn bị đưa về URL cũ
    res.headers.set('Cache-Control', 'public, max-age=3600');
    return res;
  }
  if (parsed.kind === 'notFound') return NextResponse.rewrite(new URL('/__khong-tim-thay__', request.url));
  return null;
}

/** Họ tên của hồ sơ công khai theo mã (cache 60s); null = không có / chưa công khai */
const brokerNameCache = new Map<string, { name: string | null; at: number }>();
async function publicBrokerName(code: string): Promise<string | null | undefined> {
  const hit = brokerNameCache.get(code);
  if (hit && Date.now() - hit.at < EXISTS_TTL_MS) return hit.name;
  try {
    const res = await signedFetch(`${getNestApiBaseUrl()}/personal-profile/public/${encodeURIComponent(code)}`, {
      cache: 'no-store',
    });
    if (res.status >= 500) return undefined; // API lỗi → để trang tự xử lý
    const d = res.ok ? ((await res.json()) as { found?: boolean; profile?: { fullname?: string } }) : null;
    const name = d?.found ? String(d.profile?.fullname ?? '') : null;
    if (brokerNameCache.size > 500) brokerNameCache.clear();
    brokerNameCache.set(code, { name, at: Date.now() });
    return name;
  } catch {
    return undefined;
  }
}

/**
 * Hồ sơ môi giới: /ho-so/{ma} (link cũ) và /moi-gioi/{ten-sai}-{ma} → 301 /moi-gioi/{ho-ten}-{ma};
 * không có / chưa công khai → 404 thật (trang stream nên notFound() trong page chỉ ra HTTP 200).
 */
async function checkBrokerRoute(request: NextRequest): Promise<NextResponse | null> {
  const parts = request.nextUrl.pathname.split('/').filter(Boolean);
  if (parts.length !== 2) return null;
  const code = parts[0] === 'ho-so' ? (/^[A-Za-z0-9]{20}$/.test(parts[1]!) ? parts[1]! : null) : brokerCodeFromSlug(parts[1]!);
  const notFoundRes = () => NextResponse.rewrite(new URL('/__khong-tim-thay__', request.url));
  if (!code) return notFoundRes();
  const name = await publicBrokerName(code);
  if (name === undefined) return null;
  if (name === null) return notFoundRes();
  const canonical = brokerProfilePath({ fullname: name, publicCode: code });
  if (canonical !== request.nextUrl.pathname) {
    const res = NextResponse.redirect(new URL(`${canonical}${request.nextUrl.search}`, request.url), 301);
    res.headers.set('Cache-Control', 'public, max-age=3600');
    return res;
  }
  return null;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith('/ho-so/') || pathname.startsWith('/moi-gioi/')) {
    return (await checkBrokerRoute(request)) ?? NextResponse.next();
  }

  if (pathname === '/maps' || pathname.startsWith('/maps/')) {
    return (await checkMapsRoute(request)) ?? NextResponse.next();
  }

  if (pathname.startsWith('/tin-tuc/')) {
    return (await checkNewsRoute(request)) ?? NextResponse.next();
  }
  const isProtected = protectedPaths.some((p) => pathname.startsWith(p));
  const token = request.cookies.get('access_token')?.value;

  if (isProtected && !token) {
    const loginUrl = new URL('/login', request.url);
    const next = `${pathname}${request.nextUrl.search}`;
    loginUrl.searchParams.set('next', next);
    if (pathname.startsWith('/dashboard/tin-dang')) {
      loginUrl.searchParams.set('openNew', '1');
    }
    return NextResponse.redirect(loginUrl);
  }

  if (token) {
    const role = readRoleFromJwt(token);
    const isAdminArea = pathname.startsWith('/admin');
    const isDashboardArea = pathname.startsWith('/dashboard');
    const isAdmin = ADMIN_ROLES.has(role);

    if (isAdminArea && !isAdmin) {
      return NextResponse.redirect(new URL('/dashboard', request.url));
    }

    if (isDashboardArea && isAdmin) {
      return NextResponse.redirect(new URL('/admin', request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/dashboard/:path*', '/admin/:path*', '/tin-tuc/:path+', '/maps', '/maps/:path*', '/ho-so/:path+', '/moi-gioi/:path+'],
};
