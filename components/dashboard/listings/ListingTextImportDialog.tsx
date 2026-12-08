'use client';

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { formBtnGhostCls, formBtnPrimaryCls } from '@/components/dashboard/listings/form-styles';
import { parseListingDescription } from '@/lib/listing-description';
import {
  TEXT_IMPORT_MAX_CHARS,
  TEXT_IMPORT_MIN_CHARS,
  describeImport,
  type TextImportResult,
} from '@/lib/listing-text-import';

/** Hàm bóc tách văn bản → kết quả (đồng bộ, chạy trên trình duyệt) */
export type ParseListingText = (text: string) => TextImportResult;

const SparkIcon = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18" />
  </svg>
);

/** Mô tả dùng thẻ [b]…[/b] → hiển thị đậm như khi lên tin */
function DescriptionPreview({ source }: { source: string }) {
  const runs = parseListingDescription(source);
  return (
    <div className="max-h-56 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[13px] leading-6 whitespace-pre-wrap text-slate-700">
      {runs.map((run, i) => (
        <span key={i} className={run.bold ? 'font-bold text-slate-900' : run.light ? 'text-slate-500' : undefined}>
          {run.text}
        </span>
      ))}
    </div>
  );
}

/**
 * Nút + hộp thoại "Nhập tin từ văn bản": dán bài đăng thô (Facebook / Zalo…) → tự nhận diện giá,
 * diện tích, cọc, điện nước, tiện ích… → xem lại → "Điền vào form". Không tự lưu tin; người đăng luôn kiểm tra và chỉnh trên form.
 */
