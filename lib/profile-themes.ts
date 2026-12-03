import type { CSSProperties } from 'react';

/**
 * Màu chủ đạo trang hồ sơ cá nhân (/ho-so/{publicCode}).
 * Khớp PROFILE_THEME_COLORS ở backend (users_service personal-profile.logic.ts).
 * Mỗi màu là 5 sắc độ Tailwind dạng "R G B" → dùng qua biến CSS --pp-300 … --pp-700.
 */
export const PROFILE_THEMES = [
  { id: 'amber', label: 'Vàng hổ phách', shades: ['252 211 77', '251 191 36', '245 158 11', '217 119 6', '180 83 9'] },
  { id: 'orange', label: 'Cam', shades: ['253 186 116', '251 146 60', '249 115 22', '234 88 12', '194 65 12'] },
  { id: 'rose', label: 'Hồng đỏ', shades: ['253 164 175', '251 113 133', '244 63 94', '225 29 72', '190 18 60'] },
  { id: 'violet', label: 'Tím', shades: ['196 181 253', '167 139 250', '139 92 246', '124 58 237', '109 40 217'] },
  { id: 'sky', label: 'Xanh dương', shades: ['125 211 252', '56 189 248', '14 165 233', '2 132 199', '3 105 161'] },
  { id: 'teal', label: 'Xanh ngọc', shades: ['94 234 212', '45 212 191', '20 184 166', '13 148 136', '15 118 110'] },
  { id: 'emerald', label: 'Xanh lá', shades: ['110 231 183', '52 211 153', '16 185 129', '5 150 105', '4 120 87'] },
] as const;

export type ProfilePresetThemeId = (typeof PROFILE_THEMES)[number]['id'];
/** Màu có sẵn hoặc mã HEX #rrggbb người dùng tự chọn */
export type ProfileThemeId = ProfilePresetThemeId | `#${string}`;

export const DEFAULT_PROFILE_THEME: ProfileThemeId = 'amber';

/** Mã HEX (#abc / #aabbcc, có / không dấu #) → "#aabbcc"; không hợp lệ → null */
export function parseHexColor(value: unknown): `#${string}` | null {
  const hex = String(value ?? '').trim().toLowerCase().replace(/^#/, '');
  if (/^[0-9a-f]{6}$/.test(hex)) return `#${hex}`;
  if (/^[0-9a-f]{3}$/.test(hex)) return `#${hex.split('').map((c) => c + c).join('')}`;
  return null;
}

export function isPresetTheme(id: string): id is ProfilePresetThemeId {
  return PROFILE_THEMES.some((t) => t.id === id);
}

export function normalizeProfileTheme(value: unknown): ProfileThemeId {
  const v = String(value ?? '').trim().toLowerCase();
  if (isPresetTheme(v)) return v;
  return parseHexColor(v) ?? DEFAULT_PROFILE_THEME;
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

/** Trộn màu với trắng (amount > 0) hoặc đen (amount < 0) → "R G B" */
function mix([r, g, b]: [number, number, number], amount: number) {
  const target = amount > 0 ? 255 : 0;
  const t = Math.abs(amount);
  return [r, g, b].map((c) => Math.round(c + (target - c) * t)).join(' ');
}

/** 5 sắc độ (300 → 700) sinh từ màu gốc: 500 = màu gốc, sáng dần / tối dần hai phía */
export function shadesFromHex(hex: string): [string, string, string, string, string] {
  const rgb = hexToRgb(hex);
  return [mix(rgb, 0.55), mix(rgb, 0.3), rgb.join(' '), mix(rgb, -0.15), mix(rgb, -0.32)];
}

/** Độ sáng tương đối (WCAG) 0–1 — dùng cảnh báo màu quá sáng cho nút chữ trắng */
export function relativeLuminance(hex: string) {
  const [r, g, b] = hexToRgb(hex).map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** 5 sắc độ của màu chủ đạo (màu có sẵn hoặc HEX) */
export function profileThemeShades(id: ProfileThemeId | string | null | undefined): readonly string[] {
  const hex = parseHexColor(id);
  if (hex && !isPresetTheme(String(id))) return shadesFromHex(hex);
  return (PROFILE_THEMES.find((t) => t.id === id) ?? PROFILE_THEMES[0]).shades;
}

/** Biến CSS cho trang hồ sơ: --pp-300 … --pp-700 (dùng như rgb(var(--pp-500) / 0.2)) */
export function profileThemeVars(id: ProfileThemeId | string | null | undefined): CSSProperties {
  const [s300, s400, s500, s600, s700] = profileThemeShades(id);
  return {
    '--pp-300': s300,
    '--pp-400': s400,
    '--pp-500': s500,
    '--pp-600': s600,
    '--pp-700': s700,
  } as CSSProperties;
}
