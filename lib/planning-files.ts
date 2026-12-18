import {
  ARTICLE_NEW_PROVINCE_ID,
  ARTICLE_OLD_PROVINCES,
} from "@/lib/planning-articles";

/**
 * File bản đồ quy hoạch (dịch vụ quy hoạch /v1/file-upload-planning):
 * mbtiles / kmz = raster-tile / KML, lưu nguyên file; geojson / dgn = xử lý rồi lưu vào dữ liệu quy hoạch (posts_planning).
 */
export type PlanningMapFileType = "mbtiles" | "kmz" | "geojson" | "dgn";

/** geojson / dgn: cần tiêu đề, năm, loại, địa chỉ; chỉ giữ dữ liệu đã xử lý, không giữ file gốc */
export const isPlanningDataType = (t: PlanningMapFileType | null | undefined) =>
  t === "geojson" || t === "dgn";

/** Các loại raster — dùng cho danh sách chọn tầng 1 của bài viết */
export const RASTER_FILE_TYPES = "mbtiles,kmz";
export type PlanningMapFileStatus = "active" | "inactive" | "failed";

export const MAP_FILE_TYPES: Array<{
  value: PlanningMapFileType;
  label: string;
}> = [
  { value: "mbtiles", label: "MBTiles" },
  { value: "kmz", label: "KMZ" },
  { value: "geojson", label: "GeoJSON" },
  { value: "dgn", label: "DGN" },
];

export const MAP_FILE_STATUS_OPTIONS: Array<{
  value: PlanningMapFileStatus;
  label: string;
}> = [
  { value: "active", label: "Hoạt động" },
  { value: "inactive", label: "Ngưng hoạt động" },
  { value: "failed", label: "Lỗi" },
];

export const MAP_FILE_ACCEPT = ".mbtiles,.kmz,.geojson,.json,.dgn";
/** Giới hạn mặc định của dịch vụ (PLANNING_UPLOAD_MAX_MB, 2048 MB); dịch vụ vẫn kiểm tra lại */
export const MAP_FILE_MAX_BYTES = 2048 * 1024 * 1024;
/** Giới hạn file geojson / dgn (UPLOAD_MAX_MB của dịch vụ, mặc định 100 MB); dịch vụ vẫn kiểm tra lại */
export const MAP_FILE_DATA_MAX_BYTES = 100 * 1024 * 1024;
export const MAP_FILE_TITLE_MAX = 200;
export const MAP_FILE_NOTE_MAX = 1000;

export const mapFileTypeOf = (name: string): PlanningMapFileType | null => {
  const ext = /\.([A-Za-z0-9]+)$/.exec(name)?.[1].toLowerCase();
  if (ext === "mbtiles" || ext === "kmz" || ext === "dgn") return ext;
  return ext === "geojson" || ext === "json" ? "geojson" : null;
};

export type PlanningMapFile = {
  id: number;
  /** mã 10 ký tự (a-z, 0-9) */
  code: string | null;
  title: string | null;
  /** tên đã lưu `<mã>.<đuôi>` */
  originalFilename: string;
  fileType: PlanningMapFileType;
  sizeBytes: string;
  sha256: string | null;
  year: number | null;
  /** true = địa chỉ mới (tỉnh · xã/phường), false = địa chỉ cũ (tỉnh · quận/huyện · xã/phường) */
  ssn: boolean;
  provinceId: string | null;
  districtId: string | null;
  wardId: string[] | null;
  provinceNewId: string | null;
  wardNewId: string[] | null;
  /** [west, south, east, north] WGS84 */
  bbox: [number, number, number, number] | null;
  latlng: { lat: number; lng: number } | null;
  tileFormat: string | null;
  minZoom: number | null;
  maxZoom: number | null;
  tileCount: string | null;
  metadata: Record<string, unknown>;
  /** geojson / dgn: mã bản quy hoạch (posts_planning.planningId) */
  planningId?: number | null;
  /** dgn: tiến độ chuyển đổi chạy nền */
  job?: {
    status: "queued" | "running" | "done" | "failed";
    stage: string;
    failedStage: string | null;
    error: { message: string } | null;
    saved: { count: number } | null;
  } | null;
  status: PlanningMapFileStatus;
  note: string | null;
  accountId: string | null;
  uploadedBy: string | null;
  hasFile: boolean;
  createdAt: string;
  updatedAt: string;
};

export type PlanningMapFileList = {
  total: number;
  page: number;
  pageSize: number;
  data: PlanningMapFile[];
};

export type MapFileListQuery = {
  page: number;
  pageSize: number;
  q?: string;
  type?: string;
  status?: string;
  year?: number | null;
  /** true = chỉ địa chỉ mới, false = chỉ địa chỉ cũ, bỏ trống = cả hai */
  ssn?: boolean | null;
  provinceId?: string;
  districtId?: string;
  wardId?: string;
  provinceNewId?: string;
  wardNewId?: string;
};

/** Giá trị bộ lọc trên trang danh sách. addr: all = mọi địa chỉ, old = địa chỉ cũ, new = địa chỉ mới */
export type MapFileFilters = {
  q: string;
  type: string;
  status: string;
  year: string;
  addr: "all" | "old" | "new";
  provinceId: string;
  districtId: string;
  wardId: string;
};

export const EMPTY_MAP_FILE_FILTERS: MapFileFilters = {
  q: "",
  type: "",
  status: "",
  year: "",
  addr: "all",
  provinceId: "",
  districtId: "",
  wardId: "",
};

export const hasMapFileFilters = (f: MapFileFilters) =>
  !!(f.q.trim() || f.type || f.status || f.year || f.addr !== "all");

