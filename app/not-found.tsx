import Image from 'next/image';
import Link from 'next/link';
import type { Metadata } from 'next';
import { GoBackButton } from '@/components/not-found/GoBackButton';
import { BRAND_LOGO, BRAND_LOGO_SIZE, BRAND_NAME, BRAND_SLOGAN } from '@/lib/brand';
import { POLICY_PATH } from '@/lib/platform-policy';

export const metadata: Metadata = {
  // Next tự gắn noindex cho trang 404
  title: `Không tìm thấy trang | ${BRAND_NAME}`,
};

type ShortcutIcon = 'map' | 'list' | 'post' | 'help';

const SHORTCUTS: Array<{ href: string; title: string; body: string; icon: ShortcutIcon }> = [
  { href: '/maps', title: 'Bản đồ phòng trọ', body: 'Tìm phòng quanh vị trí, trường học, nơi làm việc.', icon: 'map' },
  {
    href: '/tin-dang-tro',
    title: 'Tin đăng mới nhất',
    body: 'Danh sách phòng trọ đã kiểm duyệt tại Cần Thơ.',
    icon: 'list',
  },
  {
    href: '/dashboard/tin-dang?tab=dang-tin',
    title: 'Đăng tin cho thuê',
    body: 'Chủ trọ, môi giới đăng phòng lên bản đồ.',
    icon: 'post',
  },
  { href: '/ho-tro', title: 'Trung tâm hỗ trợ', body: 'Câu hỏi thường gặp và kênh liên hệ.', icon: 'help' },
];

const ICON_PATHS: Record<ShortcutIcon, string> = {
  map: 'M9 4 3 6.5v13L9 17l6 2.5 6-2.5v-13L15 6.5 9 4Zm0 0v13m6-10.5v13',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  post: 'M12 5v14M5 12h14',
  help: 'M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2.5-3 4.5M12 18h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
};

function ShortcutGlyph({ icon }: { icon: ShortcutIcon }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={ICON_PATHS[icon]} />
    </svg>
  );
}

/** Minh hoạ: bản đồ khu phố + sông, lộ trình đứt quãng dẫn tới ghim "?" — vị trí không tồn tại */
function LostMapIllustration() {
  return (
    <svg viewBox="0 0 520 420" className="h-full w-full" aria-hidden preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="nf404Pin" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#14B8A6" />
          <stop offset="100%" stopColor="#115E59" />
        </linearGradient>
        <linearGradient id="nf404Fade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="55%" stopColor="#F8FAFC" stopOpacity="0" />
          <stop offset="100%" stopColor="#F8FAFC" stopOpacity="0.85" />
        </linearGradient>
      </defs>

      <rect width="520" height="420" fill="#EEF6F4" />
      {/* Ô phố */}
      <g fill="#FFFFFF" stroke="#DCE9E6" strokeWidth="1">
        <rect x="18" y="20" width="120" height="86" rx="10" />
        <rect x="160" y="20" width="96" height="86" rx="10" />
        <rect x="278" y="20" width="110" height="60" rx="10" />
        <rect x="410" y="20" width="96" height="120" rx="10" />
        <rect x="18" y="128" width="78" height="112" rx="10" />
        <rect x="118" y="128" width="138" height="70" rx="10" />
        <rect x="278" y="102" width="110" height="96" rx="10" />
        <rect x="410" y="162" width="96" height="78" rx="10" />
        <rect x="18" y="262" width="120" height="140" rx="10" />
        <rect x="300" y="300" width="90" height="102" rx="10" />
        <rect x="410" y="262" width="96" height="140" rx="10" />
      </g>
      {/* Công viên */}
      <rect x="118" y="214" width="62" height="26" rx="8" fill="#D1FAE5" stroke="#BBF7D0" />
      {/* Sông */}
      <path
        d="M-20 300 C 90 270, 160 330, 250 300 S 400 250, 540 268"
        fill="none"
        stroke="#BAE6FD"
        strokeWidth="38"
        strokeLinecap="round"
      />
      <path
        d="M-20 300 C 90 270, 160 330, 250 300 S 400 250, 540 268"
        fill="none"
        stroke="#E0F2FE"
        strokeWidth="2"
        strokeDasharray="10 14"
        opacity="0.9"
      />
      {/* Cầu */}
      <rect x="196" y="274" width="16" height="56" rx="3" fill="#FFFFFF" stroke="#CBD5E1" />

      {/* Ghim tin đăng khác */}
      <g fill="#0F766E">
        {[
          [70, 64],
          [208, 150],
          [456, 76],
          [350, 140],
          [62, 330],
          [458, 330],
        ].map(([x, y]) => (
          <g key={`${x}-${y}`} transform={`translate(${x} ${y})`} opacity="0.85">
            <path d="M0 -14c-6 0-10.5 4.5-10.5 10.2C-10.5 3.5 0 14 0 14s10.5-10.5 10.5-17.8C10.5-9.5 6-14 0-14Z" />
            <circle cx="0" cy="-4" r="3.6" fill="#FFFFFF" />
          </g>
        ))}
      </g>

      {/* Lộ trình đứt quãng: từ vị trí của bạn → đi lạc */}
      <path
        className="nf404-route"
        d="M96 380 C 120 330, 150 300, 204 300 S 268 250, 300 236 S 320 214, 330 206"
        fill="none"
        stroke="#F59E0B"
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray="2 12"
      />
      {/* Vị trí của bạn */}
      <circle cx="96" cy="380" r="16" fill="#3B82F6" opacity="0.16" />
      <circle cx="96" cy="380" r="7" fill="#3B82F6" stroke="#FFFFFF" strokeWidth="3" />

      {/* Ghim "?" */}
      <ellipse className="nf404-ring" cx="340" cy="214" rx="34" ry="9" fill="none" stroke="#0F766E" strokeWidth="2" />
      <ellipse cx="340" cy="214" rx="20" ry="5.5" fill="#115E59" opacity="0.14" />
      <g className="nf404-pin">
        <path
          d="M340 90c-26 0-46 20-46 46 0 33 46 76 46 76s46-43 46-76c0-26-20-46-46-46Z"
          fill="url(#nf404Pin)"
          stroke="#FFFFFF"
          strokeWidth="4"
        />
        <circle cx="340" cy="135" r="20" fill="#FFFFFF" />
        <path
          d="M333.5 129.5a6.8 6.8 0 0 1 13.2 2.2c0 4.5-6.7 5.6-6.7 10.1"
          fill="none"
          stroke="#0F766E"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <circle cx="340" cy="148.5" r="2.6" fill="#0F766E" />
      </g>

      <rect width="520" height="420" fill="url(#nf404Fade)" />
    </svg>
  );
}

