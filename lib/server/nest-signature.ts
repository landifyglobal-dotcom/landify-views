/**
 * Ký request máy chủ → máy chủ (server Next → Nest gateway) — lớp 1 của kênh API bảo mật.
 *
 *   x-ts, x-nonce, x-content-sha256, x-s2s-sig = hex HMAC-SHA256(API_S2S_SECRET, `METHOD:PATH:TS:NONCE:CONTENT_SHA`)
 *   PATH = đường dẫn sau /api-landify (kèm query) · CONTENT_SHA = sha256 hex body JSON/urlencoded
 *   hoặc "UNSIGNED-PAYLOAD" cho multipart/stream/blob.
 *
 * Khớp apps/main_service/src/security (repo nestjs-gis-ms). Chỉ dùng Web Crypto nên chạy được cả ở
 * Node (server action, route handler, RSC) lẫn Edge (middleware). KHÔNG import từ client component:
 * API_S2S_SECRET không có (và không được có) ở trình duyệt.
 */
import { getNestApiBaseUrl } from '@/lib/nest-api';

const UNSIGNED_PAYLOAD = 'UNSIGNED-PAYLOAD';
const MIN_SECRET_LENGTH = 32;
const encoder = new TextEncoder();

let keyPromise: Promise<CryptoKey | null> | null = null;
let warnedMissing = false;

function hmacKey(): Promise<CryptoKey | null> {
  if (!keyPromise) {
    const secret = process.env.API_S2S_SECRET ?? '';
    keyPromise =
      secret.length >= MIN_SECRET_LENGTH
        ? crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
        : Promise.resolve(null);
  }
  return keyPromise;
}

function toHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

function nestBase(): URL {
  return new URL(getNestApiBaseUrl());
}

/** URL có trỏ vào Nest gateway (NEST_API_URL + /api-landify) không */
export function isNestUrl(url: URL): boolean {
  const base = nestBase();
  if (url.origin !== base.origin) return false;
  const basePath = base.pathname.replace(/\/+$/, '');
  return url.pathname === basePath || url.pathname.startsWith(`${basePath}/`);
}

/** Đường dẫn ký: bỏ phần base path (vd. /api-landify), giữ query — giống canonicalPath() phía Nest */
function canonicalPath(url: URL): string {
  const basePath = nestBase().pathname.replace(/\/+$/, '');
  const rest = url.pathname.slice(basePath.length) || '/';
  return `${rest}${url.search}`;
}

function contentType(headers: Headers): string {
  return (headers.get('content-type') ?? '').toLowerCase();
}

/** Body Nest giữ được rawBody (JSON/urlencoded dạng chuỗi) → băm; còn lại UNSIGNED-PAYLOAD */
async function contentSha(body: BodyInit | null | undefined, headers: Headers): Promise<string> {
  if (body == null) return toHex(await crypto.subtle.digest('SHA-256', new Uint8Array(0)));
  const ct = contentType(headers);
  if (typeof body === 'string' && (ct.includes('application/json') || ct.includes('application/x-www-form-urlencoded'))) {
    return toHex(await crypto.subtle.digest('SHA-256', encoder.encode(body)));
  }
  return UNSIGNED_PAYLOAD;
}

/**
 * Gắn header chữ ký vào `headers` (sửa tại chỗ). Thiếu API_S2S_SECRET → không ký (Nest ở chế độ
 * report vẫn cho qua, enforce sẽ chặn) và cảnh báo 1 lần.
 */
export async function applyNestSignature(
  url: URL,
  method: string,
  body: BodyInit | null | undefined,
  headers: Headers,
): Promise<void> {
  const key = await hmacKey();
  if (!key) {
    if (!warnedMissing) {
      warnedMissing = true;
      console.warn(`[nest-signature] API_S2S_SECRET thiếu hoặc ngắn hơn ${MIN_SECRET_LENGTH} ký tự — request tới Nest KHÔNG được ký.`);
    }
    return;
  }
  const ts = String(Date.now());
  const nonce = crypto.randomUUID();
  const sha = await contentSha(body, headers);
  const canonical = `${method.toUpperCase()}:${canonicalPath(url)}:${ts}:${nonce}:${sha}`;
  const sig = toHex(await crypto.subtle.sign('HMAC', key, encoder.encode(canonical)));
  headers.set('x-ts', ts);
  headers.set('x-nonce', nonce);
  headers.set('x-content-sha256', sha);
  headers.set('x-s2s-sig', sig);
}

/** URL tuyệt đối; chuỗi tương đối / sai định dạng → null (để caller fetch bình thường) */
export function parseAbsolute(input: string | URL): URL | null {
  if (input instanceof URL) return input;
  try {
    return new URL(input);
  } catch {
    return null;
  }
}

/**
 * fetch có ký, KHÔNG dùng data cache của Next (an toàn cho Edge middleware).
 * URL không phải Nest → fetch bình thường.
 */
export async function signedFetch(input: string | URL, init: RequestInit = {}): Promise<Response> {
  if (typeof window !== 'undefined') throw new Error('signedFetch chỉ chạy phía server.');
  const url = parseAbsolute(input);
  if (!url || !isNestUrl(url)) return fetch(input, init);
  const headers = new Headers(init.headers);
  await applyNestSignature(url, init.method ?? 'GET', init.body, headers);
  return fetch(url, { ...init, headers });
}