/** Bộ lọc → tham số gọi danh sách (xã/phường lọc theo "có trong danh sách xã/phường của file") */
export function toMapFileQuery(
  f: MapFileFilters,
  page: number,
  pageSize: number,
): MapFileListQuery {
  const base: MapFileListQuery = {
    page,
    pageSize,
    q: f.q.trim(),
    type: f.type,
    status: f.status,
    year: f.year.length === 4 ? Number(f.year) : null,
  };
  if (f.addr === "new") {
    return {
      ...base,
      ssn: true,
      provinceNewId: f.provinceId || undefined,
      wardNewId: f.wardId || undefined,
    };
  }
  if (f.addr === "old") {
    return {
      ...base,
      ssn: false,
      provinceId: f.provinceId || undefined,
      districtId: f.districtId || undefined,
      wardId: f.wardId || undefined,
    };
  }
  return base;
}

/** Giá trị sửa (PATCH): field không có = giữ nguyên; location có = thay toàn bộ vị trí */
export type MapFilePatch = {
  title?: string | null;
  year?: number | null;
  note?: string | null;
  status?: PlanningMapFileStatus;
  location?: MapFileLocation;
};

/** Vị trí gửi lên dịch vụ. Địa chỉ cũ: tỉnh · quận/huyện (nếu duy nhất) · các xã/phường; mới: tỉnh · các xã/phường */
export type MapFileLocation =
  | { ssn: true; provinceNewId: string | null; wardNewId: string[] }
  | {
      ssn: false;
      provinceId: string | null;
      districtId: string | null;
      wardId: string[];
    };

export const NO_LOCATION: MapFileLocation = {
  ssn: false,
  provinceId: null,
  districtId: null,
  wardId: [],
};

const num = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v)
    ? v
    : Number.isFinite(Number(v)) && v !== "" && v != null
      ? Number(v)
      : null;

/** Tên tỉnh đã biết (3 tỉnh cũ + TP. Cần Thơ mới); còn lại hiện mã */
const provinceLabel = (id: string, ssn: boolean) =>
  (ssn
    ? id === ARTICLE_NEW_PROVINCE_ID
      ? "Cần Thơ"
      : null
    : ARTICLE_OLD_PROVINCES[id]) ?? `Tỉnh ${id}`;

/**
 * Địa chỉ rút gọn: "Hậu Giang · Châu Thành"; null = chưa gắn vị trí.
 * `names` = tên tỉnh / quận-huyện đã tra được từ mã; thiếu thì dùng tên tỉnh đã biết hoặc hiện mã.
 */
export function locationSummary(
  f: PlanningMapFile,
  names?: { province?: string | null; district?: string | null },
): string | null {
  const province = f.ssn ? f.provinceNewId : f.provinceId;
  const parts = [
    province && (names?.province || provinceLabel(province, f.ssn)),
    !f.ssn && f.districtId && (names?.district || `Huyện ${f.districtId}`),
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : null;
}

/** Thông tin riêng từng loại: mbtiles "z10–18 · png · 12.345 tile"; kmz "5 placemark · 2 lớp ảnh" */
export function contentSummary(f: PlanningMapFile): string {
  if (f.fileType === "mbtiles") {
    const z =
      f.minZoom != null && f.maxZoom != null
        ? f.minZoom === f.maxZoom
          ? `z${f.minZoom}`
          : `z${f.minZoom}–${f.maxZoom}`
        : null;
    const n = num(f.tileCount);
    return (
      [z, f.tileFormat, n != null && `${n.toLocaleString("vi-VN")} tile`]
        .filter(Boolean)
        .join(" · ") || "—"
    );
  }
  if (f.fileType === "geojson") {
    const n = num(f.metadata?.features);
    return n != null ? `${n.toLocaleString("vi-VN")} vùng` : "—";
  }
  if (f.fileType === "dgn") {
    const j = f.job;
    if (!j) return "—";
    if (j.status === "done")
      return `Đã lưu ${(j.saved?.count ?? 0).toLocaleString("vi-VN")} vùng`;
    if (j.status === "failed")
      return `Lỗi chuyển đổi${j.error?.message ? `: ${j.error.message}` : ""}`;
    return "Đang chuyển đổi…";
  }
  const p = num(f.metadata?.placemarks);
  const o = num(f.metadata?.groundOverlays);
  return (
    [
      p != null && `${p.toLocaleString("vi-VN")} placemark`,
      o ? `${o.toLocaleString("vi-VN")} lớp ảnh` : null,
    ]
      .filter(Boolean)
      .join(" · ") || "—"
  );
}

/** Tên hiển thị: tiêu đề, không có thì mã */
export const mapFileName = (
  f: Pick<PlanningMapFile, "title" | "code" | "originalFilename">,
) => f.title?.trim() || f.code || f.originalFilename;

/**
 * Kinh tuyến trục của tỉnh/thành (dữ liệu địa bàn lưu ĐỘ THẬP PHÂN, vd "105.50") → dạng ĐỘ.PHÚT mà bộ chuyển đổi DGN nhận
 * (105.50° = 105°30' → "105.30"). Không có / sai → null.
 */
export function centralToKtt(central: string | number | null | undefined) {
  const c = Number(central);
  if (!Number.isFinite(c) || c < 100 || c > 112) return null;
  let deg = Math.floor(c);
  let min = Math.round((c - deg) * 60);
  if (min === 60) {
    deg += 1;
    min = 0;
  }
  return `${deg}.${String(min).padStart(2, "0")}`;
}
