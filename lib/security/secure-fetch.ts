/**
 * secureFetch — gọi endpoint @SecureEndpoint của Nest từ trình duyệt.
 *
 * Đường đi: trình duyệt → /api/secure/<path> (route Next, chỉ chuyển tiếp nguyên byte + gắn JWT từ cookie
 * httpOnly) → Nest. Mã hoá/giải mã diễn ra ở RAM trình duyệt và Nest; server Next không giữ khoá.
 *
 * Khoá & sessionId chỉ nằm trong closure module này — KHÔNG lưu localStorage / sessionStorage / cookie.
 * Tải lại trang = bắt tay lại.
 */
import {
  decryptPayload,
  deriveSessionKeys,
  generateEphemeralKeyPair,
  isEncryptedPayload,
  signRequest,
  utf8,
  type SessionKeys,
} from './crypto-engine';

export const SECURE_PROXY_BASE = '/api/secure';
const HANDSHAKE_PATH = '/security/handshake';
/** Bắt tay lại sớm 60s trước khi phiên hết hạn trên Redis */
const RENEW_BEFORE_MS = 60_000;
/** Lỗi 401 có các mã này → bắt tay lại 1 lần rồi gửi lại (401 của JWT thì không) */
const RETRYABLE_CODES = new Set([
  'SECURE_SESSION_REQUIRED',
  'SECURE_SESSION_EXPIRED',
  'SECURE_SESSION_INVALID',
  'SECURE_CLOCK_SKEW',
]);

interface HandshakeResponse {
  sessionId: string;
  serverPublicKey: string;
  salt: string;
  expiresAt: number;
  serverTime: number;
}

interface SecureSession {
  id: string;
  keys: SessionKeys;
  expiresAt: number;
  /** serverTime − giờ máy khách (ms): x-ts ký theo giờ server, chịu được máy lệch giờ */
  clockOffset: number;
}

export class SecureFetchError extends Error {
  constructor(
    readonly status: number,
    readonly code: string | undefined,
    message: string,
  ) {
    super(message);
    this.name = 'SecureFetchError';
  }
}

let current: SecureSession | null = null;
let pending: Promise<SecureSession> | null = null;

function serverNow(s: SecureSession) {
  return Date.now() + s.clockOffset;
}

async function readError(res: Response): Promise<SecureFetchError> {
  const body = (await res.json().catch(() => null)) as { code?: string; message?: unknown } | null;
  const message = typeof body?.message === 'string' ? body.message : `Yêu cầu thất bại (${res.status})`;
  return new SecureFetchError(res.status, body?.code, message);
}

async function handshake(): Promise<SecureSession> {
  const { privateKey, publicKeySpki } = await generateEphemeralKeyPair();
  const sentAt = Date.now();
  const res = await fetch(`${SECURE_PROXY_BASE}${HANDSHAKE_PATH}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ clientPublicKey: publicKeySpki }),
    cache: 'no-store',
    credentials: 'same-origin',
  });
  if (!res.ok) throw await readError(res);
  const data = (await res.json()) as HandshakeResponse;
  const receivedAt = Date.now();
  const keys = await deriveSessionKeys(privateKey, data.serverPublicKey, data.salt);
  return {
    id: data.sessionId,
    keys,
    expiresAt: data.expiresAt,
    clockOffset: data.serverTime - Math.round((sentAt + receivedAt) / 2),
  };
}

/**
 * Lấy phiên hiện tại (bắt tay nếu chưa có / sắp hết hạn). Gộp các lần bắt tay đồng thời làm một.
 * `staleId`: phiên vừa bị server từ chối — chỉ bỏ nếu vẫn là phiên hiện tại (request khác có thể đã làm mới).
 */
function getSession(staleId?: string): Promise<SecureSession> {
  if (staleId && current?.id === staleId) current = null;
  if (current && serverNow(current) < current.expiresAt - RENEW_BEFORE_MS) return Promise.resolve(current);
  if (!pending) {
    pending = handshake()
      .then((s) => (current = s))
      .finally(() => {
        pending = null;
      });
  }
  return pending;
}

/** Khởi tạo phiên trước (vd. khi trang mở) để request đầu tiên không phải chờ bắt tay. */
export async function ensureSecureSession(): Promise<void> {
  assertBrowser();
  await getSession();
}

/** Xoá phiên trong RAM (vd. khi đăng xuất). */
export function resetSecureSession() {
  current = null;
}

function assertBrowser() {
  if (typeof window === 'undefined') throw new Error('secureFetch chỉ dùng trên trình duyệt (client component).');
}

/** Chuẩn hoá path giống cách trình duyệt gửi đi (percent-encode) để chuỗi ký khớp với server. */
function normalizePath(path: string): string {
  const base = 'http://secure.invalid';
  const url = new URL(path, base);
  if (url.origin !== base || !path.startsWith('/')) throw new Error(`secureFetch: path không hợp lệ: ${path}`);
  return url.pathname + url.search;
}

export interface SecureFetchInit {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  /** Đối tượng JSON — được JSON.stringify; chỉ hỗ trợ JSON */
  body?: unknown;
  headers?: HeadersInit;
  signal?: AbortSignal;
}

/**
 * @param path đường dẫn API Nest SAU /api-landify, kèm query — vd. `/security/ping`, `/listings/12/contact?x=1`
 * @returns dữ liệu đã giải mã
 */
export async function secureFetch<T = unknown>(path: string, init: SecureFetchInit = {}): Promise<T> {
  assertBrowser();
  const signedPath = normalizePath(path);
  const method = init.method ?? 'GET';
  const bodyText = init.body === undefined ? '' : JSON.stringify(init.body);
  const bodyBytes = utf8(bodyText);

  let staleId: string | undefined;
  for (let attempt = 0; attempt < 2; attempt++) {
    const session = await getSession(staleId);
    const ts = String(serverNow(session));
    const nonce = crypto.randomUUID();
    const sig = await signRequest(session.keys.hmacKey, method, signedPath, ts, nonce, bodyBytes);

    const headers = new Headers(init.headers);
    headers.set('x-session-id', session.id);
    headers.set('x-ts', ts);
    headers.set('x-nonce', nonce);
    headers.set('x-sig', sig);
    if (bodyText) headers.set('Content-Type', 'application/json');

    const res = await fetch(`${SECURE_PROXY_BASE}${signedPath}`, {
      method,
      headers,
      body: bodyText || undefined,
      cache: 'no-store',
      credentials: 'same-origin',
      signal: init.signal,
    });

    if (res.ok) {
      const payload: unknown = await res.json();
      if (!isEncryptedPayload(payload)) throw new SecureFetchError(502, 'SECURE_PAYLOAD_INVALID', 'Phản hồi không được mã hoá.');
      return decryptPayload<T>(session.keys.aesKey, payload, nonce);
    }

    const err = await readError(res);
    if (attempt === 0 && res.status === 401 && err.code && RETRYABLE_CODES.has(err.code)) {
      staleId = session.id;
      continue;
    }
    throw err;
  }
  // Không tới được: vòng lặp luôn return hoặc throw
  throw new SecureFetchError(401, 'SECURE_SESSION_EXPIRED', 'Không thiết lập được phiên bảo mật.');
}
