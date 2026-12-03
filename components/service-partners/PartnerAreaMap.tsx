'use client';

import type { ExpressionSpecification, LngLatBoundsLike, Map as MapboxMap, Popup } from 'mapbox-gl';
import { useEffect, useMemo, useRef, useState } from 'react';
import 'mapbox-gl/dist/mapbox-gl.css';
import type { CanThoWardsFeatureCollection } from '@/lib/cantho-wards-geo-shared';
import { CAN_THO_MAP_MAX_BOUNDS, CAN_THO_MAP_MIN_ZOOM } from '@/lib/sample-room-listings';

/** Ranh xã/phường dùng chung cho mọi lần mở modal (348KB, chỉ tải 1 lần) */
let wardsPromise: Promise<CanThoWardsFeatureCollection> | null = null;
function loadWards() {
  wardsPromise ??= fetch('/api/geo/wards')
    .then((r) => (r.ok ? (r.json() as Promise<CanThoWardsFeatureCollection>) : Promise.reject(new Error(String(r.status)))))
    .catch((e: unknown) => {
      wardsPromise = null; // cho phép thử lại lần sau
      throw e;
    });
  return wardsPromise;
}

type BBox = [number, number, number, number];

function extendBBox(box: BBox, coords: unknown): void {
  if (!Array.isArray(coords) || coords.length === 0) return;
  if (typeof coords[0] === 'number' && typeof coords[1] === 'number') {
    box[0] = Math.min(box[0], coords[0]);
    box[1] = Math.min(box[1], coords[1]);
    box[2] = Math.max(box[2], coords[0]);
    box[3] = Math.max(box[3], coords[1]);
    return;
  }
  for (const c of coords) extendBBox(box, c);
}

function bboxOf(fc: CanThoWardsFeatureCollection, codes: Set<string> | null): LngLatBoundsLike | null {
  const box: BBox = [Infinity, Infinity, -Infinity, -Infinity];
  for (const f of fc.features) {
    if (codes && !codes.has(String(f.properties?.ma_xa ?? ''))) continue;
    extendBBox(box, f.geometry?.coordinates);
  }
  return Number.isFinite(box[0]) ? [[box[0], box[1]], [box[2], box[3]]] : null;
}

const ACTIVE_FILL = '#FACC15'; // vàng — xã/phường đối tác hoạt động
const ACTIVE_LINE = '#D97706';

/**
 * Bản đồ khu vực hoạt động của đối tác: xã/phường đối tác phục vụ tô nền vàng,
 * các xã/phường còn lại chỉ có đường ranh mờ. `focusWardId` → zoom tới 1 xã/phường.
 */
