'use client';

import { SOS_GROUPS, type PublicSupportContact, type SupportContactType } from '@/lib/support-contacts';
import { booleanPointInPolygon, point as turfPoint } from '@turf/turf';
import type { MultiPolygon, Polygon } from 'geojson';
import type { Map as MapboxMap, Marker, Popup } from 'mapbox-gl';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  type MarkerTheme,
  applyEmergencyMarkerScale,
  createEmergencyMarkerElement,
  distanceKm,
  emergencyPopupContent,
  hasCoords,
  setEmergencyMarkerActive,
  type LocatedContact,
  type Point,
} from './emergency-markers';

export type EmergencyMapData = {
  /** all: bản đồ dịch vụ công (mọi loại) · emergency: chế độ khẩn cấp (chỉ Công an + Cứu hộ) */
  variant?: 'all' | 'emergency';
  contacts: PublicSupportContact[];
  types: SupportContactType[];
  /** Lọc sẵn từ URL (?loai=cong_an,cuu_ho) */
  initialTypeCodes?: string[];
  /** ?vitri=1 (mở từ bảng SOS): tự định vị người dùng và zoom tới khi bản đồ sẵn sàng */
  autoLocate?: boolean;
};

export type EmergencyRow = { c: LocatedContact; dist: number | null };

/** Kết quả "Gần tôi" theo nhóm SOS (Công an / Cứu hộ) */
export type NearestGroup = {
  group: (typeof SOS_GROUPS)[number];
  /** Đơn vị có toạ độ, gần nhất trước (tối đa 3) */
  nearest: Array<{ c: LocatedContact; dist: number }>;
  /** Đơn vị cùng nhóm chưa có toạ độ (phụ trách toàn thành phố / nhiều phường) */
  others: PublicSupportContact[];
};

/** Số đơn vị gần nhất hiện cho mỗi nhóm trong modal */
const NEAREST_PER_GROUP = 3;

function fold(s: string) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase();
}

/** Ranh xã/phường (GeoJSON đã nạp sẵn trên bản đồ tin đăng) */
export type WardGeoFeature = {
  properties?: {
    ma_xa?: string;
    ten_xa?: string;
    loai?: string | null;
    sap_nhap?: string | null;
    tru_so?: string | null;
    dtich_km2?: number | null;
    dan_so?: number | null;
    matdo_km2?: number | null;
  };
  geometry?: { type?: string; coordinates?: unknown };
};
export type WardsSource = { sourceId: string; features: WardGeoFeature[] };

/** Xã/phường chứa vị trí người dùng */
export type MyWard = { code: string; name: string; geometry: Polygon | MultiPolygon };

/** Lớp nền vàng xã/phường của người dùng — chỉ hiện khi modal "Gần tôi" mở */
const MY_WARD_FILL_ID = 'emergency-my-ward-fill';
const MY_WARD_LINE_ID = 'emergency-my-ward-line';

/** Tương tác nền: rê chuột tô vùng, bấm chọn → viền nổi bật + thẻ thông tin xã/phường */
const WARD_HIT_ID = 'svc-ward-hit';
const WARD_HOVER_ID = 'svc-ward-hover';
const WARD_SEL_FILL_ID = 'svc-ward-selected-fill';
const WARD_SEL_CASING_ID = 'svc-ward-selected-casing';
const WARD_SEL_LINE_ID = 'svc-ward-selected-line';
const WARD_THEME = {
  service: { hover: '#FDE047', selFill: '#FACC15', line: '#CA8A04' },
  emergency: { hover: '#FDA4AF', selFill: '#FB7185', line: '#E11D48' },
} as const;

/** Thông tin xã/phường đang chọn + điểm hỗ trợ trong đó */
export type WardInfo = {
  code: string;
  name: string;
  /** Phường / Xã */
  kind: string | null;
  population: number | null;
  areaKm2: number | null;
  density: number | null;
  mergedFrom: string | null;
  office: string | null;
  points: Array<{ c: PublicSupportContact; dist: number | null }>;
};

const numOrNull = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const textOrNull = (v: unknown) => {
  const t = String(v ?? '').trim();
  return t && !/^đang cập nhật$/i.test(t) ? t : null;
};

