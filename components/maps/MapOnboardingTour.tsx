'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/** Đã xem hướng dẫn bản đồ (localStorage) — đổi version khi nội dung hướng dẫn thay đổi lớn */
export const MAP_TOUR_STORAGE_KEY = 'landify-map-tour-v1';

export function hasSeenMapTour(): boolean {
  try {
    return window.localStorage.getItem(MAP_TOUR_STORAGE_KEY) === 'done';
  } catch {
    return true; // chặn storage → không tự bật mỗi lần vào trang
  }
}

export function markMapTourSeen() {
  try {
    window.localStorage.setItem(MAP_TOUR_STORAGE_KEY, 'done');
  } catch {
    /* ignore */
  }
}

export type MapTourStep = {
  id: string;
  /** Giá trị data-tour của phần tử cần làm nổi bật; không có / đang ẩn → thẻ ở giữa màn hình */
  target?: string;
  title: string;
  body: ReactNode;
  /** Hình minh hoạ nhỏ cho bước không có phần tử (vd. ghim trên bản đồ) */
  art?: ReactNode;
};

type Rect = { top: number; left: number; width: number; height: number };

const PAD = 6;
const CARD_W = 340;
const GAP = 14;

function findTarget(target?: string): HTMLElement | null {
  if (!target) return null;
  const nodes = document.querySelectorAll<HTMLElement>(`[data-tour="${target}"]`);
  for (const el of nodes) {
    const r = el.getBoundingClientRect();
    const visible =
      r.width > 0 &&
      r.height > 0 &&
      r.bottom > 0 &&
      r.right > 0 &&
      r.top < window.innerHeight &&
      r.left < window.innerWidth &&
      getComputedStyle(el).visibility !== 'hidden';
    if (visible) return el;
  }
  return null;
}

function rectOf(el: HTMLElement): Rect {
  const r = el.getBoundingClientRect();
  // Phần tử lớn (panel, bảng) → cắt theo khung nhìn
  const top = Math.max(r.top - PAD, 4);
  const left = Math.max(r.left - PAD, 4);
  const bottom = Math.min(r.bottom + PAD, window.innerHeight - 4);
  const right = Math.min(r.right + PAD, window.innerWidth - 4);
  return { top, left, width: right - left, height: bottom - top };
}

/** Đặt thẻ cạnh vùng nổi bật: ưu tiên bên phải → trái → dưới → trên; luôn nằm trong màn hình */
function placeCard(rect: Rect, cardH: number): { top: number; left: number; side: 'right' | 'left' | 'bottom' | 'top' } {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const w = Math.min(CARD_W, vw - 24);
  const clampTop = (t: number) => Math.min(Math.max(t, 12), Math.max(12, vh - cardH - 12));
  const clampLeft = (l: number) => Math.min(Math.max(l, 12), Math.max(12, vw - w - 12));
  if (rect.left + rect.width + GAP + w <= vw - 12 && vw >= 640) {
    return { side: 'right', left: rect.left + rect.width + GAP, top: clampTop(rect.top + rect.height / 2 - cardH / 2) };
  }
  if (rect.left - GAP - w >= 12 && vw >= 640) {
    return { side: 'left', left: rect.left - GAP - w, top: clampTop(rect.top + rect.height / 2 - cardH / 2) };
  }
  if (rect.top + rect.height + GAP + cardH <= vh - 12) {
    return { side: 'bottom', top: rect.top + rect.height + GAP, left: clampLeft(rect.left + rect.width / 2 - w / 2) };
  }
  return { side: 'top', top: clampTop(rect.top - GAP - cardH), left: clampLeft(rect.left + rect.width / 2 - w / 2) };
}

/**
 * Hướng dẫn từng bước cho khách lần đầu vào bản đồ: làm tối màn hình, khoét sáng phần tử
 * đang giới thiệu (data-tour="…"), thẻ giải thích đặt cạnh. Bước có phần tử đang ẩn → thẻ ở giữa.
 * Phím: → / Enter tiếp, ← quay lại, Esc bỏ qua.
 */
