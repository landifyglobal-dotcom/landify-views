'use client';

import { useCallback, useEffect, useRef, type Dispatch, type MouseEvent, type SetStateAction } from 'react';

const STORAGE_KEY = 'landify:browse-return:v1';
/** Quá lâu mới quay lại → coi như vào trang mới, không khôi phục */
const MAX_AGE_MS = 30 * 60 * 1000;
/** Chờ danh sách / gợi ý tải xong để tìm lại tin đã bấm (≈ 3 giây) */
const RETRY_MS = 100;
const RETRY_MAX = 30;

type ReturnState = {
  path: string;
  /** Vị trí cuộn lúc bấm — dự phòng khi không tìm thấy tin đã bấm */
  y: number;
  /** Số tin đang hiện ("Tải thêm" đã bấm bao nhiêu lần) */
  visibleCount: number;
  /** Tin đã bấm và khoảng cách từ mép trên màn hình tới tin — đặt lại đúng chỗ dù bố cục lệch chút */
  anchorId: string | null;
  anchorTop: number;
  at: number;
};

function readState(): ReturnState | null {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as ReturnState;
    return typeof s?.y === 'number' && typeof s.at === 'number' ? s : null;
  } catch {
    return null;
  }
}

function clearState() {
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

/**
 * Giữ vị trí danh sách tin đăng: bấm vào một tin (chi tiết / bản đồ) → ghi vị trí cuộn, số tin đang hiện
 * và tin đã bấm vào sessionStorage. Quay lại trang (nút Back hoặc link "Tin đăng trọ") → hiện lại đủ số
 * tin rồi cuộn để tin đó nằm đúng chỗ cũ. Dùng 1 lần; người dùng tự cuộn trong lúc chờ → dừng khôi phục.
 *
 * Mỗi thẻ tin trong lưới cần `data-listing-id`.
 */
export function useBrowseScrollRestore({
  visibleCount,
  setVisibleCount,
}: {
  visibleCount: number;
  setVisibleCount: Dispatch<SetStateAction<number>>;
}) {
  const visibleCountRef = useRef(visibleCount);
  visibleCountRef.current = visibleCount;

  useEffect(() => {
    const saved = readState();
    if (!saved) return;
    if (saved.path !== window.location.pathname || Date.now() - saved.at > MAX_AGE_MS) {
      clearState();
      return;
    }

    setVisibleCount((n) => Math.max(n, saved.visibleCount));

    let attempts = 0;
    let timer = 0;
    let cancelled = false;
    const stop = () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // Xong / người dùng tự cuộn → bỏ trạng thái đã lưu (chỉ khôi phục 1 lần). Không xoá khi effect bị
    // huỷ giữa chừng (React Strict Mode chạy effect 2 lần ở môi trường dev) để lần chạy sau còn dữ liệu.
    const cancel = () => {
      stop();
      clearState();
    };
    const userEvents = ['wheel', 'touchstart', 'keydown', 'mousedown'] as const;
    userEvents.forEach((ev) => window.addEventListener(ev, cancel, { passive: true, once: true }));

    const tryRestore = () => {
      if (cancelled) return;
      attempts += 1;
      const el = saved.anchorId
        ? document.querySelector<HTMLElement>(`[data-listing-id="${CSS.escape(saved.anchorId)}"]`)
        : null;
      if (el) {
        const top = el.getBoundingClientRect().top + window.scrollY - saved.anchorTop;
        window.scrollTo({ top: Math.max(0, top), behavior: 'auto' });
        cancel();
        return;
      }
      const tallEnough = document.documentElement.scrollHeight - window.innerHeight >= saved.y;
      if (attempts >= RETRY_MAX || (!saved.anchorId && tallEnough)) {
        window.scrollTo({ top: saved.y, behavior: 'auto' });
        cancel();
        return;
      }
      timer = window.setTimeout(tryRestore, RETRY_MS);
    };
    // Sau khung hình đầu: Next.js cuộn về đầu trang khi chuyển trang — khôi phục phải chạy sau đó
    const frame = window.requestAnimationFrame(() => {
      timer = window.setTimeout(tryRestore, 0);
    });

    return () => {
      window.cancelAnimationFrame(frame);
      stop();
      userEvents.forEach((ev) => window.removeEventListener(ev, cancel));
    };
  }, [setVisibleCount]);

  /** Gắn vào lưới tin (onClickCapture): ghi vị trí trước khi chuyển sang trang tin / bản đồ */
  const onGridClickCapture = useCallback((e: MouseEvent<HTMLElement>) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // mở tab mới
    const target = e.target as HTMLElement;
    const link = target.closest('a[href]');
    if (!link || link.getAttribute('target') === '_blank') return;
    const card = target.closest<HTMLElement>('[data-listing-id]');
    const state: ReturnState = {
      path: window.location.pathname,
      y: window.scrollY,
      visibleCount: visibleCountRef.current,
      anchorId: card?.dataset.listingId ?? null,
      anchorTop: card ? card.getBoundingClientRect().top : 0,
      at: Date.now(),
    };
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
  }, []);

  return { onGridClickCapture };
}
