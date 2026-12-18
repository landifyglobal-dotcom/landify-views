import type { Feature, FeatureCollection, Geometry } from "geojson";

/**
 * Trang bản đồ nội bộ (/admin/maps): đọc dataset GeoJSON của dịch vụ quy hoạch (module /v1/geojson), ranh thửa công khai
 * (/v1/line) và file GeoJSON mở từ máy. Hàm thuần tuý, không gọi mạng.
 */

/** 1 dataset trong GET /v1/geojson/catalog. `tiles` = GeoJSON cắt tile động; `pmtiles` cần thư viện riêng nên chưa vẽ được. */
export type GeojsonCatalogItem = {
  name: string;
  key: string;
  folder: string;
  kind: "tiles" | "pmtiles";
  size: number;
  /** đổi khi dữ liệu đổi → dùng làm ?v= để cache tile đúng */
  version: number;
  title?: string;
  originalFilename?: string;
  featureCount?: number;
  uploadedAt?: string;
};

const str = (v: unknown) =>
  typeof v === "string" && v.trim() ? v.trim() : undefined;
const num = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v) ? v : undefined;

/** Làm sạch phản hồi catalog (bỏ phần tử thiếu name/key) */
export function parseCatalog(raw: unknown): GeojsonCatalogItem[] {
  if (!Array.isArray(raw)) return [];
  const out: GeojsonCatalogItem[] = [];
  for (const r of raw as Array<Record<string, unknown>>) {
    const name = str(r?.name);
    const key = str(r?.key);
    if (!name || !key) continue;
    out.push({
      name,
      key,
      folder: str(r.folder) ?? key.split("/")[0] ?? "",
      kind: r.kind === "pmtiles" ? "pmtiles" : "tiles",
      size: num(r.size) ?? 0,
      version: num(r.version) ?? 0,
      title: str(r.title),
      originalFilename: str(r.originalFilename),
      featureCount: num(r.featureCount),
      uploadedAt: str(r.uploadedAt),
    });
  }
  return out;
}

