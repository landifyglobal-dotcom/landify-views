'use server';

import { nestFetch } from '@/lib/server/nest-fetch';
import { revalidatePath } from 'next/cache';
import { getAccessToken } from '@/lib/cookies';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import { headers } from 'next/headers';
import { TURNSTILE_HEADER } from '@/lib/turnstile';
import {
  describeMissingFact,
  mapContentDraft,
  mapPromptKit,
  type ContentActionError,
  type ContentErrorCode,
  type ContentTone,
  type ListingContentBody,
  type ListingPromptKit,
} from '@/lib/listing-content';

export type { ContentActionError, ContentTone } from '@/lib/listing-content';
/** Nội dung bản nháp AI (title, description, highlights, seoTitle, seoDescription) */
export type ListingContentDraft = ListingContentBody;
export type PromptKit = ListingPromptKit;

const API = `${getNestApiBaseUrl()}/listings`;
const TONES: ContentTone[] = ['chuyen_nghiep', 'than_thien', 'ngan_gon'];

const idOk = (v: string | number) => /^\d+$/.test(String(v));
const toneOk = (t: unknown): t is ContentTone => TONES.includes(t as ContentTone);

function invalid(error: string): ContentActionError {
  return { ok: false, status: 400, code: 'UNKNOWN', error };
}

function messageOf(payload: Record<string, unknown> | null, fallback: string): string {
  const msg = payload?.message;
  if (Array.isArray(msg)) return String(msg[0] ?? fallback);
  if (typeof msg === 'string' && msg.trim()) return msg.trim();
  return fallback;
}

/** Chuẩn hoá lỗi API: 422 thiếu dữ liệu, 429 hết lượt / thao tác nhanh, 502/503 AI không khả dụng. */
function toError(status: number, payload: Record<string, unknown> | null): ContentActionError {
  const apiCode = typeof payload?.code === 'string' ? payload.code : '';
  let code: ContentErrorCode = 'UNKNOWN';
  let error = messageOf(payload, `Lỗi API (${status})`);

  if (apiCode === 'TURNSTILE_FAILED') {
    // Token Turnstile thiếu / sai / đã dùng / hết hạn (5 phút) → frontend reset widget
    code = 'TURNSTILE_FAILED';
    error = 'Xác minh chống robot không thành công hoặc đã hết hạn — vui lòng xác minh lại rồi bấm tạo.';
  } else if (apiCode === 'LISTING_FACTS_MISSING' || status === 422) {
    code = 'LISTING_FACTS_MISSING';
    error = 'Tin còn thiếu thông tin để AI viết nội dung — bổ sung các mục dưới đây rồi thử lại:';
  } else if (apiCode === 'AI_QUOTA_EXCEEDED') {
    code = 'AI_QUOTA_EXCEEDED';
  } else if (apiCode === 'AI_UNAVAILABLE' || status === 502 || status === 503) {
    code = 'AI_UNAVAILABLE';
  } else if (status === 429) {
    // ThrottlerGuard của API: 5 request / phút / người
    code = 'RATE_LIMITED';
    error = 'Bạn thao tác hơi nhanh — vui lòng đợi khoảng 1 phút rồi thử lại.';
  } else if (status === 401) {
    error = 'Phiên đăng nhập đã hết hạn — vui lòng đăng nhập lại.';
  } else if (status === 403) {
    error = 'Bạn không có quyền thao tác tin đăng này.';
  }

  const missing = Array.isArray(payload?.missing)
    ? (payload!.missing as unknown[]).map((m) => describeMissingFact(String(m)))
    : undefined;

  return {
    ok: false,
    status,
    code,
    error,
    ...(missing?.length ? { missing } : {}),
    fallback: mapPromptKit(payload?.fallback),
  };
}

async function call(
  path: string,
  init: { method: 'GET' | 'POST'; body?: unknown; headers?: Record<string, string> },
): Promise<{ ok: true; status: number; data: unknown } | ContentActionError> {
  const token = getAccessToken();
  if (!token) return { ok: false, status: 401, code: 'UNKNOWN', error: 'Vui lòng đăng nhập lại.' };
  try {
    const response = await nestFetch(`${API}${path}`, {
      method: init.method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(init.headers ?? {}),
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      cache: 'no-store',
    });
    let payload: unknown = null;
    if (response.status !== 204) {
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
    }
    const row = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : null;
    if (!response.ok) return toError(response.status, row);
    return { ok: true, status: response.status, data: payload };
  } catch {
    return { ok: false, status: 0, code: 'UNKNOWN', error: 'Không kết nối được máy chủ.' };
  }
}

