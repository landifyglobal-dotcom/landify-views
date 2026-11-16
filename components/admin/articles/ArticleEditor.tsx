'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from 'react';
import {
  saveArticleAction,
  saveArticleCategoryAction,
  uploadArticleImageAction,
  type ArticleInput,
} from '@/app/actions/articles.actions';
import {
  ARTICLE_STATUS_META,
  ARTICLE_TITLE_SUFFIX,
  analyzeArticleSeo,
  articlePath,
  displayStatus,
  formatArticleDate,
  type Article,
  type ArticleCategory,
  type ArticleStatus,
  type SeoCheckLevel,
} from '@/lib/articles';
import { renderMarkdown } from '@/lib/markdown';
import { slugifyListingTitle } from '@/lib/listing-slug';

const inputCls =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:ring-2 focus:ring-teal-100 focus:outline-none';
const boxCls = 'rounded-xl border border-slate-200 bg-white shadow-sm';
const LEVEL_DOT: Record<SeoCheckLevel, string> = {
  good: 'bg-emerald-500',
  ok: 'bg-amber-400',
  bad: 'bg-rose-500',
};

/** ISO → giá trị input datetime-local (giờ máy người dùng) */
function toLocalInput(iso: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function Box({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) {
  return (
    <section className={boxCls}>
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5">
        <h2 className="text-sm font-semibold text-slate-800">{title}</h2>
        {right}
      </div>
      <div className="space-y-3 p-4">{children}</div>
    </section>
  );
}

function LengthMeter({ value, min, max }: { value: number; min: number; max: number }) {
  const pct = Math.min(100, (value / max) * 100);
  const color = value === 0 ? 'bg-slate-200' : value < min ? 'bg-amber-400' : value > max ? 'bg-rose-500' : 'bg-emerald-500';
  return (
    <div className="mt-1 flex items-center gap-2">
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="w-14 text-right text-[11px] tabular-nums text-slate-500">
        {value}/{max}
      </span>
    </div>
  );
}

export function ArticleEditor({
  article,
  categories: initialCategories,
  siteUrl,
}: {
  article: Article | null;
  categories: ArticleCategory[];
  siteUrl: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [id, setId] = useState<string | null>(article?.id ?? null);
  const [title, setTitle] = useState(article?.title ?? '');
  const [slug, setSlug] = useState(article?.slug ?? '');
  const [slugTouched, setSlugTouched] = useState(Boolean(article?.slug));
  const [editingSlug, setEditingSlug] = useState(false);
  const [content, setContent] = useState(article?.content ?? '');
  const [excerpt, setExcerpt] = useState(article?.excerpt ?? '');
  const [coverImage, setCoverImage] = useState(article?.coverImage ?? '');
  const [coverAlt, setCoverAlt] = useState(article?.coverAlt ?? '');
  const [categoryId, setCategoryId] = useState<number | null>(article?.categoryId ?? null);
  const [categories, setCategories] = useState(initialCategories);
  const [newCategory, setNewCategory] = useState('');
  const [tags, setTags] = useState<string[]>(article?.tags ?? []);
  const [tagInput, setTagInput] = useState('');
  const [seoTitle, setSeoTitle] = useState(article?.seoTitle ?? '');
  const [seoDescription, setSeoDescription] = useState(article?.seoDescription ?? '');
  const [focusKeyword, setFocusKeyword] = useState(article?.focusKeyword ?? '');
  const [canonicalUrl, setCanonicalUrl] = useState(article?.canonicalUrl ?? '');
  const [ogImage, setOgImage] = useState(article?.ogImage ?? '');
  const [noindex, setNoindex] = useState(article?.noindex ?? false);
  const [isFeatured, setIsFeatured] = useState(article?.isFeatured ?? false);
  const [status, setStatus] = useState<ArticleStatus>(article?.status ?? 'draft');
  const [publishedAt, setPublishedAt] = useState<string | null>(article?.publishedAt ?? null);
  const [publishInput, setPublishInput] = useState(toLocalInput(article?.publishedAt ?? null));
  const [tab, setTab] = useState<'write' | 'preview'>('write');
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [uploading, setUploading] = useState<'cover' | 'content' | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(Boolean(article?.canonicalUrl || article?.ogImage || article?.noindex));
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const contentFileRef = useRef<HTMLInputElement>(null);
  const coverFileRef = useRef<HTMLInputElement>(null);

  const touch = <T,>(setter: (v: T) => void) => (v: T) => {
    setter(v);
    setDirty(true);
  };

  // Slug tự sinh theo tiêu đề cho tới khi người dùng sửa slug
  const effectiveSlug = slugTouched ? slug : slugifyListingTitle(title || 'bai-viet', 190);
  const siteHost = useMemo(() => {
    try {
      return new URL(siteUrl).host;
    } catch {
      return undefined;
    }
  }, [siteUrl]);
  const preview = useMemo(() => (tab === 'preview' ? renderMarkdown(content, { siteHost }) : null), [tab, content, siteHost]);
  const seo = useMemo(
    () =>
      analyzeArticleSeo(
        { title, slug: effectiveSlug, content, excerpt, seoTitle, seoDescription, focusKeyword, coverImage, coverAlt },
        { siteHost },
      ),
    [title, effectiveSlug, content, excerpt, seoTitle, seoDescription, focusKeyword, coverImage, coverAlt, siteHost],
  );

  const scheduledFuture = publishInput ? new Date(publishInput).getTime() > Date.now() : false;
  const currentDisplay = displayStatus({ status, publishedAt });

  // Cảnh báo rời trang khi chưa lưu
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  const save = useCallback(
    (nextStatus: ArticleStatus) => {
      if (!title.trim()) {
        setError('Vui lòng nhập tiêu đề bài viết.');
        return;
      }
      setError(null);
      setNotice(null);
      const input: ArticleInput = {
        title: title.trim(),
        slug: effectiveSlug,
        content,
        excerpt,
        coverImage,
        coverAlt,
        categoryId,
        tags,
        seoTitle,
        seoDescription,
        focusKeyword,
        canonicalUrl,
        ogImage,
        noindex,
        isFeatured,
        status: nextStatus,
        publishedAt: publishInput ? new Date(publishInput).toISOString() : nextStatus === 'published' ? null : publishedAt,
      };
      startTransition(async () => {
        const res = await saveArticleAction(id, input);
        if (!res.ok) {
          setError(res.error);
          return;
        }
        const a = res.article;
        setStatus(a.status);
        setPublishedAt(a.publishedAt);
        setPublishInput(toLocalInput(a.publishedAt));
        setSlug(a.slug);
        setSlugTouched(true);
        setDirty(false);
        const ds = displayStatus(a);
        setNotice(
          ds === 'scheduled'
            ? `Đã hẹn giờ đăng lúc ${formatArticleDate(a.publishedAt, true)}.`
            : ds === 'published'
              ? 'Đã xuất bản bài viết.'
              : ds === 'trash'
                ? 'Đã chuyển vào thùng rác.'
                : 'Đã lưu nháp.',
        );
        if (!id) {
          setId(a.id);
          router.replace(`/admin/articles/${a.id}`);
        }
        if (ds === 'trash') router.push('/admin/articles?status=trash');
      });
    },
    [
      id, title, effectiveSlug, content, excerpt, coverImage, coverAlt, categoryId, tags, seoTitle,
      seoDescription, focusKeyword, canonicalUrl, ogImage, noindex, isFeatured, publishInput, publishedAt, router,
    ],
  );

  // Ctrl/⌘ + S → lưu (giữ trạng thái hiện tại)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (!pending) save(status === 'trash' ? 'draft' : status);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [save, status, pending]);

  // ── Thanh định dạng Markdown ──
  const applyFormat = (kind: string) => {
    const ta = textareaRef.current;
    if (!ta) return;
    const { selectionStart: s, selectionEnd: e, value } = ta;
    const sel = value.slice(s, e);
    let insert = sel;
    let cursorOffset: number | null = null;
    const lineStart = value.lastIndexOf('\n', s - 1) + 1;
    const prefixLines = (prefix: string | ((i: number) => string)) =>
      (sel || 'Nội dung')
        .split('\n')
        .map((l, i) => `${typeof prefix === 'function' ? prefix(i) : prefix}${l}`)
        .join('\n');
    switch (kind) {
      case 'bold':
        insert = `**${sel || 'chữ đậm'}**`;
        break;
      case 'italic':
        insert = `*${sel || 'chữ nghiêng'}*`;
        break;
      case 'h2':
      case 'h3': {
        const hashes = kind === 'h2' ? '## ' : '### ';
        const lineEnd = value.indexOf('\n', e) === -1 ? value.length : value.indexOf('\n', e);
        const line = value.slice(lineStart, lineEnd).replace(/^#{1,6}\s+/, '');
        const next = `${value.slice(0, lineStart)}${hashes}${line || 'Tiêu đề mục'}${value.slice(lineEnd)}`;
        setContent(next);
        setDirty(true);
        requestAnimationFrame(() => ta.focus());
        return;
      }
      case 'link': {
        const url = window.prompt('Địa chỉ liên kết (https://… hoặc /duong-dan-noi-bo):', '/maps');
        if (!url) return;
        insert = `[${sel || 'văn bản liên kết'}](${url.trim()})`;
        break;
      }
      case 'ul':
        insert = prefixLines('- ');
        break;
      case 'ol':
        insert = prefixLines((i) => `${i + 1}. `);
        break;
      case 'quote':
        insert = prefixLines('> ');
        break;
      case 'code':
        insert = sel.includes('\n') ? `\n\`\`\`\n${sel}\n\`\`\`\n` : `\`${sel || 'code'}\``;
        break;
      case 'hr':
        insert = `\n\n---\n\n`;
        break;
      case 'table':
        insert = `\n\n| Khu vực | Giá tham khảo | Ghi chú |\n| --- | --- | --- |\n| Ninh Kiều | 2–3 triệu | Gần trường |\n\n`;
        cursorOffset = 3;
        break;
      default:
        return;
    }
    const next = value.slice(0, s) + insert + value.slice(e);
    setContent(next);
    setDirty(true);
    requestAnimationFrame(() => {
      ta.focus();
      const pos = s + (cursorOffset ?? insert.length);
      ta.setSelectionRange(pos, pos);
    });
  };

  const upload = async (file: File, target: 'cover' | 'content') => {
    setUploading(target);
    setError(null);
    const fd = new FormData();
    fd.set('file', file);
    const res = await uploadArticleImageAction(fd);
    setUploading(null);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    if (target === 'cover') {
      setCoverImage(res.url);
      if (!coverAlt) setCoverAlt(title);
    } else {
      const ta = textareaRef.current;
      const alt = window.prompt('Mô tả ảnh (alt) — giúp SEO & người khiếm thị:', title) ?? '';
      const snippet = `\n\n![${alt.replace(/[\[\]]/g, '')}](${res.url})\n\n`;
      const pos = ta?.selectionStart ?? content.length;
      setContent(content.slice(0, pos) + snippet + content.slice(pos));
    }
    setDirty(true);
  };

  const addTag = (raw: string) => {
    const parts = raw.split(',').map((t) => t.trim()).filter(Boolean);
    if (!parts.length) return;
    setTags((prev) => {
      const seen = new Set(prev.map((t) => t.toLowerCase()));
      const next = [...prev];
      for (const p of parts) if (!seen.has(p.toLowerCase()) && next.length < 20) next.push(p.slice(0, 60));
      return next;
    });
    setTagInput('');
    setDirty(true);
  };

  const addCategory = () => {
    const name = newCategory.trim();
    if (!name) return;
    startTransition(async () => {
      const res = await saveArticleCategoryAction(null, { name });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setCategories((prev) => [...prev, res.category]);
      setCategoryId(res.category.id);
      setNewCategory('');
      setDirty(true);
    });
  };

  const publishLabel =
    status === 'published' && currentDisplay !== 'scheduled' && !scheduledFuture
      ? 'Cập nhật'
      : scheduledFuture
        ? 'Hẹn giờ đăng'
        : 'Xuất bản';
  const displayUrl = `${siteUrl.replace(/^https?:\/\//, '')} › tin-tuc › ${effectiveSlug}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/admin/articles" className="text-sm font-medium text-teal-700 hover:underline">
            ← Bài viết
          </Link>
          <h1 className="text-xl font-semibold text-slate-900">{id ? 'Sửa bài viết' : 'Viết bài mới'}</h1>
          <span className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-semibold ${ARTICLE_STATUS_META[currentDisplay].cls}`}>
            {ARTICLE_STATUS_META[currentDisplay].label}
          </span>
          {dirty ? <span className="text-xs text-amber-600">• Chưa lưu</span> : null}
        </div>
        {id && currentDisplay === 'published' ? (
          <a
            href={articlePath(slug)}
            target="_blank"
            rel="noreferrer"
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Xem bài ↗
          </a>
        ) : null}
      </div>

      {error ? <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p> : null}
      {notice ? <p className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-sm text-teal-800">{notice}</p> : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        {/* ───────── Cột chính ───────── */}
        <div className="min-w-0 space-y-5">
          <div className={`${boxCls} p-4`}>
            <input
              value={title}
              onChange={(e) => touch(setTitle)(e.target.value)}
              placeholder="Thêm tiêu đề"
              maxLength={255}
              className="w-full border-0 bg-transparent font-display text-2xl font-bold text-slate-900 placeholder:text-slate-300 focus:outline-none sm:text-3xl"
              aria-label="Tiêu đề bài viết"
            />
            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
              <span className="font-semibold text-slate-600">Đường dẫn cố định:</span>
              {editingSlug ? (
                <>
                  <span>/tin-tuc/</span>
                  <input
                    value={slug}
                    onChange={(e) => {
                      setSlug(e.target.value);
                      setSlugTouched(true);
                      setDirty(true);
                    }}
                    className="h-7 min-w-0 flex-1 rounded border border-slate-300 px-2 font-mono text-xs"
                    aria-label="Slug"
                  />
                  <button
                    type="button"
                    className="rounded border border-slate-300 px-2 py-0.5 font-semibold text-slate-700 hover:bg-slate-50"
                    onClick={() => {
                      setSlug(slugifyListingTitle(slug || title, 190));
                      setEditingSlug(false);
                    }}
                  >
                    OK
                  </button>
                </>
              ) : (
                <>
                  <span className="truncate font-mono text-teal-700">
                    {siteUrl}/tin-tuc/<b>{effectiveSlug}</b>
                  </span>
                  <button
                    type="button"
                    className="rounded border border-slate-300 px-2 py-0.5 font-semibold text-slate-700 hover:bg-slate-50"
                    onClick={() => {
                      setSlug(effectiveSlug);
                      setEditingSlug(true);
                    }}
                  >
                    Sửa
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Nội dung */}
          <div className={boxCls}>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-2 py-1.5">
              <div className="flex flex-wrap items-center gap-0.5" role="toolbar" aria-label="Định dạng">
                {(
                  [
                    ['h2', 'H2', 'Tiêu đề mục (H2)'],
                    ['h3', 'H3', 'Tiêu đề phụ (H3)'],
                    ['bold', 'B', 'Đậm'],
                    ['italic', 'I', 'Nghiêng'],
                    ['link', 'Link', 'Chèn liên kết'],
                    ['ul', '•≡', 'Danh sách'],
                    ['ol', '1≡', 'Danh sách số'],
                    ['quote', '❝', 'Trích dẫn'],
                    ['code', '</>', 'Code'],
                    ['table', '▦', 'Bảng'],
                    ['hr', '―', 'Đường kẻ'],
                  ] as const
                ).map(([kind, label, titleText]) => (
                  <button
                    key={kind}
                    type="button"
                    title={titleText}
                    aria-label={titleText}
                    disabled={tab === 'preview'}
                    onClick={() => applyFormat(kind)}
                    className={`inline-flex h-8 min-w-8 items-center justify-center rounded-md px-1.5 text-sm text-slate-700 hover:bg-slate-100 disabled:opacity-40 ${
                      kind === 'bold' ? 'font-bold' : kind === 'italic' ? 'italic' : 'font-semibold'
                    }`}
                  >
                    {label}
                  </button>
                ))}
                <button
                  type="button"
                  title="Chèn ảnh"
                  disabled={tab === 'preview' || uploading !== null}
                  onClick={() => contentFileRef.current?.click()}
                  className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-sm font-semibold text-teal-700 hover:bg-teal-50 disabled:opacity-40"
                >
                  {uploading === 'content' ? 'Đang tải…' : '+ Ảnh'}
                </button>
                <input
                  ref={contentFileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f) void upload(f, 'content');
                  }}
                />
              </div>
              <div className="inline-flex overflow-hidden rounded-lg border border-slate-200 text-xs font-semibold">
                {(['write', 'preview'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTab(t)}
                    className={`px-3 py-1.5 ${tab === t ? 'bg-teal-700 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}
                  >
                    {t === 'write' ? 'Soạn thảo' : 'Xem trước'}
                  </button>
                ))}
              </div>
            </div>
            {tab === 'write' ? (
              <textarea
                ref={textareaRef}
                value={content}
                onChange={(e) => touch(setContent)(e.target.value)}
                placeholder={'Viết nội dung bằng Markdown…\n\n## Tiêu đề mục\nĐoạn văn, **đậm**, *nghiêng*, [liên kết](/maps)\n\n- Ý 1\n- Ý 2'}
                className="block min-h-[460px] w-full resize-y border-0 bg-white px-4 py-3 font-mono text-[14px] leading-7 text-slate-800 focus:outline-none"
                aria-label="Nội dung bài viết"
              />
            ) : (
              <div className="min-h-[460px] px-5 py-4">
                {preview?.html ? (
                  <article className="article-content" dangerouslySetInnerHTML={{ __html: preview.html }} />
                ) : (
                  <p className="text-sm text-slate-400">Chưa có nội dung để xem trước.</p>
                )}
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-2 text-[11px] text-slate-500">
              <span>
                {seo.wordCount} từ · khoảng {Math.max(1, Math.round(seo.wordCount / 200))} phút đọc
              </span>
              <span>Markdown · Ctrl/⌘ + S để lưu</span>
            </div>
          </div>

          <Box title="Tóm tắt">
            <textarea
              value={excerpt}
              onChange={(e) => touch(setExcerpt)(e.target.value)}
              rows={3}
              maxLength={1000}
              placeholder="1–2 câu giới thiệu bài — hiện ở danh sách tin tức & làm mô tả dự phòng cho Google."
              className={inputCls}
            />
          </Box>

          {/* ───────── SEO (kiểu Yoast) ───────── */}
          <Box
            title="SEO"
            right={
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                <span className={`h-2.5 w-2.5 rounded-full ${LEVEL_DOT[seo.level]}`} aria-hidden />
                Điểm SEO {seo.score}/100
              </span>
            }
          >
            <label className="block text-sm">
              <span className="font-medium text-slate-700">Từ khoá chính</span>
              <input
                value={focusKeyword}
                onChange={(e) => touch(setFocusKeyword)(e.target.value)}
                maxLength={120}
                placeholder="vd. phòng trọ Ninh Kiều"
                className={`${inputCls} mt-1`}
              />
            </label>

            {/* Xem trước kết quả Google */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
              <p className="mb-1.5 text-[11px] font-semibold tracking-wide text-slate-400 uppercase">Xem trước trên Google</p>
              <div className="rounded-lg bg-white p-3 shadow-sm">
                <p className="truncate text-xs text-slate-600">{displayUrl}</p>
                <p className="mt-0.5 line-clamp-1 text-lg leading-snug text-[#1a0dab]">{seo.finalTitle}</p>
                <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-slate-600">
                  {seo.finalDescription || 'Chưa có mô tả — Google sẽ tự lấy một đoạn trong bài.'}
                </p>
              </div>
            </div>

            <label className="block text-sm">
              <span className="font-medium text-slate-700">Tiêu đề SEO</span>
              <input
                value={seoTitle}
                onChange={(e) => touch(setSeoTitle)(e.target.value)}
                maxLength={255}
                placeholder={title || 'Mặc định dùng tiêu đề bài'}
                className={`${inputCls} mt-1`}
              />
              <LengthMeter value={(seoTitle || title).trim().length} min={30} max={60} />
              <span className="text-[11px] text-slate-400">Hiển thị kèm “{ARTICLE_TITLE_SUFFIX.trim()}”.</span>
            </label>

            <label className="block text-sm">
              <span className="font-medium text-slate-700">Meta description</span>
              <textarea
                value={seoDescription}
                onChange={(e) => touch(setSeoDescription)(e.target.value)}
                rows={3}
                maxLength={320}
                placeholder="Mô tả ngắn 120–160 ký tự, có từ khoá chính, gợi người đọc bấm vào."
                className={`${inputCls} mt-1`}
              />
              <LengthMeter value={seo.finalDescription.length} min={120} max={160} />
            </label>

            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="text-xs font-semibold text-teal-700 hover:underline"
            >
              {showAdvanced ? '▾' : '▸'} Nâng cao (canonical, noindex, ảnh chia sẻ)
            </button>
            {showAdvanced ? (
              <div className="space-y-3 rounded-lg border border-slate-200 p-3">
                <label className="block text-sm">
                  <span className="font-medium text-slate-700">Canonical URL</span>
                  <input
                    value={canonicalUrl}
                    onChange={(e) => touch(setCanonicalUrl)(e.target.value)}
                    placeholder={`Mặc định: ${siteUrl}/tin-tuc/${effectiveSlug}`}
                    className={`${inputCls} mt-1 font-mono text-xs`}
                  />
                </label>
                <label className="block text-sm">
                  <span className="font-medium text-slate-700">Ảnh chia sẻ (Open Graph)</span>
                  <input
                    value={ogImage}
                    onChange={(e) => touch(setOgImage)(e.target.value)}
                    placeholder="Mặc định dùng ảnh đại diện"
                    className={`${inputCls} mt-1 font-mono text-xs`}
                  />
                </label>
                <label className="flex items-start gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4 accent-teal-700"
                    checked={noindex}
                    onChange={(e) => touch(setNoindex)(e.target.checked)}
                  />
                  <span>
                    Không cho Google index bài này (noindex)
                    <span className="block text-xs text-slate-500">Bài vẫn xem được bằng link nhưng không lên kết quả tìm kiếm / sitemap.</span>
                  </span>
                </label>
              </div>
            ) : null}

            <div>
              <p className="mb-1.5 text-sm font-medium text-slate-700">Phân tích</p>
              <ul className="space-y-1.5">
                {seo.checks.map((c) => (
                  <li key={c.id} className="flex items-start gap-2 text-sm text-slate-700">
                    <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${LEVEL_DOT[c.level]}`} aria-hidden />
                    <span>{c.text}</span>
                  </li>
                ))}
              </ul>
            </div>
          </Box>
        </div>

        {/* ───────── Cột phải ───────── */}
        <aside className="space-y-4 lg:sticky lg:top-4 lg:self-start">
          <Box title="Xuất bản">
            <dl className="space-y-1.5 text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Trạng thái</dt>
                <dd className="font-semibold text-slate-800">{ARTICLE_STATUS_META[currentDisplay].label}</dd>
              </div>
              {article?.createdAt ? (
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Tạo lúc</dt>
                  <dd className="text-slate-700">{formatArticleDate(article.createdAt, true)}</dd>
                </div>
              ) : null}
            </dl>
            <label className="block text-sm">
              <span className="text-slate-500">Ngày đăng (để trống = đăng ngay)</span>
              <input
                type="datetime-local"
                value={publishInput}
                onChange={(e) => touch(setPublishInput)(e.target.value)}
                className={`${inputCls} mt-1`}
              />
              {scheduledFuture ? (
                <span className="mt-1 block text-xs font-medium text-amber-700">Bài sẽ tự hiển thị vào thời điểm này.</span>
              ) : null}
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                className="h-4 w-4 accent-teal-700"
                checked={isFeatured}
                onChange={(e) => touch(setIsFeatured)(e.target.checked)}
              />
              Bài nổi bật (ghim đầu trang tin tức)
            </label>
            <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
              {status !== 'published' ? (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => save('draft')}
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Lưu nháp
                </button>
              ) : null}
              <button
                type="button"
                disabled={pending}
                onClick={() => save('published')}
                className="flex-1 rounded-lg bg-teal-700 px-3 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                {pending ? 'Đang lưu…' : publishLabel}
              </button>
            </div>
            {id ? (
              <div className="flex flex-wrap justify-between gap-2 text-xs">
                {status === 'published' ? (
                  <button type="button" disabled={pending} onClick={() => save('draft')} className="font-semibold text-slate-600 hover:underline">
                    Chuyển về nháp
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => {
                    if (window.confirm('Chuyển bài viết vào thùng rác?')) save('trash');
                  }}
                  className="font-semibold text-rose-600 hover:underline"
                >
                  Bỏ vào thùng rác
                </button>
              </div>
            ) : null}
          </Box>

          <Box title="Danh mục">
            <div className="max-h-48 space-y-1.5 overflow-y-auto">
              <label className="flex items-center gap-2 text-sm text-slate-600">
                <input type="radio" name="category" className="accent-teal-700" checked={categoryId === null} onChange={() => touch(setCategoryId)(null)} />
                Không phân loại
              </label>
              {categories.map((c) => (
                <label key={c.id} className="flex items-center gap-2 text-sm text-slate-800">
                  <input
                    type="radio"
                    name="category"
                    className="accent-teal-700"
                    checked={categoryId === c.id}
                    onChange={() => touch(setCategoryId)(c.id)}
                  />
                  {c.name}
                </label>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addCategory();
                  }
                }}
                placeholder="+ Danh mục mới"
                className={`${inputCls} py-1.5`}
              />
              <button
                type="button"
                onClick={addCategory}
                disabled={pending || !newCategory.trim()}
                className="rounded-lg border border-slate-300 px-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                Thêm
              </button>
            </div>
          </Box>

          <Box title="Thẻ">
            <input
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ',') {
                  e.preventDefault();
                  addTag(tagInput);
                }
              }}
              onBlur={() => addTag(tagInput)}
              placeholder="Nhập thẻ, Enter để thêm"
              className={inputCls}
            />
            {tags.length ? (
              <div className="flex flex-wrap gap-1.5">
                {tags.map((t) => (
                  <span key={t} className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-1 text-xs font-medium text-teal-800">
                    {t}
                    <button
                      type="button"
                      aria-label={`Bỏ thẻ ${t}`}
                      onClick={() => touch(setTags)(tags.filter((x) => x !== t))}
                      className="text-teal-600 hover:text-rose-600"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            ) : null}
          </Box>

          <Box title="Ảnh đại diện">
            {coverImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={coverImage} alt={coverAlt || ''} className="aspect-[1200/630] w-full rounded-lg border border-slate-200 object-cover" />
            ) : (
              <button
                type="button"
                onClick={() => coverFileRef.current?.click()}
                className="flex aspect-[1200/630] w-full items-center justify-center rounded-lg border-2 border-dashed border-slate-300 text-sm font-semibold text-teal-700 hover:bg-teal-50/50"
              >
                {uploading === 'cover' ? 'Đang tải ảnh…' : 'Đặt ảnh đại diện'}
              </button>
            )}
            <input
              ref={coverFileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) void upload(f, 'cover');
              }}
            />
            <input
              value={coverImage}
              onChange={(e) => touch(setCoverImage)(e.target.value)}
              placeholder="hoặc dán URL ảnh"
              className={`${inputCls} font-mono text-xs`}
            />
            <input
              value={coverAlt}
              onChange={(e) => touch(setCoverAlt)(e.target.value)}
              placeholder="Mô tả ảnh (alt)"
              maxLength={255}
              className={inputCls}
            />
            {coverImage ? (
              <div className="flex justify-between text-xs">
                <button type="button" onClick={() => coverFileRef.current?.click()} className="font-semibold text-teal-700 hover:underline">
                  Đổi ảnh
                </button>
                <button type="button" onClick={() => touch(setCoverImage)('')} className="font-semibold text-rose-600 hover:underline">
                  Gỡ ảnh
                </button>
              </div>
            ) : null}
            <p className="text-[11px] text-slate-400">Khuyến nghị 1200×630 px (jpg/png/webp, ≤ 5MB).</p>
          </Box>
        </aside>
      </div>
    </div>
  );
}
