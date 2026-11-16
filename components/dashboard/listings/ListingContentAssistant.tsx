'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState, useTransition } from 'react';
import { TurnstileWidget } from '@/components/security/TurnstileWidget';
import { TURNSTILE_ACTION_AI_CONTENT, TURNSTILE_SITE_KEY } from '@/lib/turnstile';
import {
  acceptContentDraftAction,
  createContentDraftAction,
  getPromptKitAction,
  rejectContentDraftAction,
  type ContentActionError,
  type ContentTone,
  type ListingContentDraft,
  type PromptKit,
} from '@/app/actions/listing-content.actions';
import { composeDescription } from '@/lib/listing-content';

const TONES: Array<{ value: ContentTone; label: string }> = [
  { value: 'than_thien', label: 'Thân thiện' },
  { value: 'chuyen_nghiep', label: 'Chuyên nghiệp' },
  { value: 'ngan_gon', label: 'Ngắn gọn' },
];

const inputCls =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-100';
const btn =
  'inline-flex h-9 items-center justify-center rounded-lg px-3 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50';
const primaryBtn = `${btn} bg-teal-700 text-white hover:bg-teal-800`;
const ghostBtn = `${btn} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`;

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}

function countWords(text: string) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/**
 * Trợ lý viết nội dung tin (ListingContentModule):
 * - AI tạo bản nháp → chủ tin sửa → "Dùng nội dung này" mới cập nhật tin.
 * - AI không khả dụng (hết hạn key, mất kết nối, hết hạn mức...) → hiện từ khoá + prompt
 *   để copy dán vào AI cá nhân (ChatGPT, Gemini, Claude...).
 */