export function ListingTextImportButton({
  parse,
  onApply,
  multiZone = false,
  className = '',
  children = 'Nhập từ văn bản',
}: {
  parse: ParseListingText;
  /** Người đăng bấm "Điền vào form" */
  onApply: (result: TextImportResult) => void;
  /** Cơ sở nhiều khu: giá / diện tích / loại phòng nhập theo từng khu nên không điền */
  multiZone?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [phase, setPhase] = useState<'input' | 'review'>('input');
  const [result, setResult] = useState<TextImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const titleId = useId();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    const t = window.setTimeout(() => textareaRef.current?.focus(), 30);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
      window.clearTimeout(t);
    };
  }, [open, close]);

  const trimmed = text.trim();
  const tooShort = trimmed.length < TEXT_IMPORT_MIN_CHARS;

  const start = () => {
    if (tooShort) return;
    setError(null);
    try {
      setResult(parse(trimmed));
      setPhase('review');
    } catch {
      setError('Không đọc được nội dung này — hãy thử dán lại hoặc nhập thủ công.');
    }
  };

  const pasteFromClipboard = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip.trim()) setText(clip.slice(0, TEXT_IMPORT_MAX_CHARS));
      else setError('Bộ nhớ tạm đang trống — hãy sao chép bài đăng trước.');
    } catch {
      setError('Trình duyệt không cho đọc bộ nhớ tạm — hãy bấm vào ô và dán (Ctrl+V / giữ để dán).');
    }
  };

  const rows = result ? describeImport(result, { multiZone }) : [];

  const dialog = open ? (
    <div className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center sm:p-4">
      <button type="button" className="absolute inset-0 bg-slate-900/50" aria-label="Đóng" onClick={close} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-[0_12px_40px_rgba(15,23,42,0.18)] sm:max-h-[88vh] sm:rounded-2xl"
      >
        <div className="flex items-start gap-3 border-b border-slate-200 px-4 py-3 sm:px-5">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="font-display text-base font-extrabold text-[#115E59] sm:text-lg">
              Nhập tin từ văn bản
            </h2>
            <p className="mt-0.5 text-[12px] text-slate-500">
              {phase === 'review'
                ? 'Kiểm tra thông tin nhận diện được, rồi điền vào form để chỉnh tiếp.'
                : 'Dán bài đăng có sẵn (Facebook, Zalo…) — tự nhận diện giá, diện tích, cọc, điện nước, tiện ích…'}
            </p>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="Đóng"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
              <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
          {phase !== 'review' ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <label htmlFor={`${titleId}-text`} className="text-[13px] font-semibold text-slate-700">
                  Nội dung bài đăng
                </label>
                <button
                  type="button"
                  onClick={() => void pasteFromClipboard()}
                  className="text-[12px] font-semibold text-teal-700 hover:underline disabled:opacity-50"
                >
                  Dán từ bộ nhớ tạm
                </button>
              </div>
              <textarea
                id={`${titleId}-text`}
                ref={textareaRef}
                value={text}
                onChange={(e) => setText(e.target.value.slice(0, TEXT_IMPORT_MAX_CHARS))}
                rows={11}
                placeholder={
                  'VD:\nCho thuê phòng trọ gần ĐH Tây Đô, 25m2, 1,5 triệu/tháng. Cọc 1 tháng.\nĐiện 4k, nước 12k. Wifi miễn phí, không nuôi thú cưng…'
                }
                className="block w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm leading-6 text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-100 focus:outline-none disabled:bg-slate-50"
              />
              <p className="flex flex-wrap justify-between gap-x-3 text-[11.5px] text-slate-400">
                <span>Số điện thoại / Zalo trong bài sẽ không được đưa vào mô tả — thông tin liên hệ nhập riêng trong form.</span>
                <span className={tooShort && trimmed ? 'text-amber-600' : undefined}>
                  {trimmed.length.toLocaleString('vi-VN')}/{TEXT_IMPORT_MAX_CHARS.toLocaleString('vi-VN')}
                </span>
              </p>

            </>
          ) : result ? (
            <>
              {rows.length === 0 ? (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] text-amber-800">
                  Chưa nhận diện được thông tin nào — hãy kiểm tra lại nội dung dán vào.
                </p>
              ) : (
                <dl className="divide-y divide-slate-100 rounded-lg border border-slate-200 text-[13px]">
                  {rows.map(([label, value]) => (
                    <div key={label} className="grid grid-cols-[8.5rem_minmax(0,1fr)] gap-2 px-3 py-1.5 sm:grid-cols-[11rem_minmax(0,1fr)]">
                      <dt className="text-slate-500">{label}</dt>
                      <dd className="font-medium break-words text-slate-800">{value}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {multiZone ? (
                <p className="text-[12px] text-teal-800">
                  Tin nhiều khu: giá, diện tích và loại phòng nhập theo từng khu nên không được điền ở đây.
                </p>
              ) : null}
              {result.description ? (
                <div className="space-y-1">
                  <p className="text-[13px] font-semibold text-slate-700">Mô tả đã chuẩn hoá</p>
                  <DescriptionPreview source={result.description} />
                </div>
              ) : null}
              {result.warnings.length > 0 ? (
                <ul className="space-y-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12.5px] text-amber-900">
                  {result.warnings.map((w) => (
                    <li key={w}>⚠ {w}</li>
                  ))}
                </ul>
              ) : null}
              <p className="text-[12px] text-slate-500">
                Điền xong, các ô hiện có sẽ được thay bằng giá trị ở trên; ô không nhận diện được giữ nguyên. Bạn vẫn chỉnh
                được mọi thông tin trước khi đăng.
              </p>
            </>
          ) : null}

          {error ? (
            <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[13px] text-rose-700">
              {error}
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 px-4 py-3 sm:px-5">
          {phase === 'review' ? (
            <>
              <button type="button" className={formBtnGhostCls} onClick={() => setPhase('input')}>
                Sửa văn bản
              </button>
              <button
                type="button"
                className={formBtnPrimaryCls}
                onClick={() => {
                  if (result) onApply(result);
                  setOpen(false);
                  setPhase('input');
                  setResult(null);
                  setText('');
                }}
              >
                Điền vào form
              </button>
            </>
          ) : (
            <>
              <button type="button" className={formBtnGhostCls} onClick={close}>
                Huỷ
              </button>
              <button
                type="button"
                className={formBtnPrimaryCls}
                onClick={start}
                disabled={tooShort}
              >
                Nhận diện thông tin
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  ) : null;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
        className={
          className ||
          'inline-flex h-9 items-center gap-1.5 rounded-lg border border-teal-300 bg-teal-50 px-3 text-[13px] font-semibold text-[#115E59] transition hover:bg-teal-100'
        }
      >
        <SparkIcon />
        {children}
      </button>
      {dialog && typeof document !== 'undefined' ? createPortal(dialog, document.body) : null}
    </>
  );
}
