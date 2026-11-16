/** Phân loại file DC — khớp backend `apps/common/dc-type.constant.ts`. */

export const DC_TYPE = {
  TONG: 'tong',
  LE: 'le',
  ZIP: 'zip',
} as const;

export type DcType = (typeof DC_TYPE)[keyof typeof DC_TYPE];

export const DC_TYPE_VALUES: DcType[] = [DC_TYPE.TONG, DC_TYPE.LE, DC_TYPE.ZIP];

export const DC_TYPE_LABELS: Record<DcType, string> = {
  [DC_TYPE.TONG]: 'DC tổng',
  [DC_TYPE.LE]: 'DC lẻ',
  [DC_TYPE.ZIP]: 'ZIP (nhiều DC lẻ)',
};

export const DC_TYPE_DESCRIPTIONS: Record<DcType, string> = {
  [DC_TYPE.TONG]: 'File DGN V8 gộp nhiều tờ — hệ thống tách thành DC lẻ trước khi import',
  [DC_TYPE.LE]: 'Một tờ đo đạc (.dgn / .dxf) — import trực tiếp',
  [DC_TYPE.ZIP]: 'File nén chứa nhiều DC lẻ — hệ thống giải nén trước khi import',
};

/** Tailwind classes cho badge phân loại DC. */
export const DC_TYPE_BADGE_CLASS: Record<DcType, string> = {
  [DC_TYPE.TONG]: 'bg-violet-100 text-violet-800 ring-violet-200/80',
  [DC_TYPE.LE]: 'bg-sky-100 text-sky-800 ring-sky-200/80',
  [DC_TYPE.ZIP]: 'bg-amber-100 text-amber-900 ring-amber-200/80',
};

export function normalizeDcType(raw: unknown): DcType | null {
  const v = String(raw ?? '').trim().toLowerCase();
  if ((DC_TYPE_VALUES as readonly string[]).includes(v)) return v as DcType;
  return null;
}

export function fileExtension(name: string): string {
  const base = name.trim().toLowerCase();
  const dot = base.lastIndexOf('.');
  return dot >= 0 ? base.slice(dot + 1) : '';
}

/** Suy loại DC mặc định từ đuôi file (khớp backend `resolveDcType`). */
export function inferDcTypeFromExtension(ext: string): DcType {
  const e = ext.replace(/^\./, '').toLowerCase();
  if (e === 'zip') return DC_TYPE.ZIP;
  return DC_TYPE.LE;
}

/** Các lựa chọn DC khi upload — `.dgn` cho phép tổng/lẻ; đuôi khác cố định. */
export function getSelectableDcTypes(ext: string): DcType[] {
  const e = ext.replace(/^\./, '').toLowerCase();
  if (e === 'dgn') return [DC_TYPE.LE, DC_TYPE.TONG];
  if (e === 'zip') return [DC_TYPE.ZIP];
  return [DC_TYPE.LE];
}

export function canChooseDcType(ext: string): boolean {
  return fileExtension(`x.${ext}`) === 'dgn' || ext.replace(/^\./, '').toLowerCase() === 'dgn';
}

export type ImportConfigPreview = {
  dc_type: DcType;
  year: number;
  central: number;
  level_border: string[];
  level_label: string[];
  level_upload?: string[];
};

export function buildImportConfigPreview(input: {
  dcType: DcType;
  year: number;
  central: number;
  levelBorder: number[];
  levelLabel: number[];
  levelUpload?: number[];
}): ImportConfigPreview {
  const preview: ImportConfigPreview = {
    dc_type: input.dcType,
    year: input.year,
    central: input.central,
    level_border: input.levelBorder.map(String),
    level_label: input.levelLabel.map(String),
  };
  if (input.levelUpload?.length) {
    preview.level_upload = input.levelUpload.map(String);
  }
  return preview;
}
