import { getPlanningApiBaseUrl } from '@/lib/planning-api';

const DEFAULT_TIMEOUT_MS = 10_000;

export type PlanningResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; error: string };

type PlanningFetchOptions = Omit<RequestInit, 'signal'> & {
  timeoutMs?: number;
};

function messageFromBody(body: unknown, fallback: string): string {
  if (body && typeof body === 'object') {
    const m = (body as { message?: unknown }).message;
    if (typeof m === 'string' && m.trim()) return m;
    if (Array.isArray(m) && m.length) return m.map(String).join('; ');
  }
  return fallback;
}

/**
 * Gọi dịch vụ quy hoạch (QUYHOACH_LANDIFY_MAIN) từ server Next. Dịch vụ này là dịch vụ NGOÀI, không xác thực:
 * không gửi token đăng nhập của Landify sang đó, không ký S2S. Việc kiểm tra quyền ADMIN làm ở Next
 * (xem planning-admin.ts) trước khi gọi hàm này.
 * Không ném lỗi: luôn trả `PlanningResult` để từng action tự quyết định hiển thị.
 */
export async function planningFetch<T>(
  path: string,
  { timeoutMs = DEFAULT_TIMEOUT_MS, headers: initHeaders, ...init }: PlanningFetchOptions = {},
): Promise<PlanningResult<T>> {
  const base = getPlanningApiBaseUrl();
  if (!base) {
    return { ok: false, status: 0, error: 'Chưa cấu hình PLANNING_API_URL cho dịch vụ quy hoạch.' };
  }

  const headers = new Headers(initHeaders);
  if (!headers.has('Accept')) headers.set('Accept', 'application/json');

  try {
    const res = await fetch(`${base}${path.startsWith('/') ? path : `/${path}`}`, {
      ...init,
      headers,
      cache: 'no-store',
      signal: AbortSignal.timeout(timeoutMs),
    });

    const text = await res.text();
    let body: unknown = null;
    if (text) {
      try {
        body = JSON.parse(text);
      } catch {
        body = null;
      }
    }

    if (!res.ok) {
      const detail = messageFromBody(body, '');
      // 401: thông báo gốc của dịch vụ ("chưa đăng nhập…") dễ gây hiểu nhầm là lỗi đăng nhập Landify → giải thích rõ
      if (res.status === 401) {
        return {
          ok: false,
          status: 401,
          error:
            'Dịch vụ quy hoạch đang bật xác thực nên từ chối yêu cầu (Landify không gửi token cho dịch vụ này). ' +
            'Cần đặt UPLOAD_AUTH_MODE=off ở dịch vụ quy hoạch rồi khởi động lại.' +
            (detail ? ` [${detail}]` : ''),
        };
      }
      const fallback =
        res.status === 403
          ? 'Bạn không có quyền với dữ liệu này.'
          : `Dịch vụ quy hoạch trả lỗi ${res.status}.`;
      return { ok: false, status: res.status, error: detail || fallback };
    }

    return { ok: true, data: body as T };
  } catch (err) {
    const timedOut = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
    return {
      ok: false,
      status: 0,
      error: timedOut
        ? 'Dịch vụ quy hoạch phản hồi quá lâu.'
        : 'Không kết nối được dịch vụ quy hoạch (kiểm tra PLANNING_API_URL và dịch vụ đã chạy chưa).',
    };
  }
}
