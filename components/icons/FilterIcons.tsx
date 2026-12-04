/**
 * Bộ icon bộ lọc dùng chung (/maps, /tin-dang-tro, form Tìm trọ): nét 1.8, đầu tròn, viewBox 24.
 * - FilterIcon: tiêu đề mục lọc (khu vực, giá, diện tích…)
 * - AmenityIcon / RoomTypeIcon / AmenityGroupIcon: nhận nhãn tiếng Việt (admin có thể thêm nhãn mới)
 *   → khớp theo từ khoá, không khớp thì dùng icon mặc định.
 */
import type { ReactNode } from 'react';

function Svg({ children, className = 'h-4 w-4' }: { children: ReactNode; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {children}
    </svg>
  );
}

/* ------------------------------------------------------------ glyph set */

const GLYPHS = {
  // --- Mục lọc ---
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m20 20-4.2-4.2" />
    </>
  ),
  /** Máy quay — tin có video */
  video: (
    <>
      <rect x="3" y="6.5" width="12.5" height="11" rx="2" />
      <path d="m15.5 10.5 5-3v9l-5-3" />
    </>
  ),
  sliders: (
    <>
      <path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" />
      <circle cx="15" cy="6" r="2" />
      <circle cx="9" cy="12" r="2" />
      <circle cx="17" cy="18" r="2" />
    </>
  ),
  pin: (
    <>
      <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 1 1 13 0c0 5.4-6.5 11-6.5 11Z" />
      <circle cx="12" cy="10" r="2.4" />
    </>
  ),
  radius: (
    <>
      <circle cx="12" cy="12" r="8.5" strokeDasharray="2.5 2.5" />
      <circle cx="12" cy="12" r="1.6" />
      <path d="M12 12h6" />
    </>
  ),
  door: (
    <>
      <path d="M6 21V4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21M3.5 21h17" />
      <path d="M14.5 12.5h.01" strokeWidth="2.6" />
    </>
  ),
  banknote: (
    <>
      <rect x="2.5" y="6" width="19" height="12" rx="2" />
      <circle cx="12" cy="12" r="2.6" />
      <path d="M6 9.5h.01M18 14.5h.01" strokeWidth="2.6" />
    </>
  ),
  area: (
    <>
      <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
      <path d="M9 9h6v6H9z" strokeDasharray="2 2" />
    </>
  ),
  receipt: (
    <>
      <path d="M6 3h12v18l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4L6 21Z" />
      <path d="M9 8h6M9 12h6M9 16h3" />
    </>
  ),
  sofa: (
    <>
      <path d="M5 11V8a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v3" />
      <path d="M3 13a2 2 0 1 1 4 0v2h10v-2a2 2 0 1 1 4 0v4a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1Z" />
      <path d="M5.5 18v2M18.5 18v2" />
    </>
  ),
  sparkles: (
    <>
      <path d="M11 3.5 12.7 8l4.6 1.7-4.6 1.7L11 16l-1.7-4.6L4.7 9.7 9.3 8Z" />
      <path d="M18.5 14.5l.8 1.9 1.9.8-1.9.8-.8 1.9-.8-1.9-1.9-.8 1.9-.8Z" />
    </>
  ),
  plug: (
    <>
      <path d="M9 3v4M15 3v4" />
      <path d="M7 7h10v3.5a5 5 0 0 1-10 0Z" />
      <path d="M12 15.5V21" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3 5 6v5.2c0 4.4 3 8.2 7 9.3 4-1.1 7-4.9 7-9.3V6Z" />
      <path d="m9 12 2.2 2.2L15.5 10" />
    </>
  ),
  tag: (
    <>
      <path d="M3.5 12.2V4.5a1 1 0 0 1 1-1h7.7l8.3 8.3a1.4 1.4 0 0 1 0 2l-6.7 6.7a1.4 1.4 0 0 1-2 0Z" />
      <circle cx="8" cy="8" r="1.4" />
    </>
  ),
  clipboard: (
    <>
      <rect x="8.5" y="2.5" width="7" height="4" rx="1" />
      <path d="M8.5 4.5H6a1 1 0 0 0-1 1V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V5.5a1 1 0 0 0-1-1h-2.5" />
      <path d="m8.5 13 2 2 4-4" />
    </>
  ),
  coins: (
    <>
      <ellipse cx="9" cy="7" rx="5.5" ry="2.5" />
      <path d="M3.5 7v4c0 1.4 2.5 2.5 5.5 2.5M3.5 11v4c0 1.4 2.5 2.5 5.5 2.5" />
      <ellipse cx="15" cy="13" rx="5.5" ry="2.5" />
      <path d="M9.5 13v4c0 1.4 2.5 2.5 5.5 2.5s5.5-1.1 5.5-2.5v-4" />
    </>
  ),
  utilities: (
    <>
      <path d="M9.5 3 4 12.5h5L7.5 21 14 10.5H9L10.5 3Z" />
      <path d="M17.5 10.5s-3 3.3-3 5.5a3 3 0 0 0 6 0c0-2.2-3-5.5-3-5.5Z" />
    </>
  ),
  bell: (
    <>
      <path d="M6 9a6 6 0 1 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9Z" />
      <path d="M10 20a2 2 0 0 0 4 0" />
    </>
  ),

  // --- Tiện nghi ---
  ac: (
    <>
      <rect x="2.5" y="4.5" width="19" height="8.5" rx="2" />
      <path d="M6 10h12" />
      <path d="M8 16.5c-.8.9-.8 2.1 0 3M12 16.5c-.8.9-.8 2.1 0 3M16 16.5c-.8.9-.8 2.1 0 3" />
    </>
  ),
  bath: (
    <>
      <path d="M3 12h18v1.5A5.5 5.5 0 0 1 15.5 19h-7A5.5 5.5 0 0 1 3 13.5Z" />
      <path d="M6 12V6a2 2 0 0 1 3.8-.9" />
      <path d="M7 19l-1 2M17 19l1 2" />
    </>
  ),
  heater: (
    <>
      <path d="M14 14.6V5a2 2 0 1 0-4 0v9.6a4 4 0 1 0 4 0Z" />
      <path d="M12 9v7.5" />
    </>
  ),
  wifi: (
    <>
      <path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M8.8 16a5 5 0 0 1 6.4 0" />
      <path d="M12 19.5h.01" strokeWidth="2.8" />
    </>
  ),
  balcony: (
    <>
      <path d="M7 13V4h10v9" />
      <path d="M3 13h18M3 21h18M5 13v8M10 13v8M14 13v8M19 13v8" />
    </>
  ),
  wardrobe: (
    <>
      <rect x="5" y="3" width="14" height="16" rx="1.2" />
      <path d="M12 3v16M10 10v2M14 10v2M7 19v2M17 19v2" />
    </>
  ),
  bed: (
    <>
      <path d="M3 5v15M3 16h18v4M21 16v-3.5A3.5 3.5 0 0 0 17.5 9H11v7" />
      <circle cx="7" cy="12" r="1.8" />
    </>
  ),
  kitchen: (
    <>
      <path d="M2.5 10.5h19M4.5 10.5V17a3 3 0 0 0 3 3h9a3 3 0 0 0 3-3v-6.5" />
      <path d="M9 3.8c-.8.9-.8 2 0 3M12 3.3c-.8.9-.8 2 0 3M15 3.8c-.8.9-.8 2 0 3" />
    </>
  ),
  fridge: (
    <>
      <rect x="6" y="2.5" width="12" height="19" rx="2" />
      <path d="M6 9.5h12M9.5 5.5v1.5M9.5 12.5v3" />
    </>
  ),
  washer: (
    <>
      <rect x="4" y="2.5" width="16" height="19" rx="2" />
      <path d="M4 7h16" />
      <circle cx="12" cy="14" r="4.2" />
      <path d="M7 4.8h.01M9.5 4.8h.01" strokeWidth="2.4" />
    </>
  ),
  table: (
    <>
      <path d="M2.5 8.5h19M4.5 8.5V20M19.5 8.5V20" />
      <path d="M12.5 8.5V14h7M15 11.3h2" />
    </>
  ),
  parking: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="4" />
      <path d="M9.5 17V7H13a3 3 0 0 1 0 6H9.5" />
    </>
  ),
  camera: (
    <>
      <path d="M2.5 8.5 14 5l1.8 6-11.5 3.5Z" />
      <path d="m15.8 9.6 4.2-1.3.8 2.6-4.2 1.3" />
      <path d="M8 13.4V19H3.5" />
    </>
  ),
  elevator: (
    <>
      <rect x="4" y="3" width="16" height="18" rx="2" />
      <path d="M12 3v18M6.5 10.5 8.2 8l1.8 2.5M14 13.5l1.8 2.5 1.7-2.5" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="3.3" />
      <path d="M2.8 20a6.2 6.2 0 0 1 12.4 0" />
      <circle cx="17" cy="9" r="2.4" />
      <path d="M16.3 14a4.8 4.8 0 0 1 5.2 5" />
    </>
  ),
  swap: (
    <>
      <path d="M4 8h15.5M16 4.5 19.5 8 16 11.5" />
      <path d="M20 16H4.5M8 12.5 4.5 16 8 19.5" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  paw: (
    <>
      <circle cx="6" cy="10.5" r="1.7" />
      <circle cx="9.7" cy="6.3" r="1.7" />
      <circle cx="14.3" cy="6.3" r="1.7" />
      <circle cx="18" cy="10.5" r="1.7" />
      <path d="M12 12c-2.7 0-5 3.3-5 5.4 0 1.7 1.6 2.3 2.8 2.1 1-.2 1.4-.6 2.2-.6s1.2.4 2.2.6c1.2.2 2.8-.4 2.8-2.1C17 15.3 14.7 12 12 12Z" />
    </>
  ),
  smoke: (
    <>
      <path d="M2.5 14.5h13v4h-13zM18 14.5v4M21 14.5v4" />
      <path d="M18 11c0-1.6 2-1.8 2-3.6S18 5.5 18 4" />
    </>
  ),
  noSmoke: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M6.5 10.5h8.5v3H6.5zM17 10.5v3" />
      <path d="m5.6 5.6 12.8 12.8" />
    </>
  ),
  landlordHome: (
    <>
      <path d="M3 11 12 4l9 7M5.5 9.3V20h13V9.3" />
      <circle cx="12" cy="12.5" r="2" />
      <path d="M8.7 20a3.3 3.3 0 0 1 6.6 0" />
    </>
  ),
  graduation: (
    <>
      <path d="M2 9.5 12 4.5l10 5-10 5Z" />
      <path d="M6 11.5v4.3c0 1.3 2.7 3 6 3s6-1.7 6-3v-4.3M22 9.5v5" />
    </>
  ),
  female: (
    <>
      <circle cx="12" cy="9" r="5" />
      <path d="M12 14v7M9 18h6" />
    </>
  ),
  male: (
    <>
      <circle cx="10" cy="14" r="5" />
      <path d="m13.6 10.4 6-6M15 4.4h4.6V9" />
    </>
  ),
  briefcase: (
    <>
      <rect x="3" y="7" width="18" height="13" rx="2" />
      <path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3 12.5h18" />
    </>
  ),
  checkCircle: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="m8.5 12.2 2.4 2.4 4.6-4.8" />
    </>
  ),

  // --- Loại phòng ---
  studio: (
    <>
      <rect x="3" y="3.5" width="18" height="17" rx="2" />
      <path d="M3 13h7.5V20.5M14 7h4v4h-4z" />
      <path d="M5.5 10.5h2.5" />
    </>
  ),
  apartment: (
    <>
      <path d="M5 21V4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v17M3 21h18" />
      <path d="M9 7h1.5M13.5 7H15M9 11h1.5M13.5 11H15M9 15h1.5M13.5 15H15" />
      <path d="M10.5 21v-2.5h3V21" />
    </>
  ),
  house: (
    <>
      <path d="M3 11 12 3.5l9 7.5" />
      <path d="M5.5 9v11.5h13V9" />
      <path d="M10 20.5V15h4v5.5" />
    </>
  ),
  bunk: (
    <>
      <path d="M4 3v18M20 3v18M4 9h16M4 17h16" />
      <path d="M7 9V7.3a1.3 1.3 0 0 1 1.3-1.3h3.4A1.3 1.3 0 0 1 13 7.3V9M7 17v-1.7A1.3 1.3 0 0 1 8.3 14h3.4a1.3 1.3 0 0 1 1.3 1.3V17" />
    </>
  ),
  store: (
    <>
      <path d="M3.5 9 5 4h14l1.5 5a2.5 2.5 0 0 1-4.3 1.7 2.5 2.5 0 0 1-4.2 0 2.5 2.5 0 0 1-4.2 0A2.5 2.5 0 0 1 3.5 9Z" />
      <path d="M5 11.5V20h14v-8.5M10 20v-4.5h4V20" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type FilterGlyph = keyof typeof GLYPHS;

export function Glyph({ name, className }: { name: FilterGlyph; className?: string }) {
  return <Svg className={className}>{GLYPHS[name]}</Svg>;
}

/* ----------------------------------------------------- mục lọc (section) */

export type FilterSection =
  | 'keyword'
  | 'filter'
  | 'ward'
  | 'radius'
  | 'roomType'
  | 'price'
  | 'area'
  | 'serviceFee'
  | 'amenities'
  | 'rules'
  | 'notify'
  | 'video';

const SECTION_GLYPH: Record<FilterSection, FilterGlyph> = {
  keyword: 'search',
  filter: 'sliders',
  ward: 'pin',
  radius: 'radius',
  roomType: 'door',
  price: 'banknote',
  area: 'area',
  serviceFee: 'receipt',
  amenities: 'sofa',
  rules: 'clipboard',
  notify: 'bell',
  video: 'video',
};

export function FilterIcon({ name, className }: { name: FilterSection; className?: string }) {
  return <Glyph name={SECTION_GLYPH[name]} className={className} />;
}

/**
 * Tiêu đề mục lọc có icon — dùng thay cho nhãn chữ in hoa trơn.
 * `tone="muted"` cho khung nền xám / panel hẹp.
 */
export function FilterLabel({
  icon,
  children,
  className = '',
}: {
  icon: FilterSection;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`}>
      <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#CCFBF1] text-[#115E59]">
        <FilterIcon name={icon} className="h-3.5 w-3.5" />
      </span>
      <span>{children}</span>
    </span>
  );
}

/* ------------------------------------------------- nhãn → icon (từ khoá) */

/** Bỏ dấu + thường hoá để khớp từ khoá ("Máy lạnh" → "may lanh") */
function fold(text: string) {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .trim();
}

/** Thứ tự quan trọng: cụm cụ thể đứng trước cụm chung ("không hút" trước "hút") */
const AMENITY_RULES: Array<[RegExp, FilterGlyph]> = [
  [/khong hut|cam hut/, 'noSmoke'],
  [/hut thuoc|duoc hut/, 'smoke'],
  [/thu cung|nuoi|cho meo/, 'paw'],
  [/gio giac|gio/, 'clock'],
  [/chung chu|chu nha/, 'landlordHome'],
  [/sinh vien/, 'graduation'],
  [/nu\b|nu rieng|chi cho nu/, 'female'],
  [/nam\b|nam rieng|chi cho nam/, 'male'],
  [/di lam|van phong/, 'briefcase'],
  [/moi xay|moi/, 'sparkles'],
  [/o ghep|ghep/, 'users'],
  [/pass|sang nhuong/, 'swap'],
  [/nong lanh|binh nong|nuoc nong/, 'heater'],
  [/tu lanh/, 'fridge'],
  [/may lanh|dieu hoa/, 'ac'],
  [/wc|ve sinh|toilet|nha tam/, 'bath'],
  [/wifi|internet|mang/, 'wifi'],
  [/ban cong|logia/, 'balcony'],
  [/tu quan ao|tu do/, 'wardrobe'],
  [/giuong|nem/, 'bed'],
  [/bep|nau an/, 'kitchen'],
  [/may giat|giat/, 'washer'],
  [/ban ghe|ban hoc|ban/, 'table'],
  [/de xe|giu xe|bai xe|nha xe|xe/, 'parking'],
  [/camera/, 'camera'],
  [/bao ve|an ninh|khoa van tay/, 'shield'],
  [/thang may/, 'elevator'],
];

export function amenityGlyph(label: string): FilterGlyph {
  const t = fold(label);
  for (const [re, glyph] of AMENITY_RULES) if (re.test(t)) return glyph;
  return 'checkCircle';
}

export function AmenityIcon({ label, className }: { label: string; className?: string }) {
  return <Glyph name={amenityGlyph(label)} className={className} />;
}

const ROOM_TYPE_RULES: Array<[RegExp, FilterGlyph]> = [
  [/studio/, 'studio'],
  [/can ho|chung cu/, 'apartment'],
  [/nguyen can|nha/, 'house'],
  [/ky tuc|ktx|sleepbox|o ghep|giuong/, 'bunk'],
  [/mat bang|kiot|cua hang/, 'store'],
];

export function roomTypeGlyph(label: string): FilterGlyph {
  const t = fold(label);
  for (const [re, glyph] of ROOM_TYPE_RULES) if (re.test(t)) return glyph;
  return 'door';
}

export function RoomTypeIcon({ label, className }: { label: string; className?: string }) {
  return <Glyph name={roomTypeGlyph(label)} className={className} />;
}

/** Chủ đề bộ lọc (nhãn giới thiệu ở trang chủ, admin cấu hình được) → icon */
const TOPIC_RULES: Array<[RegExp, FilterGlyph]> = [
  [/gia/, 'banknote'],
  [/dien tich/, 'area'],
  [/loai phong|loai hinh/, 'door'],
  [/khu vuc|xa|phuong|vi tri/, 'pin'],
  [/tien nghi|tien ich/, 'sofa'],
  [/an ninh|bao ve/, 'shield'],
  [/dac biet|noi bat/, 'sparkles'],
  [/coc/, 'coins'],
  [/dien|nuoc/, 'utilities'],
  [/phi dich vu|phi/, 'receipt'],
  [/so sanh/, 'swap'],
];

export function filterTopicGlyph(label: string): FilterGlyph {
  const t = fold(label);
  for (const [re, glyph] of TOPIC_RULES) if (re.test(t)) return glyph;
  return amenityGlyph(label);
}

/** Nhóm tiện nghi: theo id (special / equipment / building / other) rồi theo nhãn */
export function amenityGroupGlyph(id: string, label = ''): FilterGlyph {
  const key = fold(`${id} ${label}`);
  if (/special|dac biet/.test(key)) return 'sparkles';
  if (/equipment|thiet bi/.test(key)) return 'plug';
  if (/building|an ninh|khu vuc/.test(key)) return 'shield';
  if (/rental|dieu kien|quy dinh/.test(key)) return 'clipboard';
  if (/other|khac/.test(key)) return 'tag';
  return 'sofa';
}

export function AmenityGroupIcon({ id, label, className }: { id: string; label?: string; className?: string }) {
  return <Glyph name={amenityGroupGlyph(id, label)} className={className} />;
}
