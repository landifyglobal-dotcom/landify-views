"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Map as MapboxMap, MapLayerMouseEvent } from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import type { FeatureCollection, Geometry } from "geojson";
import { CAN_THO_MAP_CENTER } from "@/lib/sample-room-listings";
import { getPlanningMapFileAction } from "@/app/actions/admin-planning.actions";
import { ARTICLE_LAYER_ZOOM } from "@/lib/planning-articles";
import {
  contentSummary,
  locationSummary,
  mapFileName,
  type PlanningMapFile,
} from "@/lib/planning-files";
import { formatBytes } from "@/lib/planning-format";
import {
  layerMaxZoom,
  parseKmzView,
  parseUploadMeta,
  planningFileViewUrl,
  TILES_V2,
  uploadMetaUrl,
  uploadTilesUrl,
  UPLOAD_COLORS,
  type Bounds,
} from "@/lib/planning-map";

type EntrySource =
  | {
      type: "vector";
      tiles: string[];
      minzoom: number;
      maxzoom: number;
      sourceLayer: string;
      layerMinzoom?: number;
    }
  | {
      type: "raster";
      tiles: string[];
      minzoom: number;
      maxzoom: number;
      tileSize: number;
    }
  | {
      type: "image";
      url: string;
      coordinates: [
        [number, number],
        [number, number],
        [number, number],
        [number, number],
      ];
    }
  | { type: "geojson"; data: FeatureCollection };

type Entry = {
  id: string;
  label: string;
  kind: "planning-file" | "upload";
  color: string;
  visible: boolean;
  /** tô nền nhạt bên trong vùng (mặc định tắt: chỉ vẽ nét ranh) */
  fill: boolean;
  /** độ đậm của lớp (0.1–1, mặc định 1): ảnh raster, nét, điểm và nền */
  opacity?: number;
  status: "loading" | "ok" | "error";
  error?: string;
  note?: string;
  /** thông tin file hiển thị ở panel (nội dung, dung lượng, vị trí) */
  info?: string[];
  source?: EntrySource;
  bounds: Bounds | null;
  /** khoảng zoom hiển thị của lớp (cả hai đầu) — vd. tầng 1 raster 12–16, tầng 2 vector 16,1–18 */
  zoomRange?: { min: number; max: number };
  /** tầng của file QH: 1 = raster (MBTiles / KMZ), 2 = vector (DGN / GeoJSON). Tầng 1 không có tầng 2 đi kèm thì hiện đủ mọi mức zoom */
  tier?: 1 | 2;
  /** vị trí phóng tới riêng (vd. cột latlng của lần upload); ưu tiên hơn bounds */
  view?: { lng: number; lat: number; zoom: number };
};

const STYLES = {
  satellite: {
    url: "mapbox://styles/mapbox/satellite-streets-v12",
    label: "Vệ tinh",
  },
  streets: { url: "mapbox://styles/mapbox/streets-v12", label: "Đường phố" },
} as const;

/** mọi mức zoom của bản đồ */
const FULL_ZOOM = { min: 0, max: 22 };
/** Khoảng zoom hiển thị thực tế: tầng 1 (raster) mà không có tầng 2 (vector) đi kèm → hiện đủ mọi mức zoom */
const effectiveZoom = (e: Entry, all: Entry[]) =>
  e.tier === 1 && !all.some((x) => x.tier === 2) ? FULL_ZOOM : e.zoomRange;
const zoomLabel = (z?: { min: number; max: number }) =>
  !z
    ? ""
    : z === FULL_ZOOM
      ? "mọi mức zoom"
      : `zoom ${String(z.min).replace(".", ",")}–${String(z.max).replace(".", ",")}`;

/** Màu vẽ của lớp: tầng 2 (DGN / GeoJSON) tô theo mã màu color_hex của từng vùng (thiếu / sai mã → màu mặc định của lớp) */
const colorOf = (e: Entry): string | mapboxgl.Expression =>
  e.tier === 2
    ? (["to-color", ["get", "color_hex"], e.color] as mapboxgl.Expression)
    : e.color;

/** độ đậm của lớp (0.1–1, mặc định 1) — áp cho ảnh raster, nét, điểm và nền của mọi file */
const opacityOf = (e: Entry) => e.opacity ?? 1;
/** độ đậm nền gốc: vùng tầng 2 tô rõ theo color_hex, các lớp khác chỉ tô nhạt */
const fillBase = (e: Entry) => (e.tier === 2 ? 0.55 : 0.14);

const fillId = (id: string) => `${id}:fill`;
const lineId = (id: string) => `${id}:line`;
const rasterId = (id: string) => `${id}:raster`;
const pointId = (id: string) => `${id}:point`;

const btn =
  "rounded-md px-1.5 py-0.5 text-xs font-semibold text-[#115E59] hover:bg-teal-50 disabled:cursor-not-allowed disabled:text-slate-400";