/** Tên hiển thị: tiêu đề → tên file gốc → mã dataset */
export const datasetLabel = (d: GeojsonCatalogItem) =>
  d.title ??
  d.originalFilename ??
  d.key.replace(/^.*\//, "").replace(/\.[^.]+$/, "");

/** Mã hoá từng đoạn của tên dataset (`r2/lines/<id>`), giữ dấu "/" */
export const encodeDatasetName = (name: string) =>
  name.split("/").map(encodeURIComponent).join("/");

export const datasetMetaUrl = (
  apiBase: string,
  d: Pick<GeojsonCatalogItem, "name">,
) => `${apiBase}/geojson/datasets/${encodeDatasetName(d.name)}/meta`;

/** URL tile có sẵn {z}/{x}/{y} cho Mapbox */
export const datasetTilesUrl = (
  apiBase: string,
  d: Pick<GeojsonCatalogItem, "name" | "version">,
) =>
  `${apiBase}/geojson/datasets/${encodeDatasetName(d.name)}/tiles/{z}/{x}/{y}.mvt?v=${d.version}`;

/** Ranh thửa công khai: layer "thongtinland", chỉ có dữ liệu ở zoom 17–19 */
export const LINE_PUBLIC = {
  path: "/line/{z}/{x}/{y}.pbf",
  layer: "thongtinland",
  minzoom: 17,
  maxzoom: 19,
} as const;
export const linePublicTilesUrl = (apiBase: string) =>
  `${apiBase}${LINE_PUBLIC.path}`;

/**
 * Ranh thửa tiles-v2: ảnh PNG (raster) do dịch vụ quy hoạch vẽ sẵn từ dữ liệu line đã build.
 * Ô 512px; chỉ có ở zoom 16–18 (có thể đổi bằng TILES_V2_MIN_ZOOM / TILES_V2_MAX_ZOOM → đọc từ /tiles-v2/stats).
 * Bản đồ retina dùng ô @2x (1024px) để nét hơn.
 */
export const TILES_V2 = { minzoom: 16, maxzoom: 18, tileSize: 512 } as const;
export const tilesV2Url = (apiBase: string, retina: boolean) =>
  `${apiBase}/tiles-v2/load/{z}/{x}/{y}${retina ? "@2x" : ""}.png`;
export const tilesV2StatsUrl = (apiBase: string) => `${apiBase}/tiles-v2/stats`;

/** Phản hồi GET /tiles-v2/stats → phạm vi zoom thật; thiếu/sai thì dùng mặc định. */
export function parseTilesV2Range(raw: unknown): {
  minzoom: number;
  maxzoom: number;
} {
  const r = (raw ?? {}) as Record<string, unknown>;
  const min = num(r.minTileZoom);
  const max = num(r.maxTileZoom);
  if (min == null || max == null || min < 0 || max > 24 || max < min) {
    return { minzoom: TILES_V2.minzoom, maxzoom: TILES_V2.maxzoom };
  }
  return { minzoom: min, maxzoom: max };
}

/**
 * Line của MỘT lần upload GeoJSON theo MÃ CODE (file_upload_layers.code, 10 ký tự a-z0-9): ảnh PNG dựng thẳng từ polygon đã lưu của upload đó,
 * xem được ngay sau upload mà không cần build. Cùng hệ ô 512px với tiles-v2; ngoài phạm vi zoom trả ảnh rỗng.
 * Chỉ trình duyệt từ tên miền được duyệt mới tải được (không mở cho app).
 */
export const UPLOAD_TILES_DEFAULT = { minzoom: 14, maxzoom: 19 } as const;
/** Màu nét chọn sẵn (hex 6 ký tự, không #); phần tử đầu là màu mặc định. Màu do dịch vụ vẽ vào ảnh nên chỉ nhận các giá trị này */
export const UPLOAD_COLORS = [
  "f5cc38",
  "e11d48",
  "0ea5e9",
  "16a34a",
  "a855f7",
  "ffffff",
] as const;
/** Mã code của lần upload: 1–10 ký tự chữ thường / số / _ / - (mã tự sinh luôn là 10 ký tự a-z0-9) */
export const UPLOAD_CODE_RE = /^[a-z0-9_-]{1,10}$/;
export const uploadTilesUrl = (
  apiBase: string,
  code: string,
  retina: boolean,
  color: string,
) =>
  `${apiBase}/tiles-v2/upload/${code}/{z}/{x}/{y}${retina ? "@2x" : ""}.png?c=${color.replace(/^#/, "")}`;
export const uploadMetaUrl = (apiBase: string, code: string) =>
  `${apiBase}/tiles-v2/upload/${code}/meta`;

export type UploadTilesMeta = {
  code: string;
  filename: string;
  /** cột latlng của lần upload (tâm khung bao các vùng): nơi bản đồ tự phóng tới */
  latlng: LatLng | null;
  polygonCount: number;
  bounds: Bounds | null;
  minzoom: number;
  maxzoom: number;
};

export type LatLng = { lat: number; lng: number };

/** Cột latlng (jsonb {lat, lng}, WGS84) → toạ độ hợp lệ hoặc null */
export function parseLatLng(v: unknown): LatLng | null {
  const o = (v ?? {}) as { lat?: unknown; lng?: unknown };
  const lat = num(o.lat);
  const lng = num(o.lng);
  return lat != null &&
    lng != null &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180
    ? { lat, lng }
    : null;
}

/** Phản hồi GET /tiles-v2/upload/:code/meta */
export function parseUploadMeta(raw: unknown): UploadTilesMeta | null {
  const r = (raw ?? {}) as Record<string, unknown>;
  const code = str(r.code);
  if (!code || !UPLOAD_CODE_RE.test(code)) return null;
  const b = r.bounds;
  const bounds =
    Array.isArray(b) &&
    b.length === 4 &&
    b.every((v) => typeof v === "number" && Number.isFinite(v))
      ? ([b[0], b[1], b[2], b[3]] as Bounds)
      : null;
  const min = num(r.minZoom);
  const max = num(r.maxZoom);
  const ok = min != null && max != null && min >= 0 && max <= 24 && max >= min;
  return {
    code,
    filename: str(r.originalFilename) ?? code,
    latlng: parseLatLng(r.latlng),
    polygonCount: num(r.polygonCount) ?? 0,
    bounds,
    minzoom: ok ? min : UPLOAD_TILES_DEFAULT.minzoom,
    maxzoom: ok ? max : UPLOAD_TILES_DEFAULT.maxzoom,
  };
}

export type DatasetMeta = {
  bounds: [number, number, number, number] | null;
  count: number | null;
  layer: string;
};

/** Phản hồi GET /datasets/<name>/meta: { name, version, bounds, count, layer } */
export function parseMeta(raw: unknown): DatasetMeta {
  const r = (raw ?? {}) as Record<string, unknown>;
  const b = r.bounds;
  const bounds =
    Array.isArray(b) &&
    b.length === 4 &&
    b.every((v) => typeof v === "number" && Number.isFinite(v))
      ? ([b[0], b[1], b[2], b[3]] as [number, number, number, number])
      : null;
  return {
    bounds,
    count: num(r.count) ?? null,
    layer: str(r.layer) ?? "parcels",
  };
}

/** Màu nét mặc định của mọi lớp line vừa tải (vàng, rõ trên ảnh vệ tinh lẫn nền sáng); đổi được từng lớp */
export const DEFAULT_LINE_COLOR = "#f5cc38";

export type Bounds = [number, number, number, number];

function extend(b: Bounds | null, x: number, y: number): Bounds {
  return b
    ? [
        Math.min(b[0], x),
        Math.min(b[1], y),
        Math.max(b[2], x),
        Math.max(b[3], y),
      ]
    : [x, y, x, y];
}

/** Duyệt toạ độ lồng nhau; trả về false nếu gặp giá trị không phải số */
function walk(coords: unknown, visit: (x: number, y: number) => void): boolean {
  if (!Array.isArray(coords)) return false;
  if (typeof coords[0] === "number") {
    if (
      coords.length < 2 ||
      typeof coords[1] !== "number" ||
      !Number.isFinite(coords[0]) ||
      !Number.isFinite(coords[1])
    ) {
      return false;
    }
    visit(coords[0], coords[1]);
    return true;
  }
  return coords.every((c) => walk(c, visit));
}

const GEOMETRY_TYPES = new Set([
  "Point",
  "MultiPoint",
  "LineString",
  "MultiLineString",
  "Polygon",
  "MultiPolygon",
]);

export type LocalGeojson = {
  data: FeatureCollection;
  /** số đối tượng hợp lệ */
  count: number;
  /** số đối tượng bị bỏ (không có hình / sai toạ độ) */
  skipped: number;
  bounds: Bounds | null;
};

/**
 * Đọc file GeoJSON mở từ máy (FeatureCollection | Feature | hình học đơn).
 * Toạ độ phải là WGS84 (kinh độ, vĩ độ); file ở hệ mét (VN-2000) sẽ bị từ chối.
 */
export function parseLocalGeojson(
  text: string,
): { ok: true; value: LocalGeojson } | { ok: false; error: string } {
  let raw: unknown;
  try {
    raw = JSON.parse(text.replace(/^﻿/, ""));
  } catch {
    return { ok: false, error: "File không phải JSON hợp lệ." };
  }
  const obj = (raw ?? {}) as {
    type?: string;
    features?: unknown;
    geometry?: unknown;
  };
  let features: unknown[];
  if (obj.type === "FeatureCollection" && Array.isArray(obj.features))
    features = obj.features;
  else if (obj.type === "Feature") features = [raw];
  else if (typeof obj.type === "string" && GEOMETRY_TYPES.has(obj.type)) {
    features = [{ type: "Feature", properties: {}, geometry: raw }];
  } else {
    return {
      ok: false,
      error:
        "Không phải GeoJSON (cần FeatureCollection, Feature hoặc hình học).",
    };
  }

  const kept: Feature[] = [];
  let bounds: Bounds | null = null;
  let skipped = 0;
  for (const f of features as Array<{
    geometry?: { type?: string; coordinates?: unknown } | null;
    properties?: unknown;
  }>) {
    const g = f?.geometry;
    let fb: Bounds | null = null;
    const ok =
      !!g &&
      typeof g.type === "string" &&
      GEOMETRY_TYPES.has(g.type) &&
      walk(g.coordinates, (x, y) => {
        fb = extend(fb, x, y);
      }) &&
      fb !== null;
    if (!ok) {
      skipped += 1;
      continue;
    }
    const b = fb as unknown as Bounds;
    bounds = extend(extend(bounds, b[0], b[1]), b[2], b[3]);
    kept.push({
      type: "Feature",
      geometry: g as Geometry,
      properties: (f.properties && typeof f.properties === "object"
        ? f.properties
        : {}) as Feature["properties"],
    });
  }
  if (!kept.length)
    return { ok: false, error: "File không có đối tượng nào có hình hợp lệ." };
  const b = bounds as unknown as Bounds;
  if (!(b[0] >= -180 && b[2] <= 180 && b[1] >= -90 && b[3] <= 90)) {
    return {
      ok: false,
      error:
        "Toạ độ phải là WGS84 (kinh độ, vĩ độ) — file có vẻ đang ở hệ toạ độ mét (VN-2000?).",
    };
  }
  return {
    ok: true,
    value: {
      data: { type: "FeatureCollection", features: kept },
      count: kept.length,
      skipped,
      bounds: b,
    },
  };
}

/** Giới hạn file mở từ máy: parse + vẽ ở trình duyệt nên không nên quá lớn */
export const LOCAL_GEOJSON_MAX_BYTES = 60 * 1024 * 1024;

// ---------- File quy hoạch (file_upload_planning) ----------

/**
 * Địa chỉ tile / dữ liệu của file quy hoạch: qua Next (kiểm tra ADMIN), không gọi thẳng dịch vụ quy hoạch.
 * path: tiles/{z}/{x}/{y} (mbtiles) · mvt/{z}/{x}/{y} (geojson / dgn) · kmz · kmz/image/{n}
 */
export const planningFileViewUrl = (id: number, path: string) =>
  `/api/admin/planning/map-files/${id}/view/${path}`;

/**
 * Mapbox ẩn lớp khi zoom ≥ maxzoom của lớp. Khoảng hiển thị của 2 tầng tính CẢ HAI ĐẦU
 * (tầng 1 raster 12–16, tầng 2 vector 16,1–18) → cộng một chút để đúng mức cuối vẫn hiện.
 */
export const layerMaxZoom = (maxZoom: number) => maxZoom + 0.0001;

/** Bóc phản hồi /view/kmz của dịch vụ quy hoạch: { data: { overlays, geojson, truncated, unsupportedImages } } */
export type KmzViewOverlay = {
  index: number;
  name: string | null;
  coordinates: [
    [number, number],
    [number, number],
    [number, number],
    [number, number],
  ];
  bbox: Bounds;
};
export type KmzView = {
  overlays: KmzViewOverlay[];
  geojson: FeatureCollection;
  truncated: number;
  unsupportedImages: number;
};

export function parseKmzView(raw: unknown): KmzView | null {
  const d = ((raw ?? {}) as { data?: unknown }).data as
    Record<string, unknown> | undefined;
  if (!d || !Array.isArray(d.overlays)) return null;
  const overlays: KmzViewOverlay[] = [];
  for (const o of d.overlays as Array<Record<string, unknown>>) {
    const c = o.coordinates;
    const b = o.bbox;
    if (
      !Array.isArray(c) ||
      c.length !== 4 ||
      !Array.isArray(b) ||
      b.length !== 4 ||
      typeof o.index !== "number"
    )
      continue;
    overlays.push({
      index: o.index,
      name: typeof o.name === "string" ? o.name : null,
      coordinates: c as KmzViewOverlay["coordinates"],
      bbox: b as Bounds,
    });
  }
  const g = d.geojson as FeatureCollection | undefined;
  return {
    overlays,
    geojson:
      g && g.type === "FeatureCollection" && Array.isArray(g.features)
        ? g
        : { type: "FeatureCollection", features: [] },
    truncated: typeof d.truncated === "number" ? d.truncated : 0,
    unsupportedImages:
      typeof d.unsupportedImages === "number" ? d.unsupportedImages : 0,
  };
}