function bboxOf(geometry: Polygon | MultiPolygon): [[number, number], [number, number]] | null {
  let minLng = Infinity;
  let minLat = Infinity;
  let maxLng = -Infinity;
  let maxLat = -Infinity;
  const polys = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  for (const poly of polys) {
    for (const ring of poly) {
      for (const [lng, lat] of ring) {
        minLng = Math.min(minLng, lng);
        maxLng = Math.max(maxLng, lng);
        minLat = Math.min(minLat, lat);
        maxLat = Math.max(maxLat, lat);
      }
    }
  }
  return Number.isFinite(minLng)
    ? [
        [minLng, minLat],
        [maxLng, maxLat],
      ]
    : null;
}

const NO_CONTACTS: PublicSupportContact[] = [];
const NO_TYPES: SupportContactType[] = [];

/**
 * Lớp điểm khẩn cấp (Công an, cứu hộ…) vẽ lên bản đồ tin đăng có sẵn.
 * Gọi ở component bản đồ (luôn mount) — panel danh sách có thể bị gỡ khi thu gọn.
 * `data = null` → không làm gì (bản đồ tin đăng thường).
 */
export function useEmergencyLayer({
  data,
  map,
  mapReady,
  isMobile,
  wards = null,
  isMapToolActive,
  onSelect,
}: {
  data: EmergencyMapData | null;
  map: MapboxMap | null;
  mapReady: boolean;
  isMobile: boolean;
  /** Ranh xã/phường — null khi chưa nạp xong */
  wards?: WardsSource | null;
  /** Đang dùng công cụ ghim / vẽ / đo → bấm nền không chọn xã/phường */
  isMapToolActive?: () => boolean;
  /** Gọi khi người dùng chọn 1 đơn vị (bấm marker / danh sách) — vd. mở lại panel */
  onSelect?: (id: number) => void;
}) {
  const enabled = data !== null;
  const contacts = data?.contacts ?? NO_CONTACTS;
  const types = data?.types ?? NO_TYPES;

  const typeById = useMemo(() => new Map(types.map((t) => [t.id, t])), [types]);
  /** Số đơn vị theo loại — mọi loại đang bật đều hiện trên thanh lọc, kể cả loại chưa có đơn vị (0) */
  const typeCounts = useMemo(() => {
    const counts = new Map<number, number>();
    for (const c of contacts) counts.set(c.typeId, (counts.get(c.typeId) ?? 0) + 1);
    return counts;
  }, [contacts]);

  const variant = data?.variant ?? 'emergency';
  const theme: MarkerTheme = variant === 'all' ? 'service' : 'emergency';
  const codes = data?.initialTypeCodes ?? [];
  // emergency: chip lọc (rỗng = tất cả) · all: công tắc bật/tắt từng loại (mặc định bật hết)
  const [activeTypes, setActiveTypes] = useState<Set<number>>(() =>
    variant === 'all' ? new Set() : new Set(types.filter((t) => codes.includes(t.code)).map((t) => t.id)),
  );
  /** Loại đang tắt (bản đồ dịch vụ công). ?loai= → chỉ bật các loại đó */
  const [hiddenTypes, setHiddenTypes] = useState<Set<number>>(() =>
    variant === 'all' && codes.length
      ? new Set(types.filter((t) => !codes.includes(t.code)).map((t) => t.id))
      : new Set(),
  );
  const [q, setQ] = useState('');
  const [me, setMe] = useState<Point | null>(null);
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  /** Modal "Gần tôi" — mở sau mỗi lần định vị thành công */
  const [nearestOpen, setNearestOpen] = useState(false);

  const markersRef = useRef<Map<number, Marker>>(new Map());
  const popupRef = useRef<Popup | null>(null);
  const meMarkerRef = useRef<Marker | null>(null);
  const mapboxRef = useRef<typeof import('mapbox-gl').default | null>(null);
  /** Gỡ popup bằng code (đổi lựa chọn) → không coi là người dùng đóng */
  const silentCloseRef = useRef(false);
  const fittedRef = useRef(false);
  const meRef = useRef<Point | null>(null);
  meRef.current = me;
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const isMobileRef = useRef(isMobile);
  isMobileRef.current = isMobile;
  const variantRef = useRef(variant);
  variantRef.current = variant;
  const mapRef = useRef(map);
  mapRef.current = map;
  const [markersReady, setMarkersReady] = useState(false);

  const located = useMemo(() => contacts.filter(hasCoords), [contacts]);
  const cityWide = useMemo(() => contacts.filter((c) => !hasCoords(c)), [contacts]);

  const visible = useMemo<EmergencyRow[]>(() => {
    const term = fold(q.trim());
    const rows = located
      .filter((c) => !hiddenTypes.has(c.typeId))
      .filter((c) => !activeTypes.size || activeTypes.has(c.typeId))
      .filter(
        (c) =>
          !term || fold(`${c.name} ${c.address ?? ''} ${typeById.get(c.typeId)?.name ?? ''} ${c.phone}`).includes(term),
      )
      .map((c) => ({ c, dist: me ? distanceKm(me, c) : null }));
    if (me) rows.sort((a, b) => (a.dist ?? 0) - (b.dist ?? 0));
    return rows;
  }, [located, activeTypes, hiddenTypes, q, me, typeById]);

  // Đơn vị gần nhất theo nhóm SOS — xét mọi đơn vị (không theo bộ lọc / ô tìm đang dùng)
  const nearestGroups = useMemo<NearestGroup[]>(() => {
    if (!me) return [];
    const codeOf = (c: PublicSupportContact) => typeById.get(c.typeId)?.code ?? '';
    return SOS_GROUPS.map((group) => {
      const inGroup = (c: PublicSupportContact) => group.codes.includes(codeOf(c));
      const nearest = located
        .filter(inGroup)
        .map((c) => ({ c, dist: distanceKm(me, c) }))
        .sort((a, b) => a.dist - b.dist)
        .slice(0, NEAREST_PER_GROUP);
      return { group, nearest, others: cityWide.filter(inGroup) };
    });
  }, [me, located, cityWide, typeById]);

  const visibleCityWide = useMemo(
    () => cityWide.filter((c) => !hiddenTypes.has(c.typeId) && (!activeTypes.size || activeTypes.has(c.typeId))),
    [cityWide, activeTypes, hiddenTypes],
  );

  const select = useCallback((id: number | null) => {
    setSelectedId(id);
    if (id !== null) onSelectRef.current?.(id);
  }, []);

  // Tạo marker khi bản đồ sẵn sàng
  useEffect(() => {
    if (!enabled || !map || !mapReady) return;
    let cancelled = false;
    const markers = markersRef.current;
    const container = map.getContainer();
    const onZoom = () => applyEmergencyMarkerScale(container, map.getZoom());
    void (async () => {
      const mapboxgl = (await import('mapbox-gl')).default;
      if (cancelled) return;
      mapboxRef.current = mapboxgl;
      for (const c of located) {
        const el = createEmergencyMarkerElement(typeById.get(c.typeId), c.name, theme);
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          select(c.id);
        });
        markers.set(c.id, new mapboxgl.Marker({ element: el, anchor: 'center' }).setLngLat([c.lng, c.lat]).addTo(map));
      }
      onZoom();
      map.on('zoom', onZoom);

      // Lần đầu: khung nhìn ôm các điểm, chừa chỗ cho panel danh sách
      if (!fittedRef.current && located.length) {
        fittedRef.current = true;
        const b = new mapboxgl.LngLatBounds();
        for (const c of located) b.extend([c.lng, c.lat]);
        // Điện thoại: sheet mặc định thu về thanh đáy → chỉ chừa nút menu (trên) + thanh kéo (dưới)
        const padding = isMobileRef.current
          ? { top: 72, left: 24, right: 24, bottom: 72 }
          : { top: 48, bottom: 48, left: 430, right: 48 };
        try {
          map.fitBounds(b, { padding, maxZoom: 13, duration: 0 });
        } catch {
          // padding lớn hơn khung (màn hình rất nhỏ) — bỏ qua
        }
      }
      setMarkersReady(true);
    })();
    return () => {
      cancelled = true;
      map.off('zoom', onZoom);
      for (const m of markers.values()) m.remove();
      markers.clear();
      silentCloseRef.current = true;
      popupRef.current?.remove();
      popupRef.current = null;
      silentCloseRef.current = false;
      setMarkersReady(false);
    };
  }, [enabled, map, mapReady, located, typeById, select, theme]);

  // Ẩn / hiện marker theo bộ lọc
  useEffect(() => {
    const shown = new Set(visible.map((v) => v.c.id));
    for (const [id, m] of markersRef.current) {
      m.getElement().style.display = shown.has(id) ? 'flex' : 'none';
    }
  }, [visible, markersReady]);

  // Chọn đơn vị: phóng tới, mở popup, làm nổi marker
  useEffect(() => {
    for (const [id, m] of markersRef.current) setEmergencyMarkerActive(m.getElement(), id === selectedId);
    silentCloseRef.current = true;
    popupRef.current?.remove();
    popupRef.current = null;
    silentCloseRef.current = false;
    const mapboxgl = mapboxRef.current;
    const c = selectedId ? located.find((x) => x.id === selectedId) : null;
    if (!map || !mapboxgl || !c || !markersReady) return;
    map.flyTo({ center: [c.lng, c.lat], zoom: Math.max(map.getZoom(), 15), essential: true, duration: 700 });
    const popup = new mapboxgl.Popup({ offset: 20, closeButton: true, maxWidth: '280px', className: 'svc-popup' })
      .setLngLat([c.lng, c.lat])
      .setDOMContent(
        emergencyPopupContent(c, typeById.get(c.typeId), meRef.current ? distanceKm(meRef.current, c) : null, theme),
      )
      .addTo(map);
    popup.on('close', () => {
      if (!silentCloseRef.current) setSelectedId((cur) => (cur === c.id ? null : cur));
    });
    popupRef.current = popup;
  }, [selectedId, located, typeById, map, markersReady, theme]);

  // Vị trí người dùng: chấm xanh
  useEffect(() => {
    const mapboxgl = mapboxRef.current;
    if (!map || !mapboxgl || !me || !markersReady) return;
    if (!meMarkerRef.current) {
      const dot = document.createElement('div');
      dot.setAttribute('aria-label', 'Vị trí của bạn');
      dot.style.cssText =
        'width:16px;height:16px;border-radius:9999px;background:#2563eb;border:3px solid #fff;box-shadow:0 0 0 6px rgba(37,99,235,0.25)';
      meMarkerRef.current = new mapboxgl.Marker({ element: dot }).setLngLat([me.lng, me.lat]).addTo(map);
    } else {
      meMarkerRef.current.setLngLat([me.lng, me.lat]);
    }
  }, [me, map, markersReady]);

  useEffect(
    () => () => {
      meMarkerRef.current?.remove();
      meMarkerRef.current = null;
    },
    [map],
  );

  /** zoomToMe: chỉ ghi nhận vị trí + bay tới (không mở modal "gần nhất") — dùng khi tự định vị lúc mở trang */
  const locate = useCallback((opts?: { zoomToMe?: boolean }) => {
    if (!navigator.geolocation) {
      setLocError('Trình duyệt không hỗ trợ định vị.');
      return;
    }
    setLocating(true);
    setLocError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setMe(p);
        setLocating(false);
        // Khẩn cấp: mở modal Công an / Cứu hộ gần nhất (khung nhìn: hiệu ứng "nền vàng xã/phường" bên dưới)
        // Dịch vụ công: chỉ sắp danh sách theo khoảng cách + bay tới vị trí
        if (opts?.zoomToMe) {
          // Khung bản đồ đã nằm cạnh panel danh sách → căn giữa thẳng vào vị trí
          mapRef.current?.flyTo({ center: [p.lng, p.lat], zoom: 15, essential: true, duration: 900 });
        } else if (variantRef.current === 'all') {
          mapRef.current?.flyTo({ center: [p.lng, p.lat], zoom: 14, essential: true, duration: 700 });
        } else {
          setNearestOpen(true);
        }
      },
      (err) => {
        setLocating(false);
        setLocError(
          err.code === err.PERMISSION_DENIED
            ? 'Bạn chưa cho phép truy cập vị trí.'
            : 'Không lấy được vị trí, vui lòng thử lại.',
        );
      },
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 60_000 },
    );
  }, []);

  // ?vitri=1: tự định vị 1 lần, sau khi khung nhìn ban đầu (ôm các điểm) đã đặt xong
  const autoLocate = Boolean(enabled && data?.autoLocate);
  const autoLocatedRef = useRef(false);
  useEffect(() => {
    if (!autoLocate || !markersReady || autoLocatedRef.current) return;
    autoLocatedRef.current = true;
    locate({ zoomToMe: true });
  }, [autoLocate, markersReady, locate]);

  const toggleType = useCallback(
    (id: number) =>
      setActiveTypes((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      }),
    [],
  );
  const clearTypes = useCallback(() => setActiveTypes(new Set()), []);
  /** Công tắc bật/tắt 1 loại (bản đồ dịch vụ công) */
  const toggleTypeVisible = useCallback(
    (id: number) =>
      setHiddenTypes((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      }),
    [],
  );
  const setAllTypesVisible = useCallback(
    (on: boolean) => setHiddenTypes(on ? new Set() : new Set(types.map((t) => t.id))),
    [types],
  );

  const closeNearest = useCallback(() => setNearestOpen(false), []);

  // Xã/phường chứa vị trí người dùng
  const myWard = useMemo<MyWard | null>(() => {
    if (!enabled || !me || !wards?.features.length) return null;
    const pt = turfPoint([me.lng, me.lat]);
    for (const f of wards.features) {
      const g = f.geometry;
      if (!g || (g.type !== 'Polygon' && g.type !== 'MultiPolygon')) continue;
      try {
        if (booleanPointInPolygon(pt, g as Polygon | MultiPolygon)) {
          return {
            code: String(f.properties?.ma_xa ?? '').trim(),
            name: String(f.properties?.ten_xa ?? '').trim(),
            geometry: g as Polygon | MultiPolygon,
          };
        }
      } catch {
        // hình học lỗi — bỏ qua
      }
    }
    return null;
  }, [enabled, me, wards]);

  // Nền vàng + viền xã/phường của người dùng — chỉ khi modal "Gần tôi" mở
  useEffect(() => {
    if (!enabled || !map || !mapReady || !wards || !map.getSource(wards.sourceId)) return;
    if (!map.getLayer(MY_WARD_FILL_ID)) {
      map.addLayer({
        id: MY_WARD_FILL_ID,
        type: 'fill',
        source: wards.sourceId,
        filter: ['==', ['get', 'ma_xa'], ''],
        paint: { 'fill-color': '#FACC15', 'fill-opacity': 0.42 },
      });
    }
    if (!map.getLayer(MY_WARD_LINE_ID)) {
      map.addLayer({
        id: MY_WARD_LINE_ID,
        type: 'line',
        source: wards.sourceId,
        filter: ['==', ['get', 'ma_xa'], ''],
        paint: { 'line-color': '#CA8A04', 'line-width': 3 },
      });
    }
    const code = nearestOpen && myWard?.code ? myWard.code : '';
    const filter = ['==', ['get', 'ma_xa'], code] as ['==', ['get', string], string];
    map.setFilter(MY_WARD_FILL_ID, filter);
    map.setFilter(MY_WARD_LINE_ID, filter);
  }, [enabled, map, mapReady, wards, nearestOpen, myWard]);

  // Mở modal → khung nhìn ôm xã/phường (chừa chỗ cho modal); chưa xác định được xã → bay tới vị trí
  const fittedForRef = useRef<Point | null>(null);
  useEffect(() => {
    if (!nearestOpen || !map || !me || fittedForRef.current === me) return;
    fittedForRef.current = me;
    const box = myWard ? bboxOf(myWard.geometry) : null;
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (box) {
      // Điện thoại: modal trượt từ đáy · máy tính: panel trái + modal bên phải
      const padding = isMobileRef.current
        ? { top: 64, left: 24, right: 24, bottom: Math.round(h * 0.62) }
        : w >= 1180
          ? { top: 64, bottom: 64, left: 456, right: 560 }
          : { top: 64, bottom: 64, left: 40, right: 40 };
      try {
        map.fitBounds(box, { padding, maxZoom: 15.5, duration: 800 });
        return;
      } catch {
        // khung quá nhỏ cho padding — bay tới vị trí
      }
    }
    map.flyTo({ center: [me.lng, me.lat], zoom: 14, essential: true, duration: 700 });
  }, [nearestOpen, map, me, myWard]);

  // ---------- Tương tác nền: xã/phường ----------
  const [selectedWardCode, setSelectedWardCode] = useState<string | null>(null);
  const toolActiveRef = useRef(isMapToolActive);
  toolActiveRef.current = isMapToolActive;

  const wardFeatureByCode = useMemo(() => {
    const m = new Map<string, WardGeoFeature>();
    for (const f of wards?.features ?? []) {
      const code = String(f.properties?.ma_xa ?? '').trim();
      if (code) m.set(code, f);
    }
    return m;
  }, [wards]);

  const wardInfo = useMemo<WardInfo | null>(() => {
    if (!selectedWardCode) return null;
    const f = wardFeatureByCode.get(selectedWardCode);
    const g = f?.geometry;
    if (!f || !g || (g.type !== 'Polygon' && g.type !== 'MultiPolygon')) return null;
    const p = f.properties ?? {};
    const shown = (c: PublicSupportContact) =>
      !hiddenTypes.has(c.typeId) && (!activeTypes.size || activeTypes.has(c.typeId));
    const codeNum = Number(selectedWardCode);
    const seen = new Set<number>();
    const points: WardInfo['points'] = [];
    // Điểm nằm trong ranh xã/phường
    for (const c of located) {
      if (!shown(c)) continue;
      try {
        if (booleanPointInPolygon(turfPoint([c.lng, c.lat]), g as Polygon | MultiPolygon)) {
          seen.add(c.id);
          points.push({ c, dist: me ? distanceKm(me, c) : null });
        }
      } catch {
        // bỏ qua
      }
    }
    // Đơn vị khai báo phụ trách xã/phường này (kể cả chưa có toạ độ / trụ sở ở nơi khác)
    for (const c of contacts) {
      if (seen.has(c.id) || !shown(c) || c.cityWide || !c.wardIds.includes(codeNum)) continue;
      points.push({ c, dist: me && hasCoords(c) ? distanceKm(me, c) : null });
    }
    points.sort((a, b) =>
      a.dist !== null && b.dist !== null ? a.dist - b.dist : a.c.name.localeCompare(b.c.name, 'vi'),
    );
    return {
      code: selectedWardCode,
      name: String(p.ten_xa ?? '').trim(),
      kind: textOrNull(p.loai),
      population: numOrNull(p.dan_so),
      areaKm2: numOrNull(p.dtich_km2),
      density: numOrNull(p.matdo_km2),
      mergedFrom: textOrNull(p.sap_nhap),
      office: textOrNull(p.tru_so),
      points,
    };
  }, [selectedWardCode, wardFeatureByCode, located, contacts, hiddenTypes, activeTypes, me]);

  // Lớp tương tác + sự kiện rê / bấm
  useEffect(() => {
    if (!enabled || !map || !mapReady || !wards || !map.getSource(wards.sourceId)) return;
    const src = wards.sourceId;
    const c = WARD_THEME[theme];
    const none = ['==', ['get', 'ma_xa'], ''] as ['==', ['get', string], string];
    const add = (spec: Parameters<MapboxMap['addLayer']>[0]) => {
      if (!map.getLayer(spec.id)) map.addLayer(spec);
    };
    // Lớp "bắt chuột" phủ mọi xã/phường (gần như trong suốt) — độc lập với nút bật/tắt lớp ranh xã
    add({ id: WARD_HIT_ID, type: 'fill', source: src, paint: { 'fill-color': '#000', 'fill-opacity': 0.001 } });
    add({
      id: WARD_HOVER_ID,
      type: 'fill',
      source: src,
      filter: none,
      paint: { 'fill-color': c.hover, 'fill-opacity': 0.38 },
    });
    add({
      id: WARD_SEL_FILL_ID,
      type: 'fill',
      source: src,
      filter: none,
      paint: { 'fill-color': c.selFill, 'fill-opacity': 0.18 },
    });
    add({
      id: WARD_SEL_CASING_ID,
      type: 'line',
      source: src,
      filter: none,
      paint: { 'line-color': '#ffffff', 'line-width': 6.5, 'line-opacity': 0.85 },
    });
    add({
      id: WARD_SEL_LINE_ID,
      type: 'line',
      source: src,
      filter: none,
      paint: { 'line-color': c.line, 'line-width': 3.5 },
    });

    let hoverCode = '';
    const canvas = map.getCanvas();
    const setHover = (code: string) => {
      if (code === hoverCode) return;
      hoverCode = code;
      map.setFilter(WARD_HOVER_ID, ['==', ['get', 'ma_xa'], code]);
    };
    type WardEvt = { features?: Array<{ properties?: Record<string, unknown> | null }>; originalEvent: Event };
    const codeOf = (e: WardEvt) => String(e.features?.[0]?.properties?.ma_xa ?? '');
    const onMove = (e: WardEvt) => {
      if (toolActiveRef.current?.()) return setHover('');
      setHover(codeOf(e));
      canvas.style.cursor = 'pointer';
    };
    const onLeave = () => {
      setHover('');
      if (!toolActiveRef.current?.()) canvas.style.cursor = '';
    };
    const onClick = (e: WardEvt) => {
      // Bấm marker HTML / popup → không chọn nền; đang dùng công cụ bản đồ → bỏ qua
      if (!(e.originalEvent.target instanceof HTMLCanvasElement) || toolActiveRef.current?.()) return;
      const code = codeOf(e);
      if (code) setSelectedWardCode(code);
    };
    // Cảm ứng: chạm nhanh (không kéo / không chụm 2 ngón) → chọn xã/phường
    let touchStart: { x: number; y: number; t: number } | null = null;
    type TouchEvt = WardEvt & { point: { x: number; y: number }; points?: unknown[] };
    const onTouchStart = (e: TouchEvt) => {
      touchStart = (e.points?.length ?? 1) === 1 ? { x: e.point.x, y: e.point.y, t: Date.now() } : null;
    };
    const onTouchEnd = (e: TouchEvt) => {
      const st = touchStart;
      touchStart = null;
      if (!st || Date.now() - st.t > 400 || Math.hypot(e.point.x - st.x, e.point.y - st.y) > 10) return;
      onClick(e);
    };
    map.on('mousemove', WARD_HIT_ID, onMove);
    map.on('mouseleave', WARD_HIT_ID, onLeave);
    map.on('click', WARD_HIT_ID, onClick);
    map.on('touchstart', WARD_HIT_ID, onTouchStart);
    map.on('touchend', WARD_HIT_ID, onTouchEnd);
    return () => {
      map.off('mousemove', WARD_HIT_ID, onMove);
      map.off('mouseleave', WARD_HIT_ID, onLeave);
      map.off('click', WARD_HIT_ID, onClick);
      map.off('touchstart', WARD_HIT_ID, onTouchStart);
      map.off('touchend', WARD_HIT_ID, onTouchEnd);
    };
  }, [enabled, map, mapReady, wards, theme]);

  // Viền nổi bật xã/phường đang chọn + khung nhìn ôm vùng (chừa chỗ panel + thẻ thông tin)
  useEffect(() => {
    if (!enabled || !map || !mapReady || !map.getLayer(WARD_SEL_LINE_ID)) return;
    const filter = ['==', ['get', 'ma_xa'], selectedWardCode ?? ''] as ['==', ['get', string], string];
    for (const id of [WARD_SEL_FILL_ID, WARD_SEL_CASING_ID, WARD_SEL_LINE_ID]) map.setFilter(id, filter);
    const g = selectedWardCode ? wardFeatureByCode.get(selectedWardCode)?.geometry : null;
    if (!g || (g.type !== 'Polygon' && g.type !== 'MultiPolygon')) return;
    const box = bboxOf(g as Polygon | MultiPolygon);
    if (!box) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const padding = isMobileRef.current
      ? { top: Math.round(h * 0.5) + 16, left: 24, right: 24, bottom: 90 }
      : w >= 1180
        ? { top: 60, bottom: 60, left: 440, right: 420 }
        : { top: 60, bottom: 60, left: 40, right: 40 };
    try {
      map.fitBounds(box, { padding, maxZoom: 15, duration: 700 });
    } catch {
      // khung quá nhỏ cho padding
    }
  }, [enabled, map, mapReady, selectedWardCode, wardFeatureByCode]);

  const selectWard = useCallback((code: string | null) => setSelectedWardCode(code), []);

  return {
    enabled,
    theme,
    wardInfo,
    selectWard,
    variant,
    hiddenTypes,
    toggleTypeVisible,
    setAllTypesVisible,
    nearestOpen,
    closeNearest,
    myWard,
    nearestGroups,
    typeById,
    types,
    typeCounts,
    activeTypes,
    toggleType,
    clearTypes,
    q,
    setQ,
    me,
    locate,
    locating,
    locError,
    visible,
    visibleCityWide,
    selectedId,
    select,
  };
}

export type EmergencyLayer = ReturnType<typeof useEmergencyLayer>;