export function ListingContentAssistant({
  listingId,
  onAccepted,
  beforeGenerate,
  ensureListingId,
  note,
  compact = false,
}: {
  listingId: string | null | undefined;
  /** Sau khi chấp nhận — vd. form đăng tin điền lại ô tiêu đề / mô tả */
  onAccepted?: (content: { title: string; description: string }) => void;
  /** Gọi trước khi tạo (vd. lưu nháp để AI dùng dữ liệu mới nhất) */
  beforeGenerate?: () => Promise<unknown>;
  /**
   * Form đăng tin: lưu nháp (tạo tin nếu chưa có) rồi trả id — AI đọc dữ liệu từ tin đã lưu.
   * Trả `error` → dừng, không gọi AI (tránh tạo nội dung từ dữ liệu cũ / trừ lượt vô ích).
   */
  ensureListingId?: () => Promise<{ listingId: string } | { error: string }>;
  /** Ghi chú hiển thị dưới tiêu đề (vd. AI dùng dữ liệu đã lưu) */
  note?: string | null;
  compact?: boolean;
}) {
  const router = useRouter();
  const [tone, setTone] = useState<ContentTone>('than_thien');
  const [pending, startTransition] = useTransition();
  const [draftId, setDraftId] = useState<string | null>(null);
  const [draft, setDraft] = useState<ListingContentDraft | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [issues, setIssues] = useState<string[]>([]);
  const [cached, setCached] = useState(false);
  const [error, setError] = useState<ContentActionError | null>(null);
  const [kit, setKit] = useState<PromptKit | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [withHighlights, setWithHighlights] = useState(true);
  /** Id tin của bản nháp hiện tại (form đăng tin có thể vừa tạo tin khi bấm tạo) */
  const [activeListingId, setActiveListingId] = useState<string | null>(null);
  // Turnstile chỉ chạy khi bấm tạo: form đăng tin đã có sẵn 1 ô xác minh cho nút gửi tin,
  // không hiện thêm ô thứ 2. Mỗi lần tạo gắn widget mới → token mới (token dùng 1 lần).
  const [verifying, setVerifying] = useState<{ regenerate: boolean } | null>(null);
  const tokenConsumedRef = useRef(false);

  if (!listingId && !ensureListingId) {
    return (
      <p className="rounded-lg border border-dashed border-slate-300 px-3 py-3 text-sm text-slate-500">
        Lưu nháp tin trước để dùng trợ lý viết nội dung.
      </p>
    );
  }

  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 2500);
  };

  /** Id tin đã lưu với dữ liệu mới nhất của form; null = dừng (đã hiện lỗi). */
  const resolveListingId = async (): Promise<string | null> => {
    if (ensureListingId) {
      const saved = await ensureListingId();
      if ('error' in saved) {
        setError({ ok: false, status: 400, code: 'UNKNOWN', error: saved.error });
        return null;
      }
      return saved.listingId;
    }
    await beforeGenerate?.();
    return listingId ?? null;
  };

  const generate = (regenerate: boolean) => {
    setError(null);
    setKit(null);
    tokenConsumedRef.current = false;
    setVerifying({ regenerate });
  };

  /** Có token → gọi AI ngay; xong thì gỡ widget. */
  const onTurnstileToken = (token: string | null) => {
    if (!token || !verifying || tokenConsumedRef.current) return;
    tokenConsumedRef.current = true;
    const { regenerate } = verifying;
    startTransition(async () => {
      try {
        const id = await resolveListingId();
        if (!id) return;
        const res = await createContentDraftAction(id, tone, regenerate, token);
        if (!res.ok) {
          setError(res);
          if (res.fallback) setKit(res.fallback);
          return;
        }
        setActiveListingId(id);
        setDraftId(res.draftId);
        setDraft(res.draft);
        setTitle(res.draft.title);
        setDescription(res.draft.description);
        setIssues(res.issues);
        setCached(res.cached);
      } finally {
        setVerifying(null);
      }
    });
  };

  const openKit = () => {
    setError(null);
    startTransition(async () => {
      const id = await resolveListingId();
      if (!id) return;
      const res = await getPromptKitAction(id, tone);
      if (!res.ok) setError(res);
      else setKit(res);
    });
  };

  const finalDescription = composeDescription(description, draft?.highlights ?? [], withHighlights);

  const accept = () => {
    const id = activeListingId || listingId;
    if (!draftId || !id) return;
    setError(null);
    startTransition(async () => {
      const res = await acceptContentDraftAction(id, draftId, { title, description: finalDescription });
      if (!res.ok) {
        setError(res);
        return;
      }
      if (onAccepted) onAccepted({ title: res.title.trim(), description: res.description.trim() });
      else router.refresh();
      setDraft(null);
      setDraftId(null);
      flash(
        res.statusChanged === 'pending'
          ? 'Đã cập nhật tin — tin được gửi lại chờ duyệt.'
          : 'Đã cập nhật tiêu đề & mô tả của tin.',
      );
    });
  };

  const reject = () => {
    const id = activeListingId || listingId;
    if (!draftId || !id) return;
    startTransition(async () => {
      await rejectContentDraftAction(id, draftId);
      setDraft(null);
      setDraftId(null);
      flash('Đã bỏ bản nháp.');
    });
  };

  const copy = async (key: string, text: string) => {
    if (await copyText(text)) {
      setCopied(key);
      window.setTimeout(() => setCopied((c) => (c === key ? null : c)), 1500);
    }
  };

  return (
    <section className={`space-y-3 rounded-xl border border-slate-200 bg-white ${compact ? 'p-4' : 'p-5 shadow-sm'}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">Trợ lý viết nội dung</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            AI chỉ viết bản nháp từ thông tin tin đăng — tin chỉ thay đổi khi bạn bấm &quot;Dùng nội dung này&quot;.
          </p>
          {note ? <p className="mt-1 text-xs text-amber-700">{note}</p> : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={tone}
            onChange={(e) => setTone(e.target.value as ContentTone)}
            className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-sm"
            aria-label="Giọng văn"
          >
            {TONES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            className={primaryBtn}
            disabled={pending || Boolean(verifying)}
            onClick={() => generate(false)}
          >
            {pending ? 'Đang xử lý…' : verifying ? 'Đang xác minh…' : 'Tạo nội dung bằng AI'}
          </button>
          <button type="button" className={ghostBtn} disabled={pending} onClick={openKit}>
            Từ khoá cho AI cá nhân
          </button>
        </div>
      </div>

      {/* Chống robot cho API tạo nội dung AI (NestJS kiểm tra token, action "tao-noi-dung-ai") */}
      {verifying ? (
        <div>
          <TurnstileWidget
            siteKey={TURNSTILE_SITE_KEY}
            action={TURNSTILE_ACTION_AI_CONTENT}
            onToken={onTurnstileToken}
            appearance="interaction-only"
            className="max-w-sm"
          />
          {!pending ? (
            <button
              type="button"
              onClick={() => setVerifying(null)}
              className="mt-1 text-xs font-semibold text-slate-500 hover:underline"
            >
              Huỷ
            </button>
          ) : null}
        </div>
      ) : null}

      {notice ? (
        <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{notice}</p>
      ) : null}

      {error ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          <p>{error.error}</p>
          {error.missing?.length ? (
            <ul className="mt-1 list-disc pl-5 text-xs">
              {error.missing.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      {draft ? (
        <div className="space-y-3 rounded-lg border border-teal-100 bg-teal-50/40 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>Bản nháp AI {cached ? '(đã lưu trước đó — không trừ lượt)' : ''} · sửa trực tiếp trước khi dùng</span>
            <button type="button" className="font-semibold text-teal-800 hover:underline" disabled={pending || Boolean(verifying)} onClick={() => generate(true)}>
              Tạo lại
            </button>
          </div>
          {issues.length ? (
            <ul className="space-y-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              {issues.map((i) => (
                <li key={i}>⚠ {i}</li>
              ))}
            </ul>
          ) : null}
          <label className="block space-y-1 text-sm">
            <span className="flex justify-between font-medium text-slate-700">
              Tiêu đề <span className="text-xs font-normal text-slate-500">{title.length}/70</span>
            </span>
            <input className={inputCls} value={title} maxLength={160} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label className="block space-y-1 text-sm">
            <span className="flex justify-between font-medium text-slate-700">
              Mô tả <span className="text-xs font-normal text-slate-500">{countWords(description)} từ</span>
            </span>
            <textarea className={inputCls} rows={8} value={description} onChange={(e) => setDescription(e.target.value)} />
          </label>
          {draft.highlights.length ? (
            <div className="text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium text-slate-700">Ý nổi bật</p>
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                  <input
                    type="checkbox"
                    className="h-3.5 w-3.5 accent-teal-700"
                    checked={withHighlights}
                    onChange={(e) => setWithHighlights(e.target.checked)}
                  />
                  Thêm vào cuối mô tả
                </label>
              </div>
              <ul className="mt-1 list-disc pl-5 text-slate-700">
                {draft.highlights.map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ul>
            </div>
          ) : null}
          <div className="grid gap-2 text-xs text-slate-600 sm:grid-cols-2">
            <p>
              <b>SEO title:</b> {draft.seoTitle}
            </p>
            <p>
              <b>SEO description:</b> {draft.seoDescription}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={primaryBtn}
              disabled={
                pending ||
                title.trim().length < 10 ||
                title.trim().length > 160 ||
                finalDescription.length < 30 ||
                finalDescription.length > 5000
              }
              onClick={accept}
            >
              Dùng nội dung này
            </button>
            <button type="button" className={ghostBtn} disabled={pending} onClick={reject}>
              Bỏ bản nháp
            </button>
          </div>
        </div>
      ) : null}

      {kit ? (
        <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
          <p className="text-sm text-slate-700">
            Copy <b>từ khoá</b> hoặc cả <b>prompt</b> bên dưới, dán vào AI cá nhân (ChatGPT, Gemini, Claude…) để
            tạo nội dung, rồi dán kết quả vào ô tiêu đề / mô tả của tin.
          </p>
          {kit.missing?.length ? (
            <p className="text-xs text-amber-700">Tin còn thiếu: {kit.missing.join(', ')} — nên bổ sung để nội dung chính xác hơn.</p>
          ) : null}
          <div>
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Từ khoá quan trọng</p>
              <button type="button" className="text-xs font-semibold text-teal-800 hover:underline" onClick={() => copy('keywords', kit.keywords.join(', '))}>
                {copied === 'keywords' ? 'Đã copy ✓' : 'Copy tất cả'}
              </button>
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {kit.keywords.map((k) => (
                <button
                  key={k}
                  type="button"
                  title="Bấm để copy"
                  onClick={() => copy(`kw:${k}`, k)}
                  className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                    copied === `kw:${k}` ? 'border-emerald-300 bg-emerald-50 text-emerald-700' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {copied === `kw:${k}` ? '✓ ' : ''}
                  {k}
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Prompt hoàn chỉnh</p>
              <button type="button" className="text-xs font-semibold text-teal-800 hover:underline" onClick={() => copy('prompt', kit.prompt)}>
                {copied === 'prompt' ? 'Đã copy ✓' : 'Copy prompt'}
              </button>
            </div>
            <textarea readOnly className={`${inputCls} mt-1.5 font-mono text-xs`} rows={10} value={kit.prompt} />
          </div>
        </div>
      ) : null}
    </section>
  );
}
