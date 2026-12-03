'use client';

import { useEffect, useRef, useState } from 'react';
import type { GeoJSONSource, Map as MapboxMap, Marker } from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { CAN_THO_MAP_CENTER, CAN_THO_MAP_MAX_BOUNDS } from '@/lib/sample-room-listings';

type LngLat = { lat: number; lng: number };

const CIRCLE_SOURCE = 'alert-radius';

/** Đa giác xấp xỉ vòng tròn bán kính (km) quanh tâm — để vẽ phạm vi tìm. */
function circlePolygon(center: LngLat, radiusKm: number, steps = 64) {
  const coords: number[][] = [];
  const latR = radiusKm / 110.574;
  const lngR = radiusKm / (111.32 * Math.cos((center.lat * Math.PI) / 180));
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * 2 * Math.PI;
    coords.push([center.lng + lngR * Math.cos(t), center.lat + latR * Math.sin(t)]);
  }
  return {
    type: 'Feature' as const,
    properties: {},
    geometry: { type: 'Polygon' as const, coordinates: [coords] },
  };
}

/** Zoom vừa khít vòng bán kính. */
function zoomForRadius(km: number) {
  if (km <= 1) return 14;
  if (km <= 3) return 12.6;
  if (km <= 5) return 11.9;
  return 11.4;
}

/**
 * Bản đồ nhỏ chọn 1 điểm (Tìm trọ "Điểm + bán kính") cho trang không có bản đồ lớn:
 * chạm để ghim, kéo ghim để chỉnh, "Vị trí của tôi" dùng định vị trình duyệt; vẽ vòng bán kính.
 */
export function PointPickerMap({
  value,
  radiusKm,
  onChange,
  heightClass = 'h-48',
}: {
  value: LngLat | null;
  radiusKm: number;
  onChange: (pin: LngLat) => void;
  heightClass?: string;
}) {
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapboxMap | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const onChangeRef = useRef(onChange);
  const [ready, setReady] = useState(false);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  // Khởi tạo bản đồ 1 lần
  useEffect(() => {
    if (!token || !containerRef.current || mapRef.current) return;
    let cancelled = false;
    (async () => {
      const mapboxgl = (await import('mapbox-gl')).default;
      if (cancelled || !containerRef.current) return;
      mapboxgl.accessToken = token;
      const start = value ?? { lat: CAN_THO_MAP_CENTER.lat, lng: CAN_THO_MAP_CENTER.lng };
      const map = new mapboxgl.Map({
        container: containerRef.current,
        style: 'mapbox://styles/mapbox/streets-v12',
        center: [start.lng, start.lat],
        zoom: value ? zoomForRadius(radiusKm) : 11.5,
        maxBounds: CAN_THO_MAP_MAX_BOUNDS,
        attributionControl: false,
        cooperativeGestures: false,
      });
      map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'top-right');
      const marker = new mapboxgl.Marker({ color: '#0F766E', draggable: true });
      marker.on('dragend', () => {
        const p = marker.getLngLat();
        onChangeRef.current({ lat: p.lat, lng: p.lng });
      });
      markerRef.current = marker;
      map.on('click', (e) => onChangeRef.current({ lat: e.lngLat.lat, lng: e.lngLat.lng }));
      map.on('load', () => {
        map.addSource(CIRCLE_SOURCE, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        map.addLayer({
          id: `${CIRCLE_SOURCE}-fill`,
          type: 'fill',
          source: CIRCLE_SOURCE,
          paint: { 'fill-color': '#0F766E', 'fill-opacity': 0.12 },
        });
        map.addLayer({
          id: `${CIRCLE_SOURCE}-line`,
          type: 'line',
          source: CIRCLE_SOURCE,
          paint: { 'line-color': '#0F766E', 'line-width': 1.5, 'line-dasharray': [2, 1.5] },
        });
        if (!cancelled) setReady(true);
      });
      mapRef.current = map;
    })();
    return () => {
      cancelled = true;
      markerRef.current?.remove();
      mapRef.current?.remove();
      markerRef.current = null;
      mapRef.current = null;
    };
    // khởi tạo 1 lần; value / radius cập nhật ở effect dưới
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // Đồng bộ ghim + vòng bán kính
  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !marker || !ready) return;
    const source = map.getSource(CIRCLE_SOURCE) as GeoJSONSource | undefined;
    if (!value) {
      marker.remove();
      source?.setData({ type: 'FeatureCollection', features: [] });
      return;
    }
    marker.setLngLat([value.lng, value.lat]).addTo(map);
    source?.setData({ type: 'FeatureCollection', features: [circlePolygon(value, radiusKm)] });
  }, [value, radiusKm, ready]);

  // Đổi bán kính → zoom vừa vòng tròn
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !value) return;
    map.easeTo({ center: [value.lng, value.lat], zoom: zoomForRadius(radiusKm), duration: 500 });
    // chỉ khi đổi bán kính
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [radiusKm, ready]);

  const locate = () => {
    if (!navigator.geolocation) {
      setGeoError('Trình duyệt không hỗ trợ định vị.');
      return;
    }
    setLocating(true);
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const [[w, s], [e, n]] = CAN_THO_MAP_MAX_BOUNDS;
        const { latitude: lat, longitude: lng } = pos.coords;
        if (lng < w || lng > e || lat < s || lat > n) {
          setGeoError('Vị trí của bạn nằm ngoài TP Cần Thơ — hãy chạm chọn trên bản đồ.');
          return;
        }
        onChangeRef.current({ lat, lng });
        mapRef.current?.easeTo({ center: [lng, lat], zoom: zoomForRadius(radiusKm), duration: 600 });
      },
      () => {
        setLocating(false);
        setGeoError('Không lấy được vị trí (chưa cho phép định vị?).');
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  };

  if (!token) {
    return <p className="rounded-lg bg-amber-50 px-2.5 py-2 text-[12px] text-amber-800">Thiếu cấu hình bản đồ (Mapbox token).</p>;
  }

  return (
    <div className="space-y-1.5">
      <div className={`relative overflow-hidden rounded-lg border border-slate-200 ${heightClass}`}>
        <div ref={containerRef} className="absolute inset-0" />
        {!ready ? (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-100 text-[12px] text-slate-500">
            Đang tải bản đồ…
          </div>
        ) : null}
        <button
          type="button"
          onClick={locate}
          disabled={locating}
          className="absolute bottom-2 left-2 z-10 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11.5px] font-semibold text-slate-700 shadow ring-1 ring-slate-200 hover:bg-slate-50 disabled:opacity-60"
        >
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <circle cx="12" cy="12" r="3.5" />
            <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" strokeLinecap="round" />
          </svg>
          {locating ? 'Đang định vị…' : 'Vị trí của tôi'}
        </button>
      </div>
      <p className="text-[11px] text-slate-500">
        {value
          ? `Đã ghim: ${value.lat.toFixed(5)}, ${value.lng.toFixed(5)} — chạm nơi khác hoặc kéo ghim để đổi`
          : 'Chạm lên bản đồ để chọn điểm tìm trọ'}
      </p>
      {geoError ? <p className="text-[11px] text-rose-600">{geoError}</p> : null}
    </div>
  );
}
