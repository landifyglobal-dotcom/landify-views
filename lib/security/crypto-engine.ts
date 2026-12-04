/**
 * Lõi mật mã phía trình duyệt (Web Crypto) cho kênh API bảo mật với Nest gateway.
 * Giao thức khớp apps/main_service/src/security/security.constants.ts ở repo nestjs-gis-ms:
 *   ECDH P-256 → HKDF-SHA256(salt, info) 64 byte → [0..32) AES-256-GCM, [32..64) HMAC-SHA256.
 *
 * Mọi khoá bí mật import với extractable = false: script lạ / console không export được byte khoá.
 * Chỉ phụ thuộc globalThis.crypto.subtle (cần HTTPS hoặc localhost).
 */

export const HKDF_INFO = 'landify-secure-api-v1';
const AES_IV_BYTES = 12;
const AES_TAG_BYTES = 16;

export interface SessionKeys {
  aesKey: CryptoKey;
  hmacKey: CryptoKey;
}

/** Body response của endpoint @SecureEndpoint */
export interface EncryptedPayload {
  _p: string;
  _i: string;
  _t: string;
  _ts: number;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function subtle(): SubtleCrypto {
  const s = globalThis.crypto?.subtle;
  if (!s) throw new Error('Trình duyệt không hỗ trợ Web Crypto (cần HTTPS).');
  return s;
}

export function b64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function bytesToB64(bytes: ArrayBuffer | Uint8Array): string {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let bin = '';
  for (let i = 0; i < view.length; i++) bin += String.fromCharCode(view[i]);
  return btoa(bin);
}

function toHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function utf8(text: string): Uint8Array<ArrayBuffer> {
  return encoder.encode(text);
}

/** Cặp khoá ECDH tạm thời; private key không export được, chỉ sống trong RAM tới khi derive xong. */
export async function generateEphemeralKeyPair(): Promise<{ privateKey: CryptoKey; publicKeySpki: string }> {
  const pair = await subtle().generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']);
  const spki = await subtle().exportKey('spki', pair.publicKey);
  return { privateKey: pair.privateKey, publicKeySpki: bytesToB64(spki) };
}

/** ECDH + HKDF → khoá AES (chỉ decrypt) và HMAC (chỉ sign), đều non-extractable. Byte trung gian bị xoá. */
export async function deriveSessionKeys(
  privateKey: CryptoKey,
  serverPublicKeyB64: string,
  saltB64: string,
): Promise<SessionKeys> {
  const s = subtle();
  const serverKey = await s.importKey('spki', b64ToBytes(serverPublicKeyB64), { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await s.deriveBits({ name: 'ECDH', public: serverKey }, privateKey, 256));
  let okm: Uint8Array<ArrayBuffer> | null = null;
  try {
    const hkdfKey = await s.importKey('raw', shared, 'HKDF', false, ['deriveBits']);
    okm = new Uint8Array(
      await s.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: b64ToBytes(saltB64), info: utf8(HKDF_INFO) }, hkdfKey, 512),
    );
    const aesKey = await s.importKey('raw', okm.subarray(0, 32), { name: 'AES-GCM' }, false, ['decrypt']);
    const hmacKey = await s.importKey('raw', okm.subarray(32, 64), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    return { aesKey, hmacKey };
  } finally {
    shared.fill(0);
    okm?.fill(0);
  }
}

export async function sha256Hex(data: Uint8Array<ArrayBuffer>): Promise<string> {
  return toHex(await subtle().digest('SHA-256', data));
}

/** `${METHOD}:${PATH}:${TS}:${NONCE}:${SHA256_HEX(body)}` — PATH là đường dẫn API sau /api-landify, kèm query */
export async function buildCanonicalString(
  method: string,
  path: string,
  ts: string,
  nonce: string,
  body: Uint8Array<ArrayBuffer>,
): Promise<string> {
  return `${method.toUpperCase()}:${path}:${ts}:${nonce}:${await sha256Hex(body)}`;
}

export async function signRequest(
  hmacKey: CryptoKey,
  method: string,
  path: string,
  ts: string,
  nonce: string,
  body: Uint8Array<ArrayBuffer>,
): Promise<string> {
  const canonical = await buildCanonicalString(method, path, ts, nonce, body);
  return toHex(await subtle().sign('HMAC', hmacKey, utf8(canonical)));
}

export function isEncryptedPayload(value: unknown): value is EncryptedPayload {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return typeof v._p === 'string' && typeof v._i === 'string' && typeof v._t === 'string' && typeof v._ts === 'number';
}

/**
 * Giải mã AES-256-GCM. Web Crypto cần tag 16 byte NỐI VÀO CUỐI ciphertext.
 * AAD = `${nonce}:${_ts}` — response phải thuộc đúng request đã gửi (nonce) nếu không sẽ ném lỗi.
 */
export async function decryptPayload<T>(aesKey: CryptoKey, payload: EncryptedPayload, nonce: string): Promise<T> {
  const iv = b64ToBytes(payload._i);
  const tag = b64ToBytes(payload._t);
  if (iv.length !== AES_IV_BYTES || tag.length !== AES_TAG_BYTES) throw new Error('Payload mã hoá không hợp lệ.');
  const ct = b64ToBytes(payload._p);
  const sealed = new Uint8Array(ct.length + tag.length);
  sealed.set(ct);
  sealed.set(tag, ct.length);
  const plain = await subtle().decrypt(
    { name: 'AES-GCM', iv, additionalData: utf8(`${nonce}:${payload._ts}`), tagLength: AES_TAG_BYTES * 8 },
    aesKey,
    sealed,
  );
  return JSON.parse(decoder.decode(plain)) as T;
}
