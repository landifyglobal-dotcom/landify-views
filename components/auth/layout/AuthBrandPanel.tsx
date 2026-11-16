import { AppLogo } from '@/components/layout/AppLogo';
import { BRAND_SLOGAN } from '@/lib/brand';

const FEATURES = [
  'Tìm phòng theo vùng chọn trên bản đồ Cần Thơ',
  'Đăng tin và quản lý phòng trống theo từng khu',
  'Đặt lịch xem phòng ngay trên tin đăng',
];

/** Bản đồ cách điệu: đường phố, sông và vùng chọn tìm kiếm */
function MapArt() {
  const pins = [
    [168, 196],
    [262, 150],
    [232, 262],
  ];
  return (
    <svg
      viewBox="0 0 440 620"
      preserveAspectRatio="xMidYMid slice"
      className="pointer-events-none absolute inset-0 h-full w-full"
      fill="none"
      aria-hidden
    >
      <path d="M-20 470C90 420 150 500 250 455S390 380 470 420" stroke="#CCFBF1" strokeOpacity=".16" strokeWidth="26" strokeLinecap="round" />
      <g stroke="#CCFBF1" strokeOpacity=".16" strokeWidth="2">
        <path d="M-10 80 460 170M-10 210 460 290M-10 340 460 390M60-10 130 640M200-10 250 640M340-10 370 640" />
      </g>
      {/* Dời xuống để không cắt qua logo */}
      <g transform="translate(0 62)">
      <path
        d="M118 150 214 104 322 136 340 250 268 318 150 300Z"
        fill="#FBBF24"
        fillOpacity=".14"
        stroke="#FBBF24"
        strokeWidth="2"
        strokeDasharray="7 6"
        strokeLinejoin="round"
      />
      {pins.map(([x, y]) => (
        <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
          <path d="M0 18C-9 7-13 1-13-6a13 13 0 0 1 26 0c0 7-4 13-13 24Z" fill="#fff" />
          <circle cy="-6" r="5" fill="#F59E0B" />
        </g>
      ))}
      </g>
    </svg>
  );
}

/** Cột thương hiệu của trang đăng nhập (chỉ hiện từ màn hình lg) */
export function AuthBrandPanel() {
  return (
    <aside className="relative hidden overflow-hidden bg-[linear-gradient(160deg,#0F766E_0%,#115E59_100%)] p-10 text-white lg:flex lg:flex-col lg:justify-between">
      <MapArt />
      <div className="relative">
        <AppLogo variant="full" size="xl" tone="dark" />
      </div>
      <div className="relative">
        <p className="font-display text-[1.75rem] leading-tight font-bold tracking-tight">{BRAND_SLOGAN}</p>
        <ul className="mt-5 space-y-2.5 text-sm leading-snug text-[#F0FDFA]">
          {FEATURES.map((feature) => (
            <li key={feature} className="flex items-start gap-2.5">
              <svg viewBox="0 0 16 16" className="mt-0.5 h-4 w-4 shrink-0 text-[#FBBF24]" fill="none" aria-hidden>
                <path d="m3 8.5 3.2 3.2L13 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {feature}
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
