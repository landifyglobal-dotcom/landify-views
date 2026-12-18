"use client";

import { useEffect, useRef, useState } from "react";
import type { Map as MapboxMap, MapLayerMouseEvent } from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { getPlanningMapFileAction } from "@/app/actions/admin-planning.actions";
import { planningFileViewUrl } from "@/lib/planning-map";
import { CAN_THO_MAP_CENTER } from "@/lib/sample-room-listings";
import type { LandGroupKey } from "@/lib/planning-land";

const STYLES = {
  streets: {
    url: "mapbox://styles/mapbox/streets-v12",
    label: "Đường phố",
  },
  satellite: {
    url: "mapbox://styles/mapbox/satellite-streets-v12",
    label: "Vệ tinh",
  },
} as const;

const SRC = "land-src";
const FILL = "land-fill";
const LINE = "land-line";
const PICK = "land-pick";
/** màu dự phòng khi vùng thiếu / sai color_hex */
const FALLBACK = "#94a3b8";

/** filter khớp đúng 1 nhóm (level + land_code + land_name); giá trị rỗng = thuộc tính không có trong tile */
const groupFilter = (g: LandGroupKey) => [
  "all",
  ...(["level", "land_code", "land_name"] as const).map((prop, i) => {
    const v = [g.level, g.landCode, g.landName][i];
    return v === null ? ["!", ["has", prop]] : ["==", ["get", prop], v];
  }),
];

/**
 * Bản đồ tổng quan các vùng của file DGN / GeoJSON, tô theo color_hex. Nhóm đang chọn được viền nổi bật,
 * các vùng khác mờ đi; bấm vào 1 vùng để chọn nhóm của nó.
 */
