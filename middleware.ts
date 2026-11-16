import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { getNestApiBaseUrl } from '@/lib/nest-api';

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
    const res = await fetch(`${getNestApiBaseUrl()}${apiPath}`, { cache: 'no-store' });
    if (res.status >= 500) return true; // API lỗi → để trang tự xử lý, không báo 404 nhầm
    const ok = res.ok;
    if (existsCache.size > 500) existsCache.clear();
    existsCache.set(apiPath, { ok, at: Date.now() });
    return ok;
  } catch {
    return true;
  }
}

async function checkNewsRoute(request: NextRequest): Promise<NextResponse | null> {
  const parts = request.nextUrl.pathname.split('/').filter(Boolean); // ['tin-tuc', ...]
  if (parts[0] !== 'tin-tuc' || parts.length < 2) return null;
  let exists = true;
  if (parts.length === 2 && parts[1] !== 'danh-muc') {
    exists = await resourceExists(`/articles/${encodeURIComponent(decodeURIComponent(parts[1]))}`);
  } else if (parts.length === 3 && parts[1] === 'danh-muc') {
    const slug = decodeURIComponent(parts[2]);
    const key = '/articles/categories';
    try {
      const res = await fetch(`${getNestApiBaseUrl()}${key}`, { next: { revalidate: 60 } });
      if (res.ok) {
        const rows = (await res.json()) as Array<{ slug?: string }>;
        exists = rows.some((r) => r.slug === slug);
      }
    } catch {
      exists = true;
    }
  }
  if (exists) return null;
  return NextResponse.rewrite(new URL('/__khong-tim-thay__', request.url));
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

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
  matcher: ['/dashboard/:path*', '/admin/:path*', '/tin-tuc/:path+'],
};
