/**
 * nestFetch — thay `fetch` cho MỌI lời gọi từ server Next tới Nest gateway.
 * Cùng chữ ký với fetch; URL không phải Nest thì chạy như fetch thường (thay hàng loạt an toàn).
 *
 * Header ký (x-ts, x-nonce…) đổi mỗi request, mà Next 14 đưa header vào khoá data cache, nên:
 *  - Request GET muốn cache (`next.revalidate` > 0 / false, `cache: 'force-cache'`) → bọc unstable_cache
 *    theo URL (+ Authorization), chỉ request thật mới ký.
 *  - Còn lại → ký + `cache: 'no-store'` (mặc định khi không khai báo — đúng quy ước của codebase).
 *
 * Middleware (Edge) dùng signedFetch trong nest-signature.ts (không có unstable_cache).
 */
import { unstable_cache } from 'next/cache';
import { applyNestSignature, isNestUrl, parseAbsolute } from './nest-signature';

type NextFetchInit = RequestInit & { next?: { revalidate?: number | false; tags?: string[] } };

interface CachedResponse {
  status: number;
  statusText: string;
  contentType: string | null;
  body: string;
}

function cachePolicy(init: NextFetchInit): { revalidate: number | false; tags?: string[] } | null {
  const method = (init.method ?? 'GET').toUpperCase();
  if (method !== 'GET' || init.cache === 'no-store') return null;
  const r = init.next?.revalidate;
  if (r === 0) return null;
  if (typeof r === 'number' && r > 0) return { revalidate: r, tags: init.next?.tags };
  if (r === false || init.cache === 'force-cache') return { revalidate: false, tags: init.next?.tags };
  return null;
}

async function signedNoStore(url: URL, init: NextFetchInit): Promise<Response> {
  const headers = new Headers(init.headers);
  await applyNestSignature(url, init.method ?? 'GET', init.body, headers);
  const rest: RequestInit & { next?: unknown } = { ...init };
  delete rest.next;
  return fetch(url, { ...rest, headers, cache: 'no-store' });
}

export async function nestFetch(input: string | URL, init: NextFetchInit = {}): Promise<Response> {
  if (typeof window !== 'undefined') throw new Error('nestFetch chỉ chạy phía server.');
  const url = parseAbsolute(input);
  if (!url || !isNestUrl(url)) return fetch(input, init);

  const policy = cachePolicy(init);
  if (!policy) return signedNoStore(url, init);

  // Khoá cache theo người gọi (token đã băm — không đưa JWT thô vào khoá cache)
  const auth = new Headers(init.headers).get('authorization') ?? '';
  const authKey = auth
    ? Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(auth))), (b) =>
        b.toString(16).padStart(2, '0'),
      ).join('')
    : 'anon';
  const load = unstable_cache(
    async (): Promise<CachedResponse> => {
      const res = await signedNoStore(url, init);
      const body = await res.text();
      // Không cache lỗi: ném ra để lần sau gọi lại (unstable_cache không lưu khi hàm ném lỗi)
      if (!res.ok) throw Object.assign(new Error(`nest ${res.status}`), { cached: { status: res.status, statusText: res.statusText, contentType: res.headers.get('content-type'), body } });
      return { status: res.status, statusText: res.statusText, contentType: res.headers.get('content-type'), body };
    },
    ['nest-fetch', url.href, authKey],
    { revalidate: policy.revalidate, tags: policy.tags },
  );

  let data: CachedResponse;
  try {
    data = await load();
  } catch (err) {
    const cached = (err as { cached?: CachedResponse }).cached;
    if (!cached) throw err;
    data = cached;
  }
  return new Response(data.body, {
    status: data.status,
    statusText: data.statusText,
    headers: data.contentType ? { 'content-type': data.contentType } : undefined,
  });
}