export function LandGroupsMap({
  fileId,
  selected,
  version,
  onPick,
  onClear,
}: {
  fileId: number;
  /** nhóm đang chọn ở danh sách (nổi bật trên bản đồ) */
  selected: LandGroupKey | null;
  /** đổi số này để nạp lại tile (sau khi sửa mã / tên) */
  version: number;
  onPick: (g: LandGroupKey) => void;
  /** bấm vào chỗ không có vùng nào → huỷ chọn */
  onClear: () => void;
}) {
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  const boxRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapboxMap | null>(null);
  const [ready, setReady] = useState(false);
  const [styleKey, setStyleKey] = useState<keyof typeof STYLES>("streets");
  const styleKeyRef = useRef(styleKey);
  styleKeyRef.current = styleKey;
  const [styleVersion, setStyleVersion] = useState(0);
  /** style hiện tại đã nạp xong (isStyleLoaded() trả false cả khi chỉ đang tải tile nên không dùng được) */
  const styleReadyRef = useRef(false);
  const [fitted, setFitted] = useState(false);
  const pickRef = useRef(onPick);
  pickRef.current = onPick;
  const clearRef = useRef(onClear);
  clearRef.current = onClear;
  const selectedRef = useRef(selected);
  selectedRef.current = selected;

  // khởi tạo bản đồ
  useEffect(() => {
    if (!token || !boxRef.current) return;
    let cancelled = false;
    (async () => {
      const mapboxgl = (await import("mapbox-gl")).default;
      if (cancelled || !boxRef.current) return;
      mapboxgl.accessToken = token;
      const map = new mapboxgl.Map({
        container: boxRef.current,
        style: STYLES[styleKeyRef.current].url,
        center: [CAN_THO_MAP_CENTER.lng, CAN_THO_MAP_CENTER.lat],
        zoom: 9,
        attributionControl: false,
      });
      map.addControl(
        new mapboxgl.NavigationControl({ showCompass: false }),
        "top-right",
      );
      map.addControl(
        new mapboxgl.AttributionControl({ compact: true }),
        "bottom-left",
      );
      map.on("load", () => {
        map.resize();
        setReady(true);
      });
      // đổi nền → style mới mất hết nguồn / lớp: dựng lại khi style nạp xong
      map.on("style.load", () => {
        styleReadyRef.current = true;
        setStyleVersion((v) => v + 1);
      });
      map.on("click", (ev: MapLayerMouseEvent) => {
        if (!map.getLayer(FILL)) return;
        const f = map.queryRenderedFeatures(ev.point, { layers: [FILL] })[0];
        const p = f?.properties;
        if (!p) {
          clearRef.current();
          return;
        }
        pickRef.current({
          level: p.level ?? null,
          landCode: p.land_code ?? null,
          landName: p.land_name ?? null,
        });
      });
      map.on("mousemove", (ev: MapLayerMouseEvent) => {
        map.getCanvas().style.cursor =
          map.getLayer(FILL) &&
          map.queryRenderedFeatures(ev.point, { layers: [FILL] }).length
            ? "pointer"
            : "";
      });
      mapRef.current = map;
    })();
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      styleReadyRef.current = false;
      setReady(false);
    };
  }, [token]);

  // nguồn + lớp vùng (dựng lại khi đổi nền hoặc nạp lại tile)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !styleReadyRef.current) return;
    for (const l of [PICK, LINE, FILL]) if (map.getLayer(l)) map.removeLayer(l);
    if (map.getSource(SRC)) map.removeSource(SRC);
    map.addSource(SRC, {
      type: "vector",
      tiles: [
        `${window.location.origin}${planningFileViewUrl(fileId, "mvt/{z}/{x}/{y}")}?v=${version}`,
      ],
      minzoom: 0,
      maxzoom: 18,
    });
    const color = ["to-color", ["get", "color_hex"], FALLBACK];
    map.addLayer({
      id: FILL,
      type: "fill",
      source: SRC,
      "source-layer": "planning",
      filter: ["==", ["geometry-type"], "Polygon"],
      paint: {
        "fill-color": color,
        "fill-opacity": selectedRef.current ? 0.35 : 0.7,
      },
    } as unknown as mapboxgl.AnyLayer);
    map.addLayer({
      id: LINE,
      type: "line",
      source: SRC,
      "source-layer": "planning",
      paint: {
        "line-color": color,
        "line-opacity": 0.9,
        "line-width": ["interpolate", ["linear"], ["zoom"], 9, 0.2, 16, 1],
      },
    } as unknown as mapboxgl.AnyLayer);
    map.addLayer({
      id: PICK,
      type: "line",
      source: SRC,
      "source-layer": "planning",
      filter: selectedRef.current
        ? groupFilter(selectedRef.current)
        : ["==", ["get", "id"], -1],
      paint: { "line-color": "#0f172a", "line-width": 2.2 },
    } as unknown as mapboxgl.AnyLayer);
  }, [ready, styleVersion, version, fileId]);

  // nhóm đang chọn → viền nổi bật, vùng khác mờ đi
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !map.getLayer(PICK)) return;
    map.setFilter(
      PICK,
      (selected ? groupFilter(selected) : ["==", ["get", "id"], -1]) as never,
    );
    map.setPaintProperty(FILL, "fill-opacity", selected ? 0.35 : 0.7);
  }, [selected, ready, styleVersion, version]);

  // phóng tới khung bao của file (một lần)
  useEffect(() => {
    if (!ready || fitted) return;
    let alive = true;
    void getPlanningMapFileAction(fileId).then((res) => {
      if (!alive || !res.success) return;
      const map = mapRef.current;
      const b = res.data.bbox;
      if (map && b && b.length === 4) {
        map.fitBounds(
          [
            [b[0], b[1]],
            [b[2], b[3]],
          ],
          { padding: 24, maxZoom: 16, duration: 0 },
        );
      } else if (map && res.data.latlng) {
        map.jumpTo({
          center: [res.data.latlng.lng, res.data.latlng.lat],
          zoom: 12,
        });
      }
      setFitted(true);
    });
    return () => {
      alive = false;
    };
  }, [ready, fitted, fileId]);

  const changeStyle = (key: keyof typeof STYLES) => {
    setStyleKey(key);
    styleReadyRef.current = false;
    mapRef.current?.setStyle(STYLES[key].url);
  };

  if (!token)
    return (
      <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900">
        Thiếu <code className="font-semibold">NEXT_PUBLIC_MAPBOX_TOKEN</code> —
        không tải được bản đồ.
      </p>
    );

  return (
    <div className="relative h-full min-h-[380px] overflow-hidden rounded-xl border border-slate-200">
      <div ref={boxRef} className="h-full w-full" />
      <div className="absolute top-2 left-2 flex overflow-hidden rounded-lg bg-white/95 text-xs font-semibold shadow">
        {(Object.keys(STYLES) as Array<keyof typeof STYLES>).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => changeStyle(k)}
            aria-pressed={styleKey === k}
            className={`px-2.5 py-1.5 ${styleKey === k ? "bg-[#115E59] text-white" : "text-slate-700 hover:bg-slate-100"}`}
          >
            {STYLES[k].label}
          </button>
        ))}
      </div>
    </div>
  );
}
