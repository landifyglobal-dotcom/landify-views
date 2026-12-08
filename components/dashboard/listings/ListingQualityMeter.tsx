'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import {
  getSavedListingScoreAction,
  previewListingScoreAction,
  type SavedListingScore,
} from '@/app/actions/listing-score.actions';
import {
  ITEM_STEP,
  ITEM_TIP,
  NOT_YET_COLLECTED,
  readListingScoreInput,
  type ListingScoreItem,
  type ListingScoreResult,
} from '@/lib/listing-score';


/** Class màu đặt trong components/ để Tailwind quét được (tailwind.config chỉ quét app/ và components/) */
function scoreTone(score: number): { label: string; bar: string; text: string; ring: string } {
  if (score >= 75) return { label: 'Rất tốt', bar: 'bg-emerald-500', text: 'text-emerald-700', ring: 'ring-emerald-200' };
  if (score >= 55) return { label: 'Khá', bar: 'bg-teal-500', text: 'text-teal-700', ring: 'ring-teal-200' };
  if (score >= 35) return { label: 'Trung bình', bar: 'bg-amber-500', text: 'text-amber-700', ring: 'ring-amber-200' };
  return { label: 'Cần bổ sung', bar: 'bg-rose-500', text: 'text-rose-700', ring: 'ring-rose-200' };
}

/** Đọc lại form mỗi chu kỳ: nhiều trường là input ẩn được gán bằng code (mô tả, phường, tiền) nên không phát sự kiện */
const POLL_MS = 1200;
/** Chờ người đăng ngừng gõ rồi mới chấm */
const DEBOUNCE_MS = 700;

/** Làm mới điểm đã lưu (job chấm lại chạy mỗi phút sau khi lưu tin) */
const SAVED_REFRESH_MS = 30_000;

const STEP_NAMES: Record<number, string> = { 1: 'Thông tin phòng', 2: 'Địa chỉ', 3: 'Ảnh & đăng tin' };

type Props = {
  formRef: RefObject<HTMLFormElement | null>;
  imageCount: number;
  hasVideo: boolean;
  /** Số link YouTube / TikTok — tính như có video */
  videoLinkCount?: number;
  listingId?: string | null;
  /** Form sửa tin: hiện điểm đã lưu và chênh lệch với điểm đang soạn */
  showSaved?: boolean;
  currentStep: number;
  /** Cho phép nhảy tới bước này (đăng mới: chỉ bước đã qua; sửa tin: mọi bước) */
  canJumpTo: (step: number) => boolean;
  onJump: (step: number) => void;
};

/**
 * Thanh điểm chất lượng tin — chấm nháp theo thời gian thực khi đang soạn tin (không lưu gì).
 * Tiêu chí hệ thống chưa thu thập (vị trí khi đăng, ngày chụp ảnh) hiện "Sắp có", không tính là việc cần làm.
 */