/**
 * Bản đồ nội bộ cho ADMIN: chỉ hiển thị file quy hoạch (file_upload_planning) được chọn từ quản lý
 * (nút "Bản đồ" → ?file=…) hoặc từ danh sách trong panel. Panel bên trái chỉ cho xem thông tin file.
 * Tile tải qua route proxy có kiểm tra ADMIN của Next.
 */
export function AdminInternalMap({
  apiBase,
  initialUploadCode = null,
  initialFileRefs = [],
}: {
  apiBase: string;
  /** mã code của lần upload line (link ?code=…): tự phóng tới vị trí của nó */
  initialUploadCode?: string | null;
  /** mở sẵn các file quy hoạch theo id hoặc mã code (link ?file=100020 / ?file=xgg3z5ladg) */
  initialFileRefs?: string[];
}) {
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapboxMap | null>(null);
  const appliedRef = useRef<Set<string>>(new Set());
  /** URL tile đang dùng của lớp raster (đổi màu line upload = đổi URL → dựng lại nguồn) */
  const rasterUrlRef = useRef<Map<string, string>>(new Map());
  /** style hiện tại đã nạp xong (isStyleLoaded() trả false cả khi chỉ đang tải tile nên không dùng được) */
  const styleReadyRef = useRef(false);
  const [mapReady, setMapReady] = useState(false);
  /** panel thông tin file bên trái: mặc định ẩn mỗi lần mở trang, bấm nút để hiện */
  const [panelOpen, setPanelOpen] = useState(false);
  const togglePanel = () => setPanelOpen((open) => !open);
  // khung bản đồ đổi kích thước khi panel ẩn/hiện
  useEffect(() => {
    const id = window.setTimeout(() => mapRef.current?.resize(), 50);
    return () => window.clearTimeout(id);
  }, [panelOpen]);
  const [styleVersion, setStyleVersion] = useState(0);
  const [styleKey, setStyleKey] = useState<keyof typeof STYLES>("satellite");
  const styleKeyRef = useRef(styleKey);
  styleKeyRef.current = styleKey;

  /** thuộc tính đối tượng vừa bấm (của file đang mở) */
  const [featureInfo, setFeatureInfo] = useState<{
    label: string;
    props: Array<[string, string]>;
  } | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const entriesRef = useRef<Entry[]>([]);
  entriesRef.current = entries;

  const patchEntry = useCallback((id: string, patch: Partial<Entry>) => {
    setEntries((prev) =>
      prev.map((e) => (e.id === id ? { ...e, ...patch } : e)),
    );
  }, []);

  /** phóng tới khung bao; minZoom: lớp ảnh chỉ có từ mức zoom này → không dừng ở mức xa hơn (sẽ không thấy gì) */
  const fit = useCallback(
    (b: Bounds | null, minZoom?: number, maxZoom?: number) => {
      const map = mapRef.current;
      if (!map || !b) return;
      const bounds: [[number, number], [number, number]] = [
        [b[0], b[1]],
        [b[2], b[3]],
      ];
      if (!minZoom) {
        map.fitBounds(bounds, { padding: 60, maxZoom: 19, duration: 800 });
        return;
      }
      const cam = map.cameraForBounds(bounds, { padding: 60, maxZoom: 19 });
      if (!cam || !cam.center) return;
      const c = cam.center as { lng: number; lat: number } | [number, number];
      const zoom = Math.max(cam.zoom ?? minZoom, minZoom);
      map.easeTo({
        center: c,
        zoom: maxZoom ? Math.min(zoom, maxZoom) : zoom,
        duration: 800,
      });
    },
    [],
  );

  /** bay tới một điểm (cột latlng) ở mức zoom cho trước */
  const flyToView = useCallback(
    (v: { lng: number; lat: number; zoom: number }) => {
      mapRef.current?.easeTo({
        center: [v.lng, v.lat],
        zoom: v.zoom,
        duration: 900,
      });
    },
    [],
  );

  // ---------- khởi tạo bản đồ ----------
  useEffect(() => {
    if (!token || !containerRef.current || mapRef.current) return;
    let cancelled = false;
    (async () => {
      const mapboxgl = (await import("mapbox-gl")).default;
      if (cancelled || !containerRef.current) return;
      mapboxgl.accessToken = token;
      const map = new mapboxgl.Map({
        container: containerRef.current,
        style: STYLES[styleKeyRef.current].url, // bật lại bản đồ giữ nguyên nền đã chọn
        center: [CAN_THO_MAP_CENTER.lng, CAN_THO_MAP_CENTER.lat],
        zoom: CAN_THO_MAP_CENTER.zoom,
        attributionControl: false,
      });
      map.addControl(
        new mapboxgl.NavigationControl({ showCompass: false }),
        "top-right",
      );
      map.addControl(
        new mapboxgl.ScaleControl({ unit: "metric" }),
        "bottom-right",
      );
      map.addControl(
        new mapboxgl.AttributionControl({ compact: true }),
        "bottom-left",
      );

      map.on("load", () => {
        map.resize();
        setMapReady(true);
      });
      // đổi nền bản đồ → style mới mất hết lớp: dựng lại từ state
      map.on("style.load", () => {
        styleReadyRef.current = true;
        appliedRef.current = new Set();
        setStyleVersion((v) => v + 1);
      });

      // tile lỗi (vd. 403 do tên miền chưa được duyệt) → báo trên lớp tương ứng
      map.on("error", (ev) => {
        const e = ev as unknown as {
          sourceId?: string;
          error?: { status?: number; message?: string };
        };
        const sid = e.sourceId;
        if (
          !sid ||
          !entriesRef.current.some((x) => x.id === sid && x.status !== "error")
        )
          return;
        const status = e.error?.status;
        setEntries((prev) =>
          prev.map((x) =>
            x.id === sid && x.status !== "error"
              ? {
                  ...x,
                  status: "error",
                  error:
                    status === 403
                      ? "Dịch vụ quy hoạch từ chối (403): tên miền trang này chưa có trong LOADING_ALLOWED_ORIGINS."
                      : status === 404
                        ? "Không tìm thấy dữ liệu (404)."
                        : `Tải tile lỗi${status ? ` (${status})` : ""}: ${e.error?.message ?? "không rõ nguyên nhân"}`,
                }
              : x,
          ),
        );
      });

      // bấm trúng đối tượng của file đang mở → hiện thuộc tính ở panel nổi; bấm chỗ khác: không hiện gì
      const layersOf = () =>
        entriesRef.current
          .flatMap((x) => [lineId(x.id), fillId(x.id), pointId(x.id)])
          .filter((l) => map.getLayer(l));
      map.on("click", (ev: MapLayerMouseEvent) => {
        const layers = layersOf();
        const f = layers.length
          ? map.queryRenderedFeatures(ev.point, { layers })[0]
          : undefined;
        if (!f) {
          setFeatureInfo(null);
          return;
        }
        const owner = entriesRef.current.find(
          (x) =>
            f.layer &&
            [lineId(x.id), fillId(x.id), pointId(x.id)].includes(f.layer.id),
        );
        setFeatureInfo({
          label: owner?.label ?? "",
          props: Object.entries(f.properties ?? {})
            .slice(0, 30)
            .map(([k, v]): [string, string] => [
              k,
              typeof v === "object" ? JSON.stringify(v) : String(v),
            ]),
        });
      });
      map.on("mousemove", (ev: MapLayerMouseEvent) => {
        const layers = layersOf();
        map.getCanvas().style.cursor =
          layers.length &&
          map.queryRenderedFeatures(ev.point, { layers }).length
            ? "pointer"
            : "";
      });

      mapRef.current = map;
    })();
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      appliedRef.current = new Set();
      rasterUrlRef.current = new Map();
      styleReadyRef.current = false;
      setMapReady(false);
    };
  }, [token]);

  // ---------- đồng bộ state → lớp trên bản đồ ----------
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !styleReadyRef.current) return;
    const applied = appliedRef.current;
    /** chỉ lớp của nhóm đang mở (và đang bật) mới hiện trên bản đồ */
    const shownOnMap = (e: Entry) => e.visible;

    // lớp đã bị gỡ khỏi state
    for (const id of Array.from(applied)) {
      if (entries.some((e) => e.id === id)) continue;
      for (const l of [lineId(id), fillId(id), rasterId(id), pointId(id)])
        if (map.getLayer(l)) map.removeLayer(l);
      if (map.getSource(id)) map.removeSource(id);
      applied.delete(id);
    }

    for (const e of entries) {
      if (!e.source) continue;
      if (e.source.type === "raster" || e.source.type === "image") {
        const srcKey =
          e.source.type === "raster" ? e.source.tiles[0] : e.source.url;
        // khoảng zoom hiển thị riêng của lớp (nếu có); mặc định theo phạm vi tile của nguồn
        const ez = effectiveZoom(e, entries);
        const layerZoom = ez
          ? { minzoom: ez.min, maxzoom: layerMaxZoom(ez.max) }
          : e.source.type === "raster"
            ? { minzoom: e.source.minzoom }
            : {};
        if (applied.has(e.id) && rasterUrlRef.current.get(e.id) !== srcKey) {
          if (map.getLayer(rasterId(e.id))) map.removeLayer(rasterId(e.id));
          if (map.getSource(e.id)) map.removeSource(e.id);
          applied.delete(e.id);
        }
        if (!applied.has(e.id)) {
          rasterUrlRef.current.set(e.id, srcKey);
          if (e.source.type === "raster") {
            map.addSource(e.id, {
              type: "raster",
              tiles: e.source.tiles,
              tileSize: e.source.tileSize,
              minzoom: e.source.minzoom,
              maxzoom: e.source.maxzoom,
            });
          } else {
            map.addSource(e.id, {
              type: "image",
              url: e.source.url,
              coordinates: e.source.coordinates,
            });
          }
          map.addLayer({
            id: rasterId(e.id),
            type: "raster",
            source: e.id,
            ...layerZoom,
            paint: {
              "raster-opacity": opacityOf(e),
              "raster-fade-duration": 0,
            },
            layout: { visibility: shownOnMap(e) ? "visible" : "none" },
          } as mapboxgl.AnyLayer);
          applied.add(e.id);
        } else {
          map.setPaintProperty(rasterId(e.id), "raster-opacity", opacityOf(e));
          map.setLayoutProperty(
            rasterId(e.id),
            "visibility",
            shownOnMap(e) ? "visible" : "none",
          );
        }
        continue;
      }
      if (!applied.has(e.id)) {
        if (e.source.type === "vector") {
          map.addSource(e.id, {
            type: "vector",
            tiles: e.source.tiles,
            minzoom: e.source.minzoom,
            maxzoom: e.source.maxzoom,
          });
        } else {
          map.addSource(e.id, { type: "geojson", data: e.source.data });
        }
        const common =
          e.source.type === "vector"
            ? {
                source: e.id,
                "source-layer": e.source.sourceLayer,
                ...(effectiveZoom(e, entries)
                  ? {
                      minzoom: effectiveZoom(e, entries)!.min,
                      maxzoom: layerMaxZoom(effectiveZoom(e, entries)!.max),
                    }
                  : e.source.layerMinzoom
                    ? { minzoom: e.source.layerMinzoom, maxzoom: 24 }
                    : {}),
              }
            : {
                source: e.id,
                ...(effectiveZoom(e, entries)
                  ? {
                      minzoom: effectiveZoom(e, entries)!.min,
                      maxzoom: layerMaxZoom(effectiveZoom(e, entries)!.max),
                    }
                  : {}),
              };
        map.addLayer({
          id: fillId(e.id),
          type: "fill",
          ...common,
          filter: ["==", ["geometry-type"], "Polygon"],
          paint: {
            "fill-color": colorOf(e),
            "fill-opacity": fillBase(e) * opacityOf(e),
          },
          layout: { visibility: shownOnMap(e) && e.fill ? "visible" : "none" },
        } as mapboxgl.AnyLayer);
        map.addLayer({
          id: lineId(e.id),
          type: "line",
          ...common,
          paint: {
            "line-color": colorOf(e),
            "line-opacity": opacityOf(e),
            "line-width": [
              "interpolate",
              ["linear"],
              ["zoom"],
              10,
              0.6,
              17,
              1.4,
              20,
              2.4,
            ],
          },
          layout: {
            "line-join": "round",
            visibility: shownOnMap(e) ? "visible" : "none",
          },
        } as mapboxgl.AnyLayer);
        // nguồn GeoJSON (vd. Placemark của kmz) có thể có điểm
        if (e.source.type === "geojson") {
          map.addLayer({
            id: pointId(e.id),
            type: "circle",
            ...common,
            filter: ["==", ["geometry-type"], "Point"],
            paint: {
              "circle-radius": 5,
              "circle-color": e.color,
              "circle-opacity": opacityOf(e),
              "circle-stroke-opacity": opacityOf(e),
              "circle-stroke-color": "#ffffff",
              "circle-stroke-width": 1.5,
            },
            layout: { visibility: shownOnMap(e) ? "visible" : "none" },
          } as mapboxgl.AnyLayer);
        }
        applied.add(e.id);
      } else {
        map.setPaintProperty(lineId(e.id), "line-color", colorOf(e));
        map.setPaintProperty(fillId(e.id), "fill-color", colorOf(e));
        map.setPaintProperty(
          fillId(e.id),
          "fill-opacity",
          fillBase(e) * opacityOf(e),
        );
        map.setPaintProperty(lineId(e.id), "line-opacity", opacityOf(e));
        if (map.getLayer(pointId(e.id))) {
          map.setPaintProperty(pointId(e.id), "circle-color", e.color);
          map.setPaintProperty(pointId(e.id), "circle-opacity", opacityOf(e));
          map.setPaintProperty(
            pointId(e.id),
            "circle-stroke-opacity",
            opacityOf(e),
          );
          map.setLayoutProperty(
            pointId(e.id),
            "visibility",
            shownOnMap(e) ? "visible" : "none",
          );
        }
        map.setLayoutProperty(
          lineId(e.id),
          "visibility",
          shownOnMap(e) ? "visible" : "none",
        );
        map.setLayoutProperty(
          fillId(e.id),
          "visibility",
          shownOnMap(e) && e.fill ? "visible" : "none",
        );
      }
    }

    // tầng 1 đổi khoảng zoom khi tầng 2 được thêm / gỡ
    for (const e of entries) {
      const z = e.tier === 1 ? effectiveZoom(e, entries) : undefined;
      if (!z) continue;
      for (const l of [
        lineId(e.id),
        fillId(e.id),
        rasterId(e.id),
        pointId(e.id),
      ])
        if (map.getLayer(l))
          map.setLayerZoomRange(l, z.min, layerMaxZoom(z.max));
    }
  }, [entries, mapReady, styleVersion]);

  const changeStyle = (key: keyof typeof STYLES) => {
    setStyleKey(key);
    styleReadyRef.current = false;
    mapRef.current?.setStyle(STYLES[key].url);
  };

  const tabEntries = entries;

  /** chỉ xem file này: ẩn các lớp khác */
  const soloEntry = (id: string) =>
    setEntries((prev) => prev.map((e) => ({ ...e, visible: e.id === id })));
  const showAllInTab = () =>
    setEntries((prev) => prev.map((e) => ({ ...e, visible: true })));

  // ---------- File quy hoạch (file_upload_planning) ----------
  const [fileError, setFileError] = useState<string | null>(null);
  // lỗi mở file nằm trong panel → tự hiện panel để người dùng thấy
  useEffect(() => {
    if (fileError) setPanelOpen(true);
  }, [fileError]);
  const toggleFile = useCallback(
    async (f: PlanningMapFile, opts: { only?: "add" } = {}) => {
      const prefix = `pf:${f.id}`;
      const has = entriesRef.current.some(
        (e) => e.id === prefix || e.id.startsWith(`${prefix}:`),
      );
      if (has) {
        if (opts.only === "add") return;
        setEntries((prev) =>
          prev.filter((e) => e.id !== prefix && !e.id.startsWith(`${prefix}:`)),
        );
        return;
      }
      setFileError(null);
      const name = mapFileName(f);
      const bbox = f.bbox && f.bbox.length === 4 ? (f.bbox as Bounds) : null;
      const base = {
        kind: "planning-file" as const,
        info: [
          `${f.code ? `mã ${f.code} · ` : ""}${f.fileType.toUpperCase()} · ${formatBytes(Number(f.sizeBytes))}`,
          contentSummary(f),
          locationSummary(f),
        ].filter((x): x is string => !!x),
        visible: true,
        status: "ok" as const,
      };
      const raster = ARTICLE_LAYER_ZOOM.raster;
      const vector = ARTICLE_LAYER_ZOOM.vector;
      const zr = (z: { minZoom: number; maxZoom: number }) => ({
        min: z.minZoom,
        max: z.maxZoom,
      });
      const add = (list: Entry[]) => {
        if (
          entriesRef.current.some(
            (e) => e.id === prefix || e.id.startsWith(`${prefix}:`),
          )
        )
          return; // bấm đúp
        setEntries((prev) => [...prev, ...list]);
      };
      try {
        if (f.fileType === "mbtiles") {
          if (f.tileFormat === "pbf") {
            setFileError("File MBTiles vector (pbf) chưa vẽ được ở trang này.");
            return;
          }
          add([
            {
              ...base,
              id: prefix,
              label: `${name} (raster)`,
              color: "#0f766e",
              fill: false,
              opacity: 1,
              note: "Tầng 1 · MBTiles",
              tier: 1 as const,
              bounds: bbox,
              zoomRange: zr(raster),
              source: {
                type: "raster",
                tiles: [
                  `${window.location.origin}${planningFileViewUrl(f.id, "tiles/{z}/{x}/{y}")}`,
                ],
                minzoom: f.minZoom ?? 0,
                maxzoom: f.maxZoom ?? 22,
                tileSize: 256,
              },
            },
          ]);
          // chưa có tầng 2 đi kèm → raster hiện đủ mọi mức zoom, không ép mức zoom
          if (entriesRef.current.some((x) => x.tier === 2))
            fit(bbox, raster.minZoom, raster.maxZoom);
          else fit(bbox);
        } else if (f.fileType === "geojson" || f.fileType === "dgn") {
          add([
            {
              ...base,
              id: prefix,
              label: `${name} (vector)`,
              color: "#c2410c",
              fill: true,
              opacity: 1,
              note: `Tầng 2 · ${f.fileType === "dgn" ? "DGN" : "GeoJSON"} · tô theo mã màu (color_hex)`,
              tier: 2 as const,
              bounds: bbox,
              zoomRange: zr(vector),
              source: {
                type: "vector",
                tiles: [
                  `${window.location.origin}${planningFileViewUrl(f.id, "mvt/{z}/{x}/{y}")}`,
                ],
                minzoom: 0,
                maxzoom: vector.maxZoom,
                sourceLayer: "planning",
              },
            },
          ]);
          if (bbox) fit(bbox, vector.minZoom, vector.maxZoom);
          else if (f.latlng)
            flyToView({ ...f.latlng, zoom: vector.minZoom + 2 }); // chưa có khung bao: bay tới điểm vị trí
        } else {
          // kmz: các lớp ảnh + Placemark (tầng 1 → cùng khoảng zoom với raster)
          const res = await fetch(planningFileViewUrl(f.id, "kmz"), {
            cache: "no-store",
          });
          const body = (await res.json().catch(() => null)) as {
            error?: string | null;
          } | null;
          if (!res.ok) {
            setFileError(body?.error ?? `Không đọc được KMZ (${res.status}).`);
            return;
          }
          const view = parseKmzView(body);
          if (!view) {
            setFileError("Phản hồi KMZ không hợp lệ.");
            return;
          }
          const entriesOut: Entry[] = view.overlays.map((o) => ({
            ...base,
            id: `${prefix}:o${o.index}`,
            label: `${name} · ${o.name || `ảnh ${o.index + 1}`}`,
            color: "#0f766e",
            fill: false,
            opacity: 1,
            note: "Tầng 1 · KMZ",
            tier: 1 as const,
            bounds: o.bbox,
            zoomRange: zr(raster),
            source: {
              type: "image",
              url: `${window.location.origin}${planningFileViewUrl(f.id, `kmz/image/${o.index}`)}`,
              coordinates: o.coordinates,
            },
          }));
          if (view.geojson.features.length) {
            entriesOut.push({
              ...base,
              id: `${prefix}:p`,
              label: `${name} · điểm / đường / vùng`,
              color: "#7c3aed",
              fill: true,
              note: `Tầng 1 · KMZ · ${view.geojson.features.length.toLocaleString("vi-VN")} đối tượng${view.truncated ? ` (bỏ ${view.truncated} đối tượng vượt giới hạn)` : ""}`,
              tier: 1 as const,
              bounds: bbox,
              zoomRange: zr(raster),
              source: { type: "geojson", data: view.geojson },
            });
          }
          if (!entriesOut.length) {
            setFileError(
              view.unsupportedImages
                ? "KMZ chỉ có ảnh định dạng chưa hiển thị được (TIFF/BMP…)."
                : "KMZ không có lớp ảnh hay đối tượng nào để vẽ.",
            );
            return;
          }
          add(entriesOut);
          const union = entriesOut.reduce<Bounds | null>((acc, e) => {
            const b = e.bounds;
            if (!b) return acc;
            return acc
              ? [
                  Math.min(acc[0], b[0]),
                  Math.min(acc[1], b[1]),
                  Math.max(acc[2], b[2]),
                  Math.max(acc[3], b[3]),
                ]
              : b;
          }, null);
          fit(union ?? bbox, raster.minZoom, raster.maxZoom);
        }
      } catch {
        setFileError("Không kết nối được dịch vụ quy hoạch.");
      }
    },
    [fit, flyToView],
  );

  // mở sẵn các file quy hoạch trong link ?file=… (một lần, khi bản đồ sẵn sàng)
  const initialFilesDone = useRef(false);
  const initialFileKey = initialFileRefs.join(",");
  useEffect(() => {
    if (!mapReady || initialFilesDone.current || !initialFileKey) return;
    initialFilesDone.current = true;
    void (async () => {
      for (const id of initialFileKey.split(",")) {
        const res = await getPlanningMapFileAction(id);
        if (res.success) await toggleFile(res.data, { only: "add" });
        else setFileError(res.error);
      }
    })();
  }, [mapReady, initialFileKey, toggleFile]);

  /** Line của một lần upload GeoJSON theo mã code (ảnh PNG tiles-v2, dựng từ polygon đã lưu của upload đó) */
  const addUpload = useCallback(
    async (uploadCode: string) => {
      setFileError(null);
      const id = `up:${uploadCode}`;
      if (entriesRef.current.some((e) => e.id === id)) {
        setFileError(`Lần upload ${uploadCode} đã có trên bản đồ.`);
        return;
      }
      try {
        const res = await fetch(uploadMetaUrl(apiBase, uploadCode), {
          cache: "no-store",
        });
        if (res.status === 404) {
          setFileError(`Không có lần upload mã ${uploadCode}.`);
          return;
        }
        if (!res.ok) {
          setFileError(
            res.status === 403
              ? "Dịch vụ quy hoạch từ chối (403): tên miền trang này chưa có trong LOADING_ALLOWED_ORIGINS."
              : `Dịch vụ quy hoạch trả lỗi ${res.status}.`,
          );
          return;
        }
        const meta = parseUploadMeta(await res.json());
        if (!meta) {
          setFileError("Phản hồi của dịch vụ không hợp lệ.");
          return;
        }
        if (entriesRef.current.some((e) => e.id === id)) return; // trùng do bấm đúp / mở link hai lần
        const color = UPLOAD_COLORS[0]; // f5cc38
        const retina = window.devicePixelRatio > 1;
        // tự phóng tới vị trí cột latlng của lần upload; mức zoom vừa khung bao nhưng nằm trong [zoom nhỏ nhất có ảnh, 17]
        let view: Entry["view"];
        if (meta.latlng) {
          const map = mapRef.current;
          const b = meta.bounds;
          const fitZoom =
            map && b
              ? map.cameraForBounds(
                  [
                    [b[0], b[1]],
                    [b[2], b[3]],
                  ],
                  { padding: 60 },
                )?.zoom
              : undefined;
          view = {
            lng: meta.latlng.lng,
            lat: meta.latlng.lat,
            zoom: Math.min(Math.max(fitZoom ?? 16, meta.minzoom), 17),
          };
        }
        setEntries((prev) => [
          ...prev,
          {
            id,
            label: `${meta.code} · ${meta.filename}`,
            kind: "upload",
            color: `#${color}`,
            visible: true,
            fill: false,
            opacity: 1,
            status: "ok",
            note: meta.polygonCount
              ? `${meta.polygonCount.toLocaleString("vi-VN")} vùng · zoom ${meta.minzoom}–${meta.maxzoom}`
              : "chưa có vùng nào (upload chưa xử lý xong hoặc rỗng)",
            bounds: meta.bounds,
            view,
            source: {
              type: "raster",
              tiles: [uploadTilesUrl(apiBase, meta.code, retina, color)],
              minzoom: meta.minzoom,
              maxzoom: meta.maxzoom,
              tileSize: TILES_V2.tileSize,
            },
          },
        ]);
        if (view) flyToView(view);
        else fit(meta.bounds, meta.minzoom); // lần upload chưa có latlng: phóng theo khung bao
      } catch {
        setFileError("Không kết nối được dịch vụ quy hoạch từ trình duyệt.");
      }
    },
    [apiBase, fit, flyToView],
  );

  // mở sẵn ?code=…: file quy hoạch có mã này, nếu không có thì line của lần upload có mã này (zoom tới vị trí của nó)
  const initialCodeDone = useRef(false);
  useEffect(() => {
    if (!mapReady || initialCodeDone.current || !initialUploadCode) return;
    initialCodeDone.current = true;
    void (async () => {
      const res = await getPlanningMapFileAction(initialUploadCode);
      if (res.success) await toggleFile(res.data, { only: "add" });
      else await addUpload(initialUploadCode);
    })();
  }, [mapReady, initialUploadCode, addUpload, toggleFile]);

  if (!token) {
    return (
      <div className="rounded-2xl bg-amber-50 p-5 text-sm text-amber-900">
        Thiếu <code className="font-semibold">NEXT_PUBLIC_MAPBOX_TOKEN</code>{" "}
        trong file <code>.env</code> — không tải được bản đồ.
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-5.5rem)] min-h-[480px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_2px_12px_rgba(15,23,42,0.04)] md:h-[calc(100vh-3rem)] md:flex-row">
      <aside
        className={`max-h-[45%] w-full shrink-0 flex-col gap-4 overflow-y-auto border-b border-slate-100 p-4 md:max-h-none md:w-80 md:border-r md:border-b-0 ${
          panelOpen ? "flex" : "hidden"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-lg font-semibold text-slate-900">
            Bản đồ nội bộ
          </h1>
        </div>

        {fileError ? (
          <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-800">
            {fileError}
          </p>
        ) : null}

        {/* lớp của nhóm đang mở: thao tác chi tiết từng file */}
        <section className="min-h-0">
          <div className="mb-1.5 flex items-center justify-between">
            <h2 className="text-xs font-semibold text-slate-600">
              File đang mở ({tabEntries.length})
            </h2>
            {tabEntries.length > 1 && tabEntries.some((e) => !e.visible) ? (
              <button type="button" className={btn} onClick={showAllInTab}>
                Hiện tất cả
              </button>
            ) : null}
          </div>
          {tabEntries.length === 0 ? (
            <p className="text-xs text-slate-400">
              Chưa có file nào — bấm nút “Bản đồ” ở trang quản lý file hoặc bài
              viết để xem.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {tabEntries.map((e) => (
                <li
                  key={e.id}
                  className="rounded-lg border border-slate-200 px-2.5 py-2"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="h-3 w-3 shrink-0 rounded-full border border-slate-300"
                      style={{ background: e.color }}
                      aria-hidden="true"
                    />
                    <span
                      className="min-w-0 flex-1 truncate text-sm font-medium text-slate-800"
                      title={e.label}
                    >
                      {e.label}
                    </span>
                    <button
                      type="button"
                      className={btn}
                      onClick={() => patchEntry(e.id, { visible: !e.visible })}
                      title={e.visible ? "Ẩn lớp" : "Hiện lớp"}
                    >
                      {e.visible ? "Ẩn" : "Hiện"}
                    </button>
                    <button
                      type="button"
                      className="rounded-md px-1.5 py-0.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                      onClick={() =>
                        setEntries((prev) => prev.filter((x) => x.id !== e.id))
                      }
                      title="Gỡ lớp"
                    >
                      ✕
                    </button>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-500">
                    {e.status === "loading" ? <span>Đang tải…</span> : null}
                    <label className="flex items-center gap-1">
                      độ đậm {Math.round(opacityOf(e) * 100)}%
                      <input
                        type="range"
                        min={0.1}
                        max={1}
                        step={0.05}
                        value={opacityOf(e)}
                        onChange={(ev) =>
                          patchEntry(e.id, {
                            opacity: Number(ev.target.value),
                          })
                        }
                        aria-label={`Độ đậm của ${e.label}`}
                        className="h-3 w-24 accent-[#115E59]"
                      />
                    </label>
                    {e.source?.type === "raster" ||
                    e.source?.type === "image" ? null : (
                      <label className="flex cursor-pointer items-center gap-1">
                        <input
                          type="checkbox"
                          checked={e.fill}
                          onChange={() => patchEntry(e.id, { fill: !e.fill })}
                          className="h-3 w-3 accent-[#115E59]"
                        />
                        tô nền
                      </label>
                    )}
                    {e.view || e.bounds ? (
                      <button
                        type="button"
                        className="font-semibold text-[#115E59] hover:underline"
                        onClick={() =>
                          e.view
                            ? flyToView(e.view)
                            : effectiveZoom(e, entries) === e.zoomRange &&
                                e.zoomRange
                              ? fit(e.bounds, e.zoomRange.min, e.zoomRange.max)
                              : fit(
                                  e.bounds,
                                  e.source?.type === "raster"
                                    ? e.source.minzoom
                                    : undefined,
                                )
                        }
                      >
                        Phóng tới lớp
                      </button>
                    ) : null}
                    {tabEntries.length > 1 ? (
                      <button
                        type="button"
                        className="font-semibold text-[#115E59] hover:underline"
                        onClick={() => soloEntry(e.id)}
                        title="Chỉ hiện lớp này, ẩn các lớp khác"
                      >
                        Chỉ xem lớp này
                      </button>
                    ) : null}
                  </div>
                  {e.note ? (
                    <p className="mt-1 text-[11px] text-slate-500">
                      {e.note}
                      {e.zoomRange
                        ? ` · ${zoomLabel(effectiveZoom(e, entries))}`
                        : ""}
                    </p>
                  ) : null}
                  {e.info?.length ? (
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {e.info.join(" · ")}
                    </p>
                  ) : null}
                  {e.status === "error" ? (
                    <p className="mt-1 text-[11px] text-rose-700">{e.error}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      </aside>

      <div className="relative min-h-[260px] flex-1">
        {/* mapbox-gl.css đặt .mapboxgl-map { position: relative } nên container phải có khung cha absolute riêng */}
        <div className="absolute inset-0">
          <div ref={containerRef} className="h-full w-full" />
        </div>
        {featureInfo ? (
          <aside className="absolute top-3 right-14 z-10 max-h-[70%] w-72 overflow-y-auto rounded-xl bg-white/95 p-3 text-xs shadow-lg">
            <div className="mb-1.5 flex items-start justify-between gap-2">
              <p className="font-semibold text-slate-800">
                {featureInfo.label || "Đối tượng"}
              </p>
              <button
                type="button"
                onClick={() => setFeatureInfo(null)}
                className="rounded px-1 text-slate-500 hover:bg-slate-100"
                aria-label="Đóng"
              >
                ✕
              </button>
            </div>
            {featureInfo.props.length ? (
              <dl className="space-y-0.5">
                {featureInfo.props.map(([k, v]) => (
                  <div key={k} className="flex gap-2">
                    <dt
                      className="w-24 shrink-0 truncate text-slate-500"
                      title={k}
                    >
                      {k}
                    </dt>
                    <dd className="min-w-0 flex-1 break-words text-slate-800">
                      {v}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="text-slate-500">Đối tượng không có thuộc tính.</p>
            )}
          </aside>
        ) : null}
        <button
          type="button"
          onClick={togglePanel}
          aria-pressed={panelOpen}
          title={panelOpen ? "Ẩn panel thông tin" : "Hiện panel thông tin"}
          className="absolute top-3 left-3 z-10 flex h-8 items-center gap-1.5 rounded-lg bg-white/95 px-2.5 text-xs font-semibold text-slate-700 shadow hover:bg-white"
        >
          <svg
            viewBox="0 0 24 24"
            width="14"
            height="14"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect x="3" y="4" width="18" height="16" rx="2" />
            <path d="M9 4v16" />
          </svg>
          {panelOpen ? "Ẩn panel" : "Hiện panel"}
        </button>
        <div
          className={`absolute top-3 left-[7.5rem] flex overflow-hidden rounded-lg bg-white/95 text-xs font-semibold shadow`}
        >
          {(Object.keys(STYLES) as Array<keyof typeof STYLES>).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => changeStyle(k)}
              className={`px-3 py-1.5 ${styleKey === k ? "bg-[#115E59] text-white" : "text-slate-700 hover:bg-slate-100"}`}
            >
              {STYLES[k].label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