export function MapOnboardingTour({
  steps,
  onClose,
}: {
  steps: MapTourStep[];
  /** completed = đi hết các bước (false = bỏ qua giữa chừng) */
  onClose: (completed: boolean) => void;
}) {
  const [mounted, setMounted] = useState(false);
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [cardH, setCardH] = useState(220);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const primaryRef = useRef<HTMLButtonElement | null>(null);
  const step = steps[Math.min(index, steps.length - 1)]!;
  const isFirst = index === 0;
  const isLast = index >= steps.length - 1;

  useEffect(() => setMounted(true), []);

  // Theo dõi vị trí phần tử (panel trượt, đổi kích thước, cuộn) — cập nhật mỗi khung hình khi đang mở
  useEffect(() => {
    let raf = 0;
    let last = '';
    const tick = () => {
      const el = findTarget(step.target);
      const next = el ? rectOf(el) : null;
      const key = next ? `${next.top}|${next.left}|${next.width}|${next.height}` : 'none';
      if (key !== last) {
        last = key;
        setRect(next);
      }
      raf = window.requestAnimationFrame(tick);
    };
    const el = findTarget(step.target);
    el?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    tick();
    return () => window.cancelAnimationFrame(raf);
  }, [step.target]);

  useLayoutEffect(() => {
    if (cardRef.current) setCardH(cardRef.current.offsetHeight);
  }, [index, rect, mounted]);

  useEffect(() => {
    primaryRef.current?.focus({ preventScroll: true });
  }, [index, mounted]);

  const next = useCallback(() => {
    if (isLast) onClose(true);
    else setIndex((i) => i + 1);
  }, [isLast, onClose]);
  const back = useCallback(() => setIndex((i) => Math.max(0, i - 1)), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose(false);
      else if (e.key === 'ArrowRight') next();
      else if (e.key === 'ArrowLeft') back();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [back, next, onClose]);

  const position = useMemo(() => (rect ? placeCard(rect, cardH) : null), [rect, cardH]);

  if (!mounted) return null;

  const centered = !position;
  const cardStyle = centered
    ? undefined
    : { top: position.top, left: position.left, width: Math.min(CARD_W, window.innerWidth - 24) };

  return createPortal(
    <div className="fixed inset-0 z-[1200]" role="presentation">
      {/* Chặn thao tác với bản đồ trong lúc hướng dẫn */}
      <div className="absolute inset-0" aria-hidden />
      {/* Lớp tối + vùng sáng quanh phần tử đang giới thiệu */}
      {rect ? (
        <div
          className="pointer-events-none absolute rounded-xl ring-2 ring-[#FACC15] transition-all duration-300 ease-out"
          style={{
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
            boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.62)',
          }}
          aria-hidden
        />
      ) : (
        <div className="pointer-events-none absolute inset-0 bg-slate-950/60 transition-opacity" aria-hidden />
      )}

      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="map-tour-title"
        aria-describedby="map-tour-body"
        className={`absolute overflow-hidden rounded-2xl bg-white text-slate-900 shadow-[0_24px_60px_rgba(15,23,42,0.45)] transition-[top,left] duration-300 ease-out ${
          centered ? 'top-1/2 left-1/2 w-[min(26rem,calc(100vw-1.5rem))] -translate-x-1/2 -translate-y-1/2' : ''
        }`}
        style={cardStyle}
      >
        {isFirst ? (
          <div className="relative overflow-hidden bg-gradient-to-br from-[#0a2342] via-[#0d2e5c] to-[#115E59] px-5 pt-5 pb-4 text-white">
            <div className="pointer-events-none absolute -top-10 -right-10 h-32 w-32 rounded-full bg-yellow-300/20 blur-2xl" aria-hidden />
            <p className="relative text-[11px] font-bold tracking-[0.14em] text-teal-200 uppercase">Hướng dẫn nhanh · 1 phút</p>
          </div>
        ) : null}
        {step.art && centered ? <div className="flex justify-center bg-slate-50 px-5 pt-5 pb-3">{step.art}</div> : null}

        <div className="px-5 pt-4 pb-3" aria-live="polite">
          <h2 id="map-tour-title" className="text-[16px] leading-snug font-bold">
            {step.title}
          </h2>
          <div id="map-tour-body" className="mt-1.5 text-[13.5px] leading-relaxed text-slate-600">
            {step.body}
          </div>
        </div>

        <div className="flex items-center gap-2 border-t border-slate-100 px-4 py-3">
          {/* Tiến độ */}
          <div className="flex min-w-0 flex-1 items-center gap-1" aria-label={`Bước ${index + 1} / ${steps.length}`}>
            {steps.map((s, i) => (
              <span
                key={s.id}
                className={`h-1.5 rounded-full transition-all ${
                  i === index ? 'w-5 bg-[#115E59]' : i < index ? 'w-1.5 bg-[#115E59]/45' : 'w-1.5 bg-slate-200'
                }`}
                aria-hidden
              />
            ))}
          </div>
          {!isLast ? (
            <button
              type="button"
              onClick={() => onClose(false)}
              className="h-9 shrink-0 rounded-lg px-2.5 text-[13px] font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-700"
            >
              Bỏ qua
            </button>
          ) : null}
          {!isFirst ? (
            <button
              type="button"
              onClick={back}
              className="h-9 shrink-0 rounded-lg px-3 text-[13px] font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
            >
              Trước
            </button>
          ) : null}
          <button
            ref={primaryRef}
            type="button"
            onClick={next}
            className="h-9 shrink-0 rounded-lg bg-[#115E59] px-3.5 text-[13px] font-bold text-white shadow-sm hover:brightness-110"
          >
            {isFirst ? 'Bắt đầu' : isLast ? 'Bắt đầu tìm trọ' : 'Tiếp'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/* ------------------------------------------------------------ nội dung */

function Bullets({ items }: { items: ReactNode[] }) {
  return (
    <ul className="mt-2 space-y-1.5">
      {items.map((item, i) => (
        <li key={i} className="flex gap-2">
          <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#14B8A6]" aria-hidden />
          <span className="min-w-0">{item}</span>
        </li>
      ))}
    </ul>
  );
}

/** Minh hoạ 3 mức hiển thị tin: thu nhỏ = ghim logo → phóng to = nhãn giá; vòng số = cụm tin */
function MarkersArt() {
  const Stage = ({ label, children }: { label: string; children: ReactNode }) => (
    <div className="flex w-[5.6rem] flex-col items-center gap-1.5">
      <div className="flex h-14 w-full items-center justify-center rounded-xl bg-[#E2F3EE]">{children}</div>
      <span className="text-center text-[10.5px] leading-tight font-semibold text-slate-500">{label}</span>
    </div>
  );
  return (
    <div className="flex items-start gap-2" aria-hidden>
      <Stage label="Thu nhỏ: ghim tin">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/assets/png/marker-pin-128.png" alt="" className="h-9 w-auto drop-shadow" />
      </Stage>
      <Stage label="Nhiều tin gần nhau">
        <span className="inline-flex h-9 w-9 items-center justify-center rounded-full border-[3px] border-white bg-[#F59E0B] text-[13px] font-extrabold text-slate-900 shadow">
          12
        </span>
      </Stage>
      <Stage label="Phóng to: nhãn giá">
        <span className="relative inline-flex rounded-full bg-[#115E59] px-2.5 py-1 text-[11.5px] font-bold text-white shadow">
          2,5 tr
          <span className="absolute -bottom-1 left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 bg-[#115E59]" />
        </span>
      </Stage>
    </div>
  );
}

/**
 * Các bước hướng dẫn theo thiết bị. Bước nhắm vào phần tử không có trên trang (vd. chưa có lớp tiện ích)
 * được bỏ khi bắt đầu.
 */
export function buildMapTourSteps({ isMobile, isLoggedIn }: { isMobile: boolean; isLoggedIn: boolean }): MapTourStep[] {
  const welcome: MapTourStep = {
    id: 'welcome',
    title: 'Chào mừng bạn đến bản đồ phòng trọ Cần Thơ',
    body: (
      <>
        Tìm phòng theo đúng vị trí thực tế, so sánh giá và tiện ích xung quanh trước khi đi xem phòng.
        <Bullets
          items={[
            'Xem tin đăng ngay trên bản đồ, kèm giá thuê',
            'Lọc theo khu vực, giá, loại phòng, tiện nghi',
            'Tìm quanh trường học, nơi làm việc theo bán kính',
            'Nhận email khi có phòng mới phù hợp',
          ]}
        />
      </>
    ),
  };
  const markers: MapTourStep = {
    id: 'markers',
    title: 'Tin đăng trên bản đồ',
    art: <MarkersArt />,
    body: (
      <Bullets
        items={[
          <>Mỗi <b>ghim</b> là một tin đăng — bấm vào để xem nhanh ảnh, giá và vị trí.</>,
          <><b>Phóng to</b> khu vực để ghim chuyển thành <b>nhãn giá thuê</b>, dễ so sánh hơn.</>,
          <>Vòng tròn có <b>số</b> gom nhiều tin gần nhau — bấm vào để tách ra.</>,
          isMobile ? 'Kéo một ngón để di chuyển, chụm/mở hai ngón để thu phóng.' : 'Kéo để di chuyển, lăn chuột để thu phóng.',
        ]}
      />
    ),
  };
  const done: MapTourStep = {
    id: 'done',
    title: 'Bạn đã sẵn sàng!',
    body: (
      <>
        Bắt đầu bằng cách chọn khu vực bạn muốn ở, hoặc ghim một điểm (trường, công ty) để tìm phòng quanh đó.
        <span className="mt-2 block rounded-lg bg-[#F0FDFA] px-3 py-2 text-[12.5px] text-[#115E59]">
          Xem lại hướng dẫn bất cứ lúc nào: {isMobile ? <>mở <b>Menu</b> → <b>Hướng dẫn sử dụng</b></> : <>bấm nút <b>?</b> ở thanh bên trái</>}.
        </span>
      </>
    ),
  };

  if (isMobile) {
    return [
      welcome,
      {
        id: 'sheet',
        target: 'list-panel',
        title: 'Danh sách tin',
        body: (
          <Bullets
            items={[
              <>Kéo <b>thanh nắm</b> ở trên cùng để mở rộng hoặc thu nhỏ danh sách.</>,
              'Gõ địa chỉ, tên đường vào ô tìm nhanh; chọn cách sắp xếp (mới nhất, giá…).',
              'Chạm vào tin để xem ảnh, giá, chi phí và liên hệ chủ nhà.',
            ]}
          />
        ),
      },
      markers,
      {
        id: 'menu',
        target: 'mobile-menu',
        title: 'Menu chức năng',
        body: (
          <Bullets
            items={[
              <><b>Bộ lọc</b>: khu vực, giá, diện tích, loại phòng, tiện nghi.</>,
              <><b>Tìm trọ</b>: lưu tiêu chí, nhận email khi có phòng mới.</>,
              <><b>Yêu thích</b>, <b>Tiện ích xung quanh</b> (trường, chợ, bệnh viện…).</>,
              <><b>Công cụ</b>: ghim điểm tìm theo bán kính, vẽ vùng, đo khoảng cách.</>,
              isLoggedIn ? <><b>Tài khoản</b> và thông báo của bạn.</> : <><b>Đăng nhập</b> để lưu yêu thích và nhận thông báo.</>,
            ]}
          />
        ),
      },
      done,
    ];
  }

  return [
    welcome,
    {
      id: 'list',
      target: 'list-panel',
      title: 'Danh sách tin theo bộ lọc',
      body: (
        <Bullets
          items={[
            'Ô tìm nhanh: gõ địa chỉ, tên đường, tiêu đề tin.',
            'Sắp xếp theo nổi bật, mới nhất, giá, diện tích; lướt xuống để xem thêm.',
            'Bấm vào tin để xem chi tiết — vị trí trên bản đồ được làm nổi bật.',
            <>Cuối danh sách có mục <b>Tìm nhanh</b> theo loại hình, khoảng giá, tiện ích.</>,
          ]}
        />
      ),
    },
    markers,
    {
      id: 'filters',
      target: 'rail-filters',
      title: 'Bộ lọc',
      body: (
        <>
          Thu hẹp kết quả theo <b>xã/phường</b>, <b>loại phòng</b>, <b>khoảng giá</b>, <b>diện tích</b>, <b>phí dịch vụ</b> và{' '}
          <b>tiện nghi</b> (máy lạnh, WC riêng, chỗ để xe…). Địa chỉ trang tự cập nhật theo bộ lọc — sao chép để chia sẻ.
        </>
      ),
    },
    {
      id: 'tools',
      target: 'map-tools',
      title: 'Công cụ trên bản đồ',
      body: (
        <Bullets
          items={[
            <><b>Ghim vị trí</b>: chọn một điểm (trường, công ty) và bán kính 1–7 km để tìm phòng quanh đó.</>,
            <><b>Vẽ vùng</b>: khoanh khu vực bạn muốn ở.</>,
            <><b>Đo khoảng cách</b> giữa hai điểm.</>,
            <><b>Lớp dữ liệu</b>: bật/tắt nhãn giá, ranh xã/phường, tiện ích.</>,
          ]}
        />
      ),
    },
    {
      id: 'utilities',
      target: 'rail-utilities',
      title: 'Tiện ích xung quanh',
      body: 'Hiện trường học, chợ, siêu thị, bệnh viện, công viên… quanh khu trọ để đánh giá độ tiện lợi.',
    },
    {
      id: 'search-alert',
      target: 'rail-search-alert',
      title: 'Tìm trọ — nhận phòng mới qua email',
      body: (
        <>
          Lưu tiêu chí (khu vực hoặc bán kính, giá, tiện nghi). Khi có tin <b>mới đăng</b> phù hợp, hệ thống gửi thông báo và email
          cho bạn.{isLoggedIn ? '' : ' Cần đăng nhập để sử dụng.'}
        </>
      ),
    },
    {
      id: 'favorites',
      target: 'rail-favorites',
      title: 'Tin yêu thích',
      body: 'Bấm biểu tượng trái tim trên tin để lưu lại, xem và so sánh các phòng đã lưu tại đây.',
    },
    {
      id: 'post',
      target: 'rail-post',
      title: 'Đăng tin cho thuê',
      body: 'Bạn có phòng cho thuê? Đăng tin và ghim đúng vị trí để tiếp cận người đang tìm trọ — tin đầu tiên miễn phí.',
    },
    {
      id: 'account',
      target: 'rail-account',
      title: isLoggedIn ? 'Tài khoản & thông báo' : 'Đăng nhập',
      body: isLoggedIn
        ? 'Xem thông báo, quản lý yêu cầu Tìm trọ, tin đăng và hỗ trợ (Zalo, hotline) ngay trên bản đồ.'
        : 'Đăng nhập để lưu tin yêu thích, đăng ký Tìm trọ và nhận thông báo. Mục này cũng có liên hệ hỗ trợ Zalo, hotline.',
    },
    done,
  ];
}

/** Chỉ giữ bước có phần tử hiển thị (hoặc bước không cần phần tử) */
export function availableTourSteps(steps: MapTourStep[]): MapTourStep[] {
  return steps.filter((s) => !s.target || findTarget(s.target));
}