export default function NotFound() {
  const year = new Date().getFullYear();
  return (
    <main className="relative flex min-h-screen flex-col overflow-hidden bg-[#F8FAFC] text-slate-900">
      <style>{`
        @keyframes nf404-up { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
        @keyframes nf404-bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-7px); } }
        @keyframes nf404-ring { 0% { transform: scale(.8); opacity: .5; } 75%, 100% { transform: scale(1.35); opacity: 0; } }
        @keyframes nf404-dash { to { stroke-dashoffset: -56; } }
        .nf404-a1 { animation: nf404-up .6s ease-out both; }
        .nf404-a2 { animation: nf404-up .6s ease-out .08s both; }
        .nf404-a3 { animation: nf404-up .6s ease-out .16s both; }
        .nf404-a4 { animation: nf404-up .6s ease-out .24s both; }
        .nf404-pin { animation: nf404-bob 3s ease-in-out infinite; transform-box: fill-box; transform-origin: bottom center; }
        .nf404-ring { animation: nf404-ring 2.6s ease-out infinite; transform-box: fill-box; transform-origin: center; }
        .nf404-route { animation: nf404-dash 2.2s linear infinite; }
        @media (prefers-reduced-motion: reduce) {
          .nf404-a1, .nf404-a2, .nf404-a3, .nf404-a4, .nf404-pin, .nf404-ring, .nf404-route { animation: none; }
        }
      `}</style>

      {/* Nền: lưới bản đồ mờ + vệt sáng thương hiệu */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: `
            radial-gradient(ellipse 60% 50% at 85% 10%, rgba(20, 184, 166, 0.12), transparent 60%),
            radial-gradient(ellipse 50% 40% at 0% 100%, rgba(245, 158, 11, 0.10), transparent 60%),
            linear-gradient(rgba(17, 94, 89, 0.035) 1px, transparent 1px),
            linear-gradient(90deg, rgba(17, 94, 89, 0.035) 1px, transparent 1px)
          `,
          backgroundSize: 'auto, auto, 44px 44px, 44px 44px',
        }}
      />

      <header className="relative z-10 border-b border-slate-200/70 bg-white/70 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <Link href="/" aria-label={`Trang chủ ${BRAND_NAME}`} className="shrink-0">
            <Image
              src={BRAND_LOGO.horizontal}
              alt={BRAND_NAME}
              width={BRAND_LOGO_SIZE.horizontal.width}
              height={BRAND_LOGO_SIZE.horizontal.height}
              className="h-9 w-auto sm:h-10"
              priority
            />
          </Link>
          <nav className="flex items-center gap-1 text-sm font-semibold sm:gap-2">
            <Link
              href="/tin-dang-tro"
              className="hidden rounded-lg px-3 py-2 text-slate-600 transition hover:bg-slate-100 hover:text-[#115E59] sm:inline-flex"
            >
              Tin đăng
            </Link>
            <Link
              href="/maps"
              className="inline-flex rounded-lg bg-[#0F766E] px-3.5 py-2 text-white transition hover:bg-[#115E59]"
            >
              Mở bản đồ
            </Link>
          </nav>
        </div>
      </header>

      <div className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12 lg:px-8 lg:py-16">
        <section className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-14">
          {/* Minh hoạ: lên trước trên mobile, bên phải trên desktop */}
          <div className="nf404-a1 relative order-first lg:order-last">
            <div className="relative aspect-[5/4] w-full overflow-hidden rounded-3xl border border-white bg-white shadow-[0_30px_80px_-40px_rgba(15,118,110,0.45)] ring-1 ring-slate-200/70 max-lg:aspect-[16/10]">
              <LostMapIllustration />
              <div className="absolute top-4 left-4 rounded-2xl border border-white/80 bg-white/80 px-4 py-2 shadow-sm backdrop-blur sm:top-5 sm:left-5">
                <p className="font-display text-4xl leading-none font-extrabold tracking-[-0.04em] text-[#115E59] sm:text-5xl">
                  404
                </p>
              </div>
              <div className="absolute right-4 bottom-4 left-4 flex items-center gap-2.5 rounded-2xl border border-white/80 bg-white/85 px-3.5 py-2.5 shadow-sm backdrop-blur sm:right-auto sm:bottom-5 sm:left-5">
                <span className="relative flex h-2.5 w-2.5 shrink-0">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-60 motion-reduce:animate-none" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-amber-500" />
                </span>
                <p className="text-xs font-semibold text-slate-700 sm:text-[13px]">
                  Vị trí không xác định <span className="font-normal text-slate-500">· đường dẫn không tồn tại</span>
                </p>
              </div>
            </div>
          </div>

          <div>
            <p className="nf404-a1 inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-bold tracking-wide text-[#0F766E]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#0F766E]" aria-hidden />
              Lỗi 404 · Không tìm thấy trang
            </p>
            <h1 className="nf404-a2 mt-4 font-display text-[2rem] leading-[1.1] font-extrabold tracking-[-0.03em] text-[#115E59] sm:text-5xl">
              Trang này không có trên bản đồ
            </h1>
            <p className="nf404-a2 mt-4 max-w-xl text-[15px] leading-7 text-slate-600 sm:text-base">
              Đường dẫn có thể đã thay đổi, tin đăng đã hết hạn hoặc được chủ tin gỡ xuống. Thử tìm lại phòng trọ bạn
              cần ngay bên dưới.
            </p>

            <form action="/tin-dang-tro" method="get" role="search" className="nf404-a3 mt-6 max-w-xl">
              <label htmlFor="nf404-q" className="sr-only">
                Tìm phòng trọ
              </label>
              <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-[0_10px_30px_-18px_rgba(15,23,42,0.35)] focus-within:border-teal-400 focus-within:ring-4 focus-within:ring-teal-100">
                <svg
                  viewBox="0 0 24 24"
                  className="ml-2.5 h-5 w-5 shrink-0 text-slate-400"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  aria-hidden
                >
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </svg>
                <input
                  id="nf404-q"
                  name="q"
                  type="search"
                  placeholder="Khu vực, tên đường…"
                  className="min-w-0 flex-1 bg-transparent py-2 text-[15px] text-slate-900 outline-none placeholder:text-slate-400"
                />
                <button
                  type="submit"
                  className="inline-flex h-10 shrink-0 items-center rounded-xl bg-[#0F766E] px-4 text-sm font-semibold text-white transition hover:bg-[#115E59]"
                >
                  Tìm phòng
                </button>
              </div>
            </form>

            <div className="nf404-a4 mt-5 flex flex-wrap items-center gap-2.5">
              <GoBackButton className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">
                <span aria-hidden>←</span> Quay lại trang trước
              </GoBackButton>
              <Link
                href="/"
                className="inline-flex h-10 items-center rounded-xl px-4 text-sm font-semibold text-[#0F766E] transition hover:bg-teal-50"
              >
                Về trang chủ
              </Link>
            </div>
          </div>
        </section>

        <section aria-labelledby="nf404-shortcuts" className="nf404-a4 mt-12 sm:mt-16">
          <h2 id="nf404-shortcuts" className="text-xs font-bold tracking-[0.16em] text-slate-400 uppercase">
            Lối tắt hữu ích
          </h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {SHORTCUTS.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="group flex h-full items-start gap-3 rounded-2xl border border-slate-200/80 bg-white/90 p-4 transition hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-[0_14px_32px_-20px_rgba(15,118,110,0.45)]"
                >
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-[#0F766E] transition group-hover:bg-[#0F766E] group-hover:text-white">
                    <ShortcutGlyph icon={item.icon} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2 text-sm font-semibold text-slate-900">
                      {item.title}
                      <span
                        className="text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-[#0F766E]"
                        aria-hidden
                      >
                        →
                      </span>
                    </span>
                    <span className="mt-0.5 block text-[13px] leading-5 text-slate-500">{item.body}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <footer className="relative z-10 border-t border-slate-200/70 bg-white/60">
        <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>
            © {year} {BRAND_NAME} · {BRAND_SLOGAN}
          </p>
          <p className="flex items-center gap-3">
            <Link href="/ho-tro" className="hover:text-[#0F766E]">
              Báo lỗi đường dẫn
            </Link>
            <span className="text-slate-300" aria-hidden>
              ·
            </span>
            <Link href={POLICY_PATH} className="hover:text-[#0F766E]">
              Chính sách & bảo mật
            </Link>
          </p>
        </div>
      </footer>
    </main>
  );
}