export function ListingQualityMeter({
  formRef,
  imageCount,
  hasVideo,
  videoLinkCount = 0,
  listingId,
  showSaved = false,
  currentStep,
  canJumpTo,
  onJump,
}: Props) {
  const [result, setResult] = useState<ListingScoreResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState<SavedListingScore | null>(null);
  const lastKey = useRef<string>('');
  const seq = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mediaRef = useRef({ imageCount, hasVideo, videoLinkCount, listingId });
  mediaRef.current = { imageCount, hasVideo, videoLinkCount, listingId };

  useEffect(() => {
    const run = async (input: ReturnType<typeof readListingScoreInput>) => {
      const id = ++seq.current;
      setLoading(true);
      const res = await previewListingScoreAction(input);
      if (id !== seq.current) return; // đã có lần chấm mới hơn
      setLoading(false);
      if (res) setResult(res);
    };
    const check = () => {
      const form = formRef.current;
      if (!form || document.visibilityState === 'hidden') return;
      const input = readListingScoreInput(form, mediaRef.current);
      const key = JSON.stringify(input);
      if (key === lastKey.current) return;
      lastKey.current = key;
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void run(input), result ? DEBOUNCE_MS : 0);
    };
    check();
    const iv = setInterval(check, POLL_MS);
    return () => {
      clearInterval(iv);
      if (timer.current) clearTimeout(timer.current);
    };
    // result chỉ dùng để chọn độ trễ lần đầu — không cần chạy lại effect khi có kết quả
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formRef]);

  // Điểm đã lưu: tải khi mở form, đổi tin, và làm mới định kỳ (điểm chính thức được chấm lại sau khi lưu)
  useEffect(() => {
    if (!showSaved || !listingId) {
      setSaved(null);
      return;
    }
    let alive = true;
    const load = async () => {
      if (document.visibilityState === 'hidden') return;
      const s = await getSavedListingScoreAction(listingId);
      if (alive && s) setSaved(s);
    };
    void load();
    const iv = setInterval(() => void load(), SAVED_REFRESH_MS);
    return () => {
      alive = false;
      clearInterval(iv);
    };
  }, [showSaved, listingId]);

  const score = result?.score ?? 0;
  const delta = saved && result ? Math.round(score) - Math.round(saved.score) : null;
  const tone = scoreTone(score);
  const actionable = (result?.groups ?? [])
    .flatMap((g) => g.items)
    .filter((i) => !i.met && !NOT_YET_COLLECTED.has(i.code));
  const gain = actionable.reduce((s, i) => s + (i.max - i.points), 0);
  const total = (result?.groups ?? []).reduce((s, g) => s + g.max, 0) || 100;
  const next = actionable[0];

  return (
    <section
      aria-label="Điểm chất lượng tin"
      className="rounded-xl border border-slate-200 bg-white p-3 sm:p-3.5"
    >
      <div className="flex items-center gap-3">
        <div
          className={`flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-full bg-white ring-4 ${result ? tone.ring : 'ring-slate-100'}`}
          aria-hidden
        >
          <span className={`text-[17px] font-bold leading-none tabular-nums ${result ? tone.text : 'text-slate-300'}`}>
            {result ? Math.round(score) : '–'}
          </span>
          <span className="text-[9px] font-medium text-slate-400">/100</span>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <p className="min-w-0 text-[13px] font-semibold leading-tight text-slate-800">
              Điểm chất lượng tin
              {result ? <span className={`ml-1.5 whitespace-nowrap font-semibold ${tone.text}`}>· {tone.label}</span> : null}
              {saved ? (
                <span
                  className="ml-1.5 whitespace-nowrap rounded-md bg-slate-100 px-1.5 py-0.5 align-middle text-[11px] font-medium text-slate-600"
                  title={`Điểm chính thức đã lưu, chấm lúc ${new Date(saved.scoredAt ?? '').toLocaleString('vi-VN')}`}
                >
                  Đã lưu {Math.round(saved.score)}
                  {delta != null && delta !== 0 ? (
                    <span className={`ml-1 font-semibold ${delta > 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {delta > 0 ? `+${delta}` : delta}
                    </span>
                  ) : null}
                </span>
              ) : null}
            </p>
            <span className="shrink-0 text-[11px] text-slate-400" aria-live="polite">
              {loading ? (
                'Đang chấm…'
              ) : (
                // Màn hẹp: nhường chỗ cho tiêu đề — chỉ hiện khi đang chấm
                <span className="hidden sm:inline">
                  {result ? 'Cập nhật theo nội dung bạn nhập' : 'Nhập thông tin để xem điểm'}
                </span>
              )}
            </span>
          </div>

          {/* Thanh chia 4 nhóm tiêu chí, độ rộng theo điểm tối đa của nhóm */}
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(score)}
            aria-label={`Điểm chất lượng ${Math.round(score)} trên 100`}
            className="mt-1.5 flex h-2 gap-0.5"
          >
            {(result?.groups ?? []).map((g) => (
              <div
                key={g.code}
                title={`${g.label}: ${g.score}/${g.max}`}
                className="h-full overflow-hidden rounded-full bg-slate-100"
                style={{ width: `${(g.max / total) * 100}%` }}
              >
                <div
                  className={`h-full rounded-full transition-[width] duration-500 ${tone.bar}`}
                  style={{ width: `${g.max ? (g.score / g.max) * 100 : 0}%` }}
                />
              </div>
            ))}
            {!result ? <div className="h-full w-full rounded-full bg-slate-100" /> : null}
          </div>

          {result ? (
            <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-slate-500">
              {next ? (
                <>
                  Gợi ý: <span className="text-slate-700">{ITEM_TIP[next.code] ?? next.label}</span>
                  {gain > 0 ? <span className="text-slate-400"> · còn có thể thêm {gain} điểm</span> : null}
                </>
              ) : (
                'Bạn đã làm đủ những gì có thể — tin rất đầy đủ.'
              )}
            </p>
          ) : null}
        </div>

        {result ? (
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className="shrink-0 rounded-lg border border-slate-300 px-2.5 py-1.5 text-[12px] font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            {open ? 'Thu gọn' : `Chi tiết${actionable.length ? ` (${actionable.length})` : ''}`}
          </button>
        ) : null}
      </div>

      {open && result ? (
        <div className="mt-3 grid gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2">
          {result.groups.map((g) => (
            <div key={g.code}>
              <div className="mb-1 flex items-baseline justify-between">
                <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-slate-500">{g.label}</p>
                <p className="text-[11px] font-semibold tabular-nums text-slate-500">
                  {g.score}/{g.max}
                </p>
              </div>
              <ul className="space-y-1">
                {g.items.map((item) => (
                  <ScoreRow
                    key={item.code}
                    item={item}
                    currentStep={currentStep}
                    canJumpTo={canJumpTo}
                    onJump={onJump}
                    listingId={listingId}
                  />
                ))}
              </ul>
            </div>
          ))}
          {result.flags.includes('COPIED_MEDIA') ? (
            <p className="rounded-lg bg-rose-50 px-2.5 py-1.5 text-[12px] text-rose-800 sm:col-span-2">
              Có ảnh trùng với tin của người đăng khác — hãy dùng ảnh do bạn tự chụp.
            </p>
          ) : null}
          <p className="text-[11px] leading-snug text-slate-400 sm:col-span-2">
            Điểm chỉ là chấm thử trên nội dung đang nhập; điểm chính thức được tính lại sau khi lưu tin (thường trong vòng 1 phút) — khi đó số “Đã lưu” sẽ cập nhật.
          </p>
        </div>
      ) : null}
    </section>
  );
}

function ScoreRow({
  item,
  currentStep,
  canJumpTo,
  onJump,
  listingId,
}: {
  item: ListingScoreItem;
  currentStep: number;
  canJumpTo: (step: number) => boolean;
  onJump: (step: number) => void;
  listingId?: string | null;
}) {
  const soon = NOT_YET_COLLECTED.has(item.code);
  const step = ITEM_STEP[item.code];
  const jumpable = !item.met && !soon && step != null && step !== currentStep && canJumpTo(step);
  return (
    <li className="flex items-start gap-2 text-[12px] leading-snug">
      <span
        aria-hidden
        className={`mt-px flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
          item.met ? 'bg-emerald-100 text-emerald-700' : soon ? 'bg-slate-100 text-slate-400' : 'bg-amber-100 text-amber-700'
        }`}
      >
        {item.met ? '✓' : soon ? '·' : '!'}
      </span>
      <span className="min-w-0 flex-1">
        <span className={soon ? 'text-slate-400' : 'text-slate-700'}>{item.label}</span>
        <span className="sr-only">{item.met ? ' — đạt' : soon ? ' — sắp có' : ' — chưa đạt'}</span>
        {soon ? (
          <span className="block text-[11px] text-slate-400">Sắp có — chưa tính điểm</span>
        ) : item.note ? (
          <span className="block text-[11px] text-slate-400">{item.note}</span>
        ) : null}
        {!item.met && item.code === 'gps_checkin' && listingId ? (
          <a
            href={`/dashboard/tin-dang/${listingId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-0.5 block text-left text-[11px] font-semibold text-teal-700 underline-offset-2 hover:underline"
          >
            Mở trang chi tiết để xác thực vị trí (tab mới)
          </a>
        ) : null}
        {jumpable ? (
          <button
            type="button"
            onClick={() => onJump(step)}
            className="mt-0.5 block text-left text-[11px] font-semibold text-teal-700 underline-offset-2 hover:underline"
          >
            Sửa ở bước “{STEP_NAMES[step] ?? step}”
          </button>
        ) : null}
      </span>
      <span className={`shrink-0 tabular-nums ${item.met ? 'text-emerald-700' : 'text-slate-400'}`}>
        {item.points}/{item.max}
      </span>
    </li>
  );
}
