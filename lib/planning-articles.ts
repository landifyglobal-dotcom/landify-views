/** Bài viết quy hoạch — kiểu dữ liệu + hằng số dùng chung (khớp dịch vụ quy hoạch /v1/planning-articles) */

import type { PlanningMapFile } from "@/lib/planning-files";

export type ArticleStatus = "active" | "inactive";

export const ARTICLE_STATUS_OPTIONS: Array<{
  value: ArticleStatus;
  label: string;
}> = [
  { value: "active", label: "Hoạt động" },
  { value: "inactive", label: "Ngưng hoạt động" },
];

export type ArticleOption = { value: string; label: string };
export type ArticleOptions = {
  mapTypes: ArticleOption[];
  conditions: ArticleOption[];
};

/**
 * 2 tầng dữ liệu bản đồ của bài viết (khớp LAYER_ZOOM của dịch vụ quy hoạch). Khi zoom: tầng 1 (raster MBTILES/KMZ)
 * hiện trước ở zoom 12–16; tầng 2 (vector DGN/GeoJSON đã xử lý) hiện từ zoom 16,1 đến 18.
 */
export const ARTICLE_LAYER_ZOOM = {
  raster: { tier: 1, minZoom: 12, maxZoom: 16 },
  vector: { tier: 2, minZoom: 16.1, maxZoom: 18 },
} as const;
const zoomText = (n: number) => String(n).replace(".", ",");
/** Nhãn khoảng zoom của tầng 1 theo việc có chọn tầng 2 hay không (không có vector → mọi mức zoom) */
export const rasterZoomLabel = (hasVector: boolean) =>
  hasVector ? layerZoomLabel("raster") : "mọi mức zoom (không có tầng 2)";
export const layerZoomLabel = (k: keyof typeof ARTICLE_LAYER_ZOOM) =>
  `zoom ${zoomText(ARTICLE_LAYER_ZOOM[k].minZoom)}–${zoomText(ARTICLE_LAYER_ZOOM[k].maxZoom)}`;

/** Địa chỉ CŨ chỉ nhận 3 tỉnh (khớp OLD_PROVINCES của dịch vụ quy hoạch) */
export const ARTICLE_OLD_PROVINCES: Record<string, string> = {
  "12": "Cần Thơ",
  "53": "Hậu Giang",
  "48": "Sóc Trăng",
};
/** Địa chỉ MỚI chỉ nhận TP. Cần Thơ (xã/phường mới chỉ trong địa bàn này) */
export const ARTICLE_NEW_PROVINCE_ID = "92";

export const ARTICLE_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const ARTICLE_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];

export type PlanningArticle = {
  id: number;
  title: string;
  status: ArticleStatus;
  mapType: string;
  /** true = địa chỉ mới (tỉnh · xã/phường), false = địa chỉ cũ (tỉnh · quận/huyện · xã/phường) */
  ssn: boolean;
  provinceId: string | null;
  districtId: string | null;
  wardId: string[] | null;
  provinceNewId: string | null;
  wardNewId: string[] | null;
  addressText: string | null;
  latlng: { lat: number; lng: number };
  condition: string;
  year: number;
  pinned: boolean;
  smartGis: boolean;
  /** Tầng 1 — raster (file quy hoạch mbtiles / kmz) */
  filePlanningId: number | null;
  /** Tầng 2 — vector (file quy hoạch dgn / geojson đã xử lý) */
  fileVectorId: number | null;
  decisionUrl: string | null;
  hasImage: boolean;
  /** tầng 1 (raster mbtiles / kmz) gắn với bài */
  filePlanning: {
    id: number;
    code: string | null;
    title: string | null;
    originalFilename: string;
    fileType: string;
  } | null;
  /** tầng 2 (vector dgn / geojson) gắn với bài */
  fileVector: {
    id: number;
    code: string | null;
    title: string | null;
    originalFilename: string;
    fileType: string;
  } | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PlanningArticleList = {
  total: number;
  page: number;
  pageSize: number;
  data: PlanningArticle[];
};

/** Ảnh bài viết qua route proxy của Next (chỉ ADMIN); v = thời điểm cập nhật để đổi ảnh là tải lại */
export const articleImageUrl = (a: Pick<PlanningArticle, "id" | "updatedAt">) =>
  `/api/admin/planning/articles/${a.id}/image?v=${encodeURIComponent(a.updatedAt)}`;

export const labelOf = (options: ArticleOption[], value: string) =>
  options.find((o) => o.value === value)?.label ?? value;

/** "9.72342, 105.620517" hoặc "9.72342 105.620517" → { lat, lng }; sai định dạng → null */
export function parseCoordinates(
  raw: string,
): { lat: number; lng: number } | null {
  const m = raw
    .trim()
    .match(/^(-?\d+(?:[.,]\d+)?)\s*[,;\s]\s*(-?\d+(?:[.,]\d+)?)$/);
  if (!m) return null;
  const lat = Number(m[1].replace(",", "."));
  const lng = Number(m[2].replace(",", "."));
  return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
}

/**
 * Vị trí mặc định của bài lấy từ tập tin tầng 1 (file quy hoạch): toạ độ (tâm; thiếu thì tâm khung bao) + địa chỉ.
 * Chỉ trả phần hợp lệ với bài viết: toạ độ trong Việt Nam, tỉnh cũ thuộc 3 tỉnh cho phép / tỉnh mới là TP. Cần Thơ.
 */
export function articleLocationFromMapFile(f: PlanningMapFile): {
  point: { lat: number; lng: number } | null;
  address: {
    ssn: boolean;
    provinceId: string;
    districtId: string;
    wardIds: string[];
  } | null;
} {
  const inVn = (p: { lat: number; lng: number }) =>
    p.lat >= 6 && p.lat <= 24 && p.lng >= 100 && p.lng <= 112;
  const center =
    f.latlng ??
    (f.bbox
      ? { lat: (f.bbox[1] + f.bbox[3]) / 2, lng: (f.bbox[0] + f.bbox[2]) / 2 }
      : null);
  const point =
    center &&
    Number.isFinite(center.lat) &&
    Number.isFinite(center.lng) &&
    inVn(center)
      ? center
      : null;

  let address: ReturnType<typeof articleLocationFromMapFile>["address"] = null;
  if (f.ssn) {
    if (f.provinceNewId === ARTICLE_NEW_PROVINCE_ID) {
      address = {
        ssn: true,
        provinceId: ARTICLE_NEW_PROVINCE_ID,
        districtId: "",
        wardIds: f.wardNewId ?? [],
      };
    }
  } else if (f.provinceId && ARTICLE_OLD_PROVINCES[f.provinceId]) {
    address = {
      ssn: false,
      provinceId: f.provinceId,
      districtId: f.districtId ?? "",
      wardIds: f.districtId ? (f.wardId ?? []) : [],
    };
  }
  return { point, address };
}

export const formatCoordinates = (p: { lat: number; lng: number }) =>
  `${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}`;
