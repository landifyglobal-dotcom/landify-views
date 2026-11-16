/**
 * Tạo nội dung tin đăng bằng AI (ListingContentModule của API).
 * AI chỉ tạo bản nháp — tin chỉ đổi khi chủ tin bấm "Dùng nội dung này" (accept).
 */

export type ContentTone = 'chuyen_nghiep' | 'than_thien' | 'ngan_gon';

export const CONTENT_TONE_OPTIONS: Array<{ value: ContentTone; label: string; hint: string }> = [
  { value: 'than_thien', label: 'Thân thiện', hint: 'Gần gũi, dễ đọc' },
  { value: 'chuyen_nghiep', label: 'Chuyên nghiệp', hint: 'Rõ ràng, đáng tin cậy' },
  { value: 'ngan_gon', label: 'Ngắn gọn', hint: 'Đi thẳng vào thông tin chính' },
];

export const DEFAULT_CONTENT_TONE: ContentTone = 'than_thien';

/** Giới hạn API khi chấp nhận bản nháp (AcceptContentDraftDto) */
export const CONTENT_ACCEPT_LIMITS = {
  titleMin: 10,
  titleMax: 160,
  descriptionMin: 30,
  descriptionMax: 5000,
  /** Khuyến nghị theo prompt — vượt chỉ cảnh báo */
  titleRecommendedMax: 70,
  descriptionRecommendedWords: [120, 200] as const,
} as const;

export type ListingContentBody = {
  title: string;
  description: string;
  highlights: string[];
  seoTitle: string;
  seoDescription: string;
};

export type ListingContentDraft = {
  draftId: string;
  draft: ListingContentBody;
  /** Cảnh báo từ API (số liệu lạ, cụm từ cấm, độ dài...) — không chặn */
  issues: string[];
  /** true = dùng lại bản nháp cùng dữ liệu (không trừ lượt) */
  cached: boolean;
  tone: ContentTone;
};

export type ListingPromptKit = {
  tone: ContentTone;
  keywords: string[];
  /** Prompt hoàn chỉnh để dán vào AI cá nhân */
  prompt: string;
  /** Trường còn thiếu để AI hệ thống tạo được nội dung */
  missing: string[];
  aiConfigured: boolean;
};

export type ContentErrorCode =
  | 'LISTING_FACTS_MISSING'
  | 'AI_QUOTA_EXCEEDED'
  | 'AI_UNAVAILABLE'
  | 'RATE_LIMITED'
  | 'TURNSTILE_FAILED'
  | 'UNKNOWN';

export type ContentActionError = {
  ok: false;
  status: number;
  code: ContentErrorCode;
  error: string;
  missing?: string[];
  /** Bộ từ khoá + prompt API gửi kèm khi AI không khả dụng / hết hạn mức */
  fallback?: ListingPromptKit | null;
};

/** "danhMuc (loại phòng)" → hướng dẫn bổ sung dễ hiểu */
export function describeMissingFact(raw: string): string {
  const key = raw.trim().split(/[\s(]/)[0];
  if (key === 'danhMuc') return 'Loại phòng — chọn ở bước 1 (hoặc loại phòng của từng khu)';
  if (key === 'khuVuc') return 'Địa chỉ — chọn phường/xã và tên đường ở bước Địa chỉ';
  if (key === 'priceText') return 'Giá thuê — nhập ở bước 1 (hoặc giá của từng khu)';
  return raw;
}

export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/** Mô tả + các ý nổi bật dạng gạch đầu dòng */
export function composeDescription(description: string, highlights: string[], withHighlights: boolean) {
  const body = description.trim();
  const items = highlights.map((h) => h.trim()).filter(Boolean);
  if (!withHighlights || items.length === 0) return body;
  return `${body}\n\nĐiểm nổi bật:\n${items.map((h) => `• ${h}`).join('\n')}`;
}

function strArr(value: unknown): string[] {
  return Array.isArray(value) ? value.map((v) => String(v ?? '').trim()).filter(Boolean) : [];
}

function asTone(value: unknown): ContentTone {
  return value === 'chuyen_nghiep' || value === 'ngan_gon' ? value : 'than_thien';
}

export function mapContentBody(raw: unknown): ListingContentBody {
  const row = (raw || {}) as Record<string, unknown>;
  return {
    title: String(row.title ?? '').trim(),
    description: String(row.description ?? '').trim(),
    highlights: strArr(row.highlights),
    seoTitle: String(row.seoTitle ?? '').trim(),
    seoDescription: String(row.seoDescription ?? '').trim(),
  };
}

export function mapContentDraft(raw: unknown): ListingContentDraft {
  const row = (raw || {}) as Record<string, unknown>;
  return {
    draftId: String(row.draftId ?? ''),
    draft: mapContentBody(row.draft),
    issues: strArr(row.issues),
    cached: row.cached === true,
    tone: asTone(row.tone),
  };
}

export function mapPromptKit(raw: unknown): ListingPromptKit | null {
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as Record<string, unknown>;
  const prompt = String(row.prompt ?? '').trim();
  if (!prompt) return null;
  return {
    tone: asTone(row.tone),
    keywords: strArr(row.keywords),
    prompt,
    missing: strArr(row.missing),
    aiConfigured: row.aiConfigured !== false,
  };
}