/** POST /listings/:id/content-drafts — tạo bản nháp bằng AI (không ghi đè tin). */
export async function createContentDraftAction(
  listingId: string,
  tone: ContentTone,
  regenerate = false,
  /** Token Cloudflare Turnstile (widget action "tao-noi-dung-ai") — bắt buộc phía API */
  turnstileToken?: string | null,
): Promise<
  | { ok: true; draftId: string; draft: ListingContentDraft; issues: string[]; cached: boolean; tone: ContentTone }
  | ContentActionError
> {
  if (!idOk(listingId)) return invalid('Tin chưa được lưu — hãy lưu nháp tin trước.');
  if (!toneOk(tone)) return invalid('Giọng văn không hợp lệ.');
  // IP thật của người dùng (server action chạy trên máy chủ Next) → Turnstile remoteip
  const h = headers();
  const clientIp = h.get('cf-connecting-ip') || h.get('x-forwarded-for')?.split(',')[0]?.trim() || '';
  const res = await call(`/${listingId}/content-drafts`, {
    method: 'POST',
    body: { tone, ...(regenerate ? { regenerate: true } : {}) },
    headers: {
      ...(turnstileToken ? { [TURNSTILE_HEADER]: turnstileToken } : {}),
      ...(clientIp ? { 'cf-connecting-ip': clientIp } : {}),
    },
  });
  if (!res.ok) return res;
  const result = mapContentDraft(res.data);
  if (!result.draftId || !result.draft.title) return invalid('AI không trả bản nháp hợp lệ — thử lại.');
  return { ok: true, ...result };
}

/** POST /listings/:id/content-drafts/:draftId/accept — cập nhật tiêu đề / mô tả của tin. */
export async function acceptContentDraftAction(
  listingId: string,
  draftId: string,
  input: { title: string; description: string },
): Promise<
  | { ok: true; issues: string[]; statusChanged: 'pending' | null; title: string; description: string }
  | ContentActionError
> {
  if (!idOk(listingId) || !idOk(draftId)) return invalid('Bản nháp không hợp lệ.');
  const title = String(input.title ?? '').trim();
  const description = String(input.description ?? '').trim();
  if (title.length < 10 || title.length > 160) return invalid('Tiêu đề cần 10–160 ký tự.');
  if (description.length < 30 || description.length > 5000) return invalid('Mô tả cần 30–5000 ký tự.');

  const res = await call(`/${listingId}/content-drafts/${draftId}/accept`, {
    method: 'POST',
    body: { title, description },
  });
  if (!res.ok) return res;
  const data = (res.data || {}) as Record<string, unknown>;
  const listing = (data.listing || {}) as Record<string, unknown>;

  revalidatePath('/dashboard/tin-dang');
  revalidatePath(`/dashboard/tin-dang/${listingId}`);
  revalidatePath(`/dashboard/tin-dang/${listingId}/edit`);
  revalidatePath('/tin-dang-tro');

  return {
    ok: true,
    issues: Array.isArray(data.issues) ? data.issues.map(String) : [],
    statusChanged: data.statusChanged === 'pending' ? 'pending' : null,
    title: String(listing.title ?? title),
    description: String(listing.description ?? description),
  };
}

/** POST /listings/:id/content-drafts/:draftId/reject — API trả 204. */
export async function rejectContentDraftAction(
  listingId: string,
  draftId: string,
): Promise<{ ok: true } | ContentActionError> {
  if (!idOk(listingId) || !idOk(draftId)) return invalid('Bản nháp không hợp lệ.');
  const res = await call(`/${listingId}/content-drafts/${draftId}/reject`, { method: 'POST' });
  return res.ok ? { ok: true } : res;
}

/** GET /listings/:id/content-drafts/prompt-kit — từ khoá + prompt; không gọi AI, không trừ lượt. */
export async function getPromptKitAction(
  listingId: string,
  tone: ContentTone,
): Promise<({ ok: true } & PromptKit) | ContentActionError> {
  if (!idOk(listingId)) return invalid('Tin chưa được lưu — hãy lưu nháp tin trước.');
  const qs = toneOk(tone) ? `?tone=${tone}` : '';
  const res = await call(`/${listingId}/content-drafts/prompt-kit${qs}`, { method: 'GET' });
  if (!res.ok) return res;
  const kit = mapPromptKit(res.data);
  if (!kit) return invalid('API không trả bộ từ khoá hợp lệ.');
  return {
    ok: true,
    ...kit,
    missing: kit.missing.map(describeMissingFact),
  };
}
