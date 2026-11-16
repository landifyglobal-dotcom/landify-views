/** Vai trò người đăng — đồng bộ Nest `apps/common/poster-role.constant.ts` */
export const POSTER_ROLE = {
  KHACH: 'khach',
  CHU_NHA: 'chu_nha',
  MOI_GIOI: 'moi_gioi',
  DANG_THUE: 'dang_thue',
} as const;

export type PosterRole = (typeof POSTER_ROLE)[keyof typeof POSTER_ROLE];

export const SELECTABLE_POSTER_ROLES = [
  POSTER_ROLE.CHU_NHA,
  POSTER_ROLE.MOI_GIOI,
  POSTER_ROLE.DANG_THUE,
] as const;

export type SelectablePosterRole = (typeof SELECTABLE_POSTER_ROLES)[number];

export const POSTER_ROLE_LABELS: Record<PosterRole, string> = {
  [POSTER_ROLE.KHACH]: 'Khách',
  [POSTER_ROLE.CHU_NHA]: 'Chủ nhà',
  [POSTER_ROLE.MOI_GIOI]: 'Môi giới',
  [POSTER_ROLE.DANG_THUE]: 'Đang thuê',
};

export const SELECTABLE_POSTER_ROLE_OPTIONS = SELECTABLE_POSTER_ROLES.map((value) => ({
  value,
  label: POSTER_ROLE_LABELS[value],
}));

export function normalizePosterRole(raw?: string | null): PosterRole | null {
  if (!raw?.trim()) return null;
  const v = raw.trim().toLowerCase();
  if (v === 'owner') return POSTER_ROLE.CHU_NHA;
  if (v === 'broker') return POSTER_ROLE.MOI_GIOI;
  if ((Object.values(POSTER_ROLE) as string[]).includes(v)) return v as PosterRole;
  return null;
}

export function isSelectablePosterRole(raw?: string | null): raw is SelectablePosterRole {
  const n = normalizePosterRole(raw);
  return n != null && (SELECTABLE_POSTER_ROLES as readonly string[]).includes(n);
}