export function PartnerAreaMap({
  wardIds,
  focusWardId,
  className,
}: {
  wardIds: number[];
  focusWardId?: number | null;
  className?: string;
}) {
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapboxMap | null>(null);
  const fcRef = useRef<CanThoWardsFeatureCollection | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const codesKey = useMemo(() => [...new Set(wardIds.map(String))].sort().join(','), [wardIds]);

  useEffect(() => {
    if (!token || !containerRef.current) return;
    let cancelled = false;
    let popup: Popup | null = null;
    const codes = codesKey ? codesKey.split(',') : [];
    const codeSet = new Set(codes);

    (async () => {
      try {
        const [mapboxgl, fc] = await Promise.all([import('mapbox-gl').then((m) => m.default), loadWards()]);
        if (cancelled || !containerRef.current) return;
        fcRef.current = fc;
        mapboxgl.accessToken = token;
        const bounds = bboxOf(fc, codeSet.size ? codeSet : null) ?? CAN_THO_MAP_MAX_BOUNDS;
        const map = new mapboxgl.Map({
          container: containerRef.current,
          style: 'mapbox://styles/mapbox/light-v11',
          bounds,
          fitBoundsOptions: { padding: 28, maxZoom: 13 },
          maxBounds: CAN_THO_MAP_MAX_BOUNDS,
          minZoom: CAN_THO_MAP_MIN_ZOOM,
          attributionControl: false,
          cooperativeGestures: false,
        });
        mapRef.current = map;
        map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'top-right');
        map.addControl(new mapboxgl.AttributionControl({ compact: true }), 'bottom-left');

        map.on('load', () => {
          if (cancelled) return;
          map.addSource('wards', { type: 'geojson', data: fc as unknown as GeoJSON.FeatureCollection });
          const isActive: ExpressionSpecification = ['in', ['get', 'ma_xa'], ['literal', codes]];
          map.addLayer({
            id: 'wards-line',
            type: 'line',
            source: 'wards',
            paint: { 'line-color': '#94a3b8', 'line-width': 0.6, 'line-opacity': 0.7 },
          });
          map.addLayer({
            id: 'active-fill',
            type: 'fill',
            source: 'wards',
            filter: isActive,
            paint: { 'fill-color': ACTIVE_FILL, 'fill-opacity': 0.45 },
          });
          map.addLayer({
            id: 'active-line',
            type: 'line',
            source: 'wards',
            filter: isActive,
            paint: { 'line-color': ACTIVE_LINE, 'line-width': 1.6 },
          });
          map.addLayer({
            id: 'active-label',
            type: 'symbol',
            source: 'wards',
            filter: isActive,
            layout: {
              'text-field': ['get', 'ten_xa'],
              'text-size': 11,
              'text-font': ['DIN Pro Medium', 'Arial Unicode MS Regular'],
              'text-max-width': 8,
            },
            paint: { 'text-color': '#78350f', 'text-halo-color': '#ffffff', 'text-halo-width': 1.4 },
          });

          popup = new mapboxgl.Popup({ closeButton: false, closeOnClick: false, offset: 8, className: 'partner-area-popup' });
          map.on('mousemove', (e) => {
            const f = map.queryRenderedFeatures(e.point).find((x) => x.source === 'wards');
            if (!f) {
              popup?.remove();
              map.getCanvas().style.cursor = '';
              return;
            }
            const p = (f.properties ?? {}) as { ma_xa?: string; ten_xa?: string; loai?: string };
            const active = codeSet.has(String(p.ma_xa ?? ''));
            map.getCanvas().style.cursor = active ? 'pointer' : '';
            popup
              ?.setLngLat(e.lngLat)
              .setHTML(
                `<div style="font:600 12px system-ui">${[p.loai, p.ten_xa].filter(Boolean).join(' ')}</div>` +
                  `<div style="font:11px system-ui;color:${active ? '#b45309' : '#64748b'}">${active ? 'Có phục vụ' : 'Ngoài khu vực'}</div>`,
              )
              .addTo(map);
          });
          map.getCanvas().addEventListener('mouseleave', () => popup?.remove());
          map.resize();
          setState('ready');
        });
        map.on('error', () => undefined);
      } catch {
        if (!cancelled) setState('error');
      }
    })();

    return () => {
      cancelled = true;
      popup?.remove();
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, [token, codesKey]);

  const focusRef = useRef(focusWardId);
  focusRef.current = focusWardId;

  /** Canh khung về xã/phường đang chọn, hoặc toàn bộ khu vực hoạt động */
  const fitTarget = (duration: number) => {
    const map = mapRef.current;
    const fc = fcRef.current;
    if (!map || !fc) return;
    const focus = focusRef.current;
    const target = focus ? new Set([String(focus)]) : codesKey ? new Set(codesKey.split(',')) : null;
    const b = bboxOf(fc, target);
    if (b) map.fitBounds(b, { padding: 28, maxZoom: focus ? 14 : 13, duration });
  };

  // Chọn 1 xã/phường trong danh sách → zoom tới đó; bỏ chọn → toàn bộ khu vực hoạt động
  useEffect(() => {
    if (state === 'ready') fitTarget(700);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusWardId, codesKey, state]);

  // Bản đồ nằm trong tab đang ẩn (màn nhỏ) → khi hiện ra thì resize + canh lại khung
  useEffect(() => {
    const el = containerRef.current;
    if (!el || state !== 'ready' || typeof ResizeObserver === 'undefined') return;
    let wasHidden = el.clientWidth === 0 || el.clientHeight === 0;
    const ro = new ResizeObserver(() => {
      const hidden = el.clientWidth === 0 || el.clientHeight === 0;
      if (hidden) {
        wasHidden = true;
        return;
      }
      mapRef.current?.resize();
      if (wasHidden) fitTarget(0);
      wasHidden = false;
    });
    ro.observe(el);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, codesKey]);

  if (!token) {
    return (
      <div className={`flex items-center justify-center bg-slate-100 p-4 text-center text-xs text-slate-500 ${className ?? ''}`}>
        Thiếu NEXT_PUBLIC_MAPBOX_TOKEN — không tải được bản đồ.
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-slate-100 ${className ?? ''}`}>
      <div ref={containerRef} className="absolute inset-0" />
      {state !== 'ready' ? (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-100/80 text-xs text-slate-500">
          {state === 'error' ? 'Không tải được bản đồ khu vực.' : 'Đang tải bản đồ…'}
        </div>
      ) : null}
      <div className="pointer-events-none absolute bottom-2 right-2 flex items-center gap-1.5 rounded-lg bg-white/95 px-2 py-1 text-[11px] font-medium text-slate-700 shadow">
        <span className="h-3 w-3 rounded-sm border border-amber-600 bg-yellow-300/80" aria-hidden />
        Khu vực hoạt động
      </div>
    </div>
  );
}
