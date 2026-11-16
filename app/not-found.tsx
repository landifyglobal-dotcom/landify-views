import Image from 'next/image';
import Link from 'next/link';
import { BRAND_LOGO, BRAND_LOGO_SIZE, BRAND_NAME } from '@/lib/brand';

const QUICK_LINKS = [
  { href: '/tin-dang-tro', label: 'Tin đăng phòng trọ' },
  { href: '/maps', label: 'Bản đồ tìm phòng' },
  { href: '/', label: 'Trang chủ LANDIFI' },
] as const;

export default function NotFound() {
  return (
    <main className="not-found-page relative flex min-h-screen flex-col overflow-hidden bg-[#F8FAFC] text-slate-900">
      <style>{`
        :root {
          --nf-ink: #115E59;
          --nf-blue: #0F766E;
          --nf-blue-bright: #115E59;
          --nf-yellow: #F59E0B;
          --nf-paper: #F8FAFC;
        }
        @keyframes nf-fade-up {
          from { opacity: 0; transform: translateY(16px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes nf-pin-bob {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-8px); }
        }
        @keyframes nf-pulse-ring {
          0% { transform: scale(0.85); opacity: 0.45; }
          70% { transform: scale(1.25); opacity: 0; }
          100% { transform: scale(1.25); opacity: 0; }
        }
        .nf-anim-1 { animation: nf-fade-up 0.65s ease-out both; }
        .nf-anim-2 { animation: nf-fade-up 0.7s ease-out 0.1s both; }
        .nf-anim-3 { animation: nf-fade-up 0.75s ease-out 0.2s both; }
        .nf-pin { animation: nf-pin-bob 2.8s ease-in-out infinite; transform-origin: bottom center; }
        .nf-ring {
          animation: nf-pulse-ring 2.4s ease-out infinite;
          transform-origin: center;
        }
      `}</style>

      {/* Atmosphere: soft map-grid + wash */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: `
            radial-gradient(ellipse 80% 55% at 70% 20%, rgba(15, 118, 110, 0.14), transparent 55%),
            radial-gradient(ellipse 60% 45% at 15% 85%, rgba(245, 158, 11, 0.12), transparent 50%),
            linear-gradient(180deg, #eef5fb 0%, #F8FAFC 45%, #e8f1f8 100%)
          `,
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.35]"
        style={{
          backgroundImage: `
            linear-gradient(rgba(17, 94, 89, 0.04) 1px, transparent 1px),
            linear-gradient(90deg, rgba(17, 94, 89, 0.04) 1px, transparent 1px)
          `,
          backgroundSize: '48px 48px',
          maskImage:
            'radial-gradient(ellipse 70% 60% at 50% 40%, black 20%, transparent 75%)',
        }}
      />

      <header className="relative z-10 mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-5 sm:px-6">
        <Link href="/" className="inline-flex items-center gap-2">
          <Image
            src={BRAND_LOGO.horizontal}
            alt={BRAND_NAME}
            width={BRAND_LOGO_SIZE.horizontal.width}
            height={BRAND_LOGO_SIZE.horizontal.height}
            className="h-9 w-auto"
            priority
          />
        </Link>
        <Link
          href="/tin-dang-tro"
          className="text-sm font-semibold text-[var(--nf-ink)] transition hover:text-[var(--nf-blue)]"
        >
          Tìm phòng
        </Link>
      </header>

      <section className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-4 pb-16 pt-6 text-center sm:px-6 sm:pb-20">
        {/* Visual: lost map pin */}
        <div className="nf-anim-1 relative mb-8 h-44 w-44 sm:mb-10 sm:h-52 sm:w-52">
          <svg
            viewBox="0 0 200 200"
            className="h-full w-full"
            role="img"
            aria-label="Ghim bản đồ không tìm thấy vị trí"
          >
            <defs>
              <linearGradient id="nfPin" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#115E59" />
                <stop offset="100%" stopColor="#0F766E" />
              </linearGradient>
            </defs>
            <ellipse
              className="nf-ring"
              cx="100"
              cy="168"
              rx="42"
              ry="10"
              fill="none"
              stroke="#0F766E"
              strokeWidth="2"
              opacity="0.35"
            />
            <ellipse
              cx="100"
              cy="168"
              rx="28"
              ry="7"
              fill="rgba(17, 94, 89,0.08)"
            />
            <g className="nf-pin">
              <path
                d="M100 28c-28 0-50 22-50 50 0 36 50 86 50 86s50-50 50-86c0-28-22-50-50-50z"
                fill="url(#nfPin)"
              />
              <circle cx="100" cy="76" r="18" fill="#F8FAFC" />
              <text
                x="100"
                y="84"
                textAnchor="middle"
                fill="#0F766E"
                fontSize="20"
                fontWeight="800"
                fontFamily="var(--font-display), sans-serif"
              >
                ?
              </text>
            </g>
            <circle cx="148" cy="48" r="5" fill="#F59E0B" opacity="0.9" />
            <circle cx="42" cy="58" r="3.5" fill="#F59E0B" opacity="0.55" />
          </svg>
        </div>

        <p className="nf-anim-1 mb-3 font-[family-name:var(--font-display)] text-xs font-bold uppercase tracking-[0.22em] text-[var(--nf-blue)]">
          LANDIFI
        </p>
        <h1 className="nf-anim-2 font-[family-name:var(--font-display)] text-4xl font-extrabold tracking-tight text-[var(--nf-ink)] sm:text-5xl">
          Không tìm thấy trang
        </h1>
        <p className="nf-anim-2 mx-auto mt-4 max-w-md text-base leading-relaxed text-slate-600 sm:text-lg">
          Địa chỉ có thể đã đổi, tin đăng đã bị ẩn, hoặc đường dẫn không còn tồn
          tại. Quay lại bản đồ hoặc danh sách phòng trọ Cần Thơ.
        </p>

        <div className="nf-anim-3 mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/maps"
            className="inline-flex h-11 items-center justify-center rounded-xl bg-[var(--nf-blue)] px-5 text-sm font-semibold text-white shadow-[0_12px_28px_-16px_rgba(15, 118, 110,0.85)] transition hover:bg-[var(--nf-blue-bright)]"
          >
            Mở bản đồ
          </Link>
          <Link
            href="/tin-dang-tro"
            className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-300/90 bg-white px-5 text-sm font-semibold text-[var(--nf-ink)] transition hover:border-[var(--nf-blue)]/40 hover:bg-teal-50/80"
          >
            Xem tin đăng
          </Link>
        </div>

        <nav
          aria-label="Gợi ý nhanh"
          className="nf-anim-3 mt-10 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm text-slate-500"
        >
          {QUICK_LINKS.map((link, i) => (
            <span key={link.href} className="inline-flex items-center gap-5">
              {i > 0 ? <span className="text-slate-300" aria-hidden>·</span> : null}
              <Link
                href={link.href}
                className="font-medium text-slate-600 underline-offset-4 transition hover:text-[var(--nf-blue)] hover:underline"
              >
                {link.label}
              </Link>
            </span>
          ))}
        </nav>

        <p className="nf-anim-3 mt-12 font-mono text-[11px] tracking-wider text-slate-400">
          Mã lỗi 404
        </p>
      </section>
    </main>
  );
}
