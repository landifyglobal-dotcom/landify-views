'use client';

import type { Map as MapboxMap, Marker } from 'mapbox-gl';
import { useEffect, useRef, useState } from 'react';
import 'mapbox-gl/dist/mapbox-gl.css';
import { CAN_THO_MAP_MAX_BOUNDS, CAN_THO_MAP_MIN_ZOOM } from '@/lib/sample-room-listings';

/** Tọa độ hợp lệ để hiển thị map (loại 0/0, NaN, ngoài dải). */
export function isValidListingMapCoords(lat: number, lng: number) {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) > 1e-4 &&
    Math.abs(lng) > 1e-4 &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export type ListingMapNearbyMarker = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  distanceLabel?: string;
};

const RADIUS_SOURCE_ID = 'listing-nearby-radius';
const RADIUS_FILL_ID = 'listing-nearby-radius-fill';
const RADIUS_LINE_ID = 'listing-nearby-radius-line';

function buildRadiusCircle(
  lng: number,
  lat: number,
  radiusKm: number,
  steps = 72,
): GeoJSON.Feature<GeoJSON.Polygon> {
  const earthKm = 6371;
  const coords: [number, number][] = [];
  const latRad = (lat * Math.PI) / 180;
  const lngRad = (lng * Math.PI) / 180;
  const angular = radiusKm / earthKm;

  for (let i = 0; i <= steps; i += 1) {
    const bearing = (i / steps) * 2 * Math.PI;
    const lat2 = Math.asin(
      Math.sin(latRad) * Math.cos(angular) +
        Math.cos(latRad) * Math.sin(angular) * Math.cos(bearing),
    );
    const lng2 =
      lngRad +
      Math.atan2(
        Math.sin(bearing) * Math.sin(angular) * Math.cos(latRad),
        Math.cos(angular) - Math.sin(latRad) * Math.sin(lat2),
      );
    coords.push([((lng2 * 180) / Math.PI + 540) % 360 - 180, (lat2 * 180) / Math.PI]);
  }

  return {
    type: 'Feature',
    properties: { radiusKm },
    geometry: { type: 'Polygon', coordinates: [coords] },
  };
}

function ensureRadiusLayers(map: MapboxMap) {
  if (!map.getSource(RADIUS_SOURCE_ID)) {
    map.addSource(RADIUS_SOURCE_ID, {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] },
    });
  }
  if (!map.getLayer(RADIUS_FILL_ID)) {
    map.addLayer({
      id: RADIUS_FILL_ID,
      type: 'fill',
      source: RADIUS_SOURCE_ID,
      paint: {
        'fill-color': '#f5b301',
        'fill-opacity': 0.12,
      },
    });
  }
  if (!map.getLayer(RADIUS_LINE_ID)) {
    map.addLayer({
      id: RADIUS_LINE_ID,
      type: 'line',
      source: RADIUS_SOURCE_ID,
      paint: {
        'line-color': '#F59E0B',
        'line-width': 2.5,
        'line-opacity': 0.95,
        'line-dasharray': [2.2, 1.4],
      },
    });
  }
}

function createPinElement(color = '#115E59'): HTMLDivElement {
  // SVG pin (không dùng CSS rotate) để neo không lệch khi zoom.
  const el = document.createElement('div');
  el.style.cssText = [
    'width: 28px',
    'height: 36px',
    'display: block',
    'pointer-events: auto',
    'cursor: pointer',
    'line-height: 0',
  ].join(';');
  el.innerHTML = `<svg width="28" height="36" viewBox="0 0 28 36" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M14 1.5C7.65 1.5 2.5 6.65 2.5 13c0 8.25 9.1 18.9 10.4 20.35a1.5 1.5 0 002.2 0C16.4 31.9 25.5 21.25 25.5 13 25.5 6.65 20.35 1.5 14 1.5z" fill="${color}" stroke="#fff" stroke-width="2"/>
    <circle cx="14" cy="13" r="4.2" fill="#fff"/>
  </svg>`;
  return el;
}

function createAmenityPinElement(): HTMLDivElement {
  const el = document.createElement('div');
  el.style.cssText = [
    'width: 14px',
    'height: 14px',
    'border-radius: 9999px',
    'background: #f5b301',
    'border: 2px solid #fff',
    'box-shadow: 0 1px 6px rgba(15,23,42,0.35)',
    'pointer-events: auto',
    'cursor: pointer',
    'box-sizing: border-box',
  ].join(';');
  return el;
}

export function ListingLocationMap({
  lat,
  lng,
  title,
  className,
  heightClass = 'h-48',
  compact = false,
  nearbyPlaces = [],
  radiusKm = 0,
}: {
  lat: number;
  lng: number;
  title?: string;
  className?: string;
  heightClass?: string;
  /** Ẩn tiêu đề/link phụ khi nhúng trong card. */
  compact?: boolean;
  /** Marker tiện ích quanh tin đăng (theo tab đang chọn). */
  nearbyPlaces?: ListingMapNearbyMarker[];
  /** Bán kính tiện ích (km) — vẽ vòng tròn trên map. */
  radiusKm?: number;
}) {
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapboxMap | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const amenityMarkersRef = useRef<Marker[]>([]);
  const [mapReady, setMapReady] = useState(false);
  const coordsValid = isValidListingMapCoords(lat, lng);

  useEffect(() => {
    if (!token || !mapContainerRef.current || mapRef.current || !coordsValid) return;
    let cancelled = false;

    (async () => {
      const mapboxgl = (await import('mapbox-gl')).default;
      if (cancelled || !mapContainerRef.current) return;

      mapboxgl.accessToken = token;
      const map = new mapboxgl.Map({
        container: mapContainerRef.current,
        style: 'mapbox://styles/mapbox/streets-v12',
        center: [lng, lat],
        zoom: 15,
        attributionControl: false,
        maxBounds: CAN_THO_MAP_MAX_BOUNDS,
        minZoom: CAN_THO_MAP_MIN_ZOOM,
        interactive: true,
      });
      map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'top-right');
      map.addControl(new mapboxgl.AttributionControl({ compact: true }), 'bottom-left');

      const marker = new mapboxgl.Marker({
        element: createPinElement(),
        anchor: 'bottom',
      })
        .setLngLat([lng, lat])
        .addTo(map);

      if (title) {
        marker.setPopup(
          new mapboxgl.Popup({ offset: 28, closeButton: false }).setText(title),
        );
      }

      map.on('load', () => {
        map.resize();
        setMapReady(true);
      });

      mapRef.current = map;
      markerRef.current = marker;
    })();

    return () => {
      cancelled = true;
      for (const m of amenityMarkersRef.current) m.remove();
      amenityMarkersRef.current = [];
      markerRef.current?.remove();
      markerRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
      setMapReady(false);
    };
    // Init once per mount; lat/lng updates handled below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, coordsValid]);

  useEffect(() => {
    if (!mapReady || !coordsValid || !mapRef.current || !markerRef.current) return;
    markerRef.current.setLngLat([lng, lat]);
    requestAnimationFrame(() => mapRef.current?.resize());
  }, [lat, lng, coordsValid, mapReady]);

  useEffect(() => {
    if (!mapReady || !coordsValid || !mapRef.current) return;
    let cancelled = false;

    (async () => {
      const mapboxgl = (await import('mapbox-gl')).default;
      const map = mapRef.current;
      if (cancelled || !map) return;

      ensureRadiusLayers(map);
      const source = map.getSource(RADIUS_SOURCE_ID) as
        | { setData: (data: GeoJSON.FeatureCollection) => void }
        | undefined;

      const hasRadius = Number.isFinite(radiusKm) && radiusKm > 0;
      const circle = hasRadius ? buildRadiusCircle(lng, lat, radiusKm) : null;
      source?.setData({
        type: 'FeatureCollection',
        features: circle ? [circle] : [],
      });

      for (const m of amenityMarkersRef.current) m.remove();
      amenityMarkersRef.current = [];

      const validPlaces = nearbyPlaces.filter((p) => isValidListingMapCoords(p.lat, p.lng));
      for (const place of validPlaces.slice(0, 40)) {
        const popupText = place.distanceLabel
          ? `${place.name} · ${place.distanceLabel}`
          : place.name;
        const marker = new mapboxgl.Marker({
          element: createAmenityPinElement(),
          anchor: 'center',
        })
          .setLngLat([place.lng, place.lat])
          .setPopup(
            new mapboxgl.Popup({ offset: 12, closeButton: false }).setText(popupText),
          )
          .addTo(map);
        amenityMarkersRef.current.push(marker);
      }

      if (circle) {
        const ring = circle.geometry.coordinates[0] || [];
        const bounds = new mapboxgl.LngLatBounds();
        for (const [x, y] of ring) bounds.extend([x, y]);
        map.fitBounds(bounds, {
          padding: { top: 28, bottom: 28, left: 28, right: 28 },
          maxZoom: radiusKm <= 1 ? 15.2 : radiusKm <= 3 ? 13.8 : 12.8,
          duration: 500,
        });
        return;
      }

      if (validPlaces.length === 0) {
        map.easeTo({
          center: [lng, lat],
          zoom: Math.max(map.getZoom(), 15),
          duration: 450,
        });
        return;
      }

      const bounds = new mapboxgl.LngLatBounds([lng, lat], [lng, lat]);
      for (const place of validPlaces) {
        bounds.extend([place.lng, place.lat]);
      }
      map.fitBounds(bounds, {
        padding: { top: 36, bottom: 36, left: 36, right: 36 },
        maxZoom: 15.5,
        duration: 500,
      });
    })();

    return () => {
      cancelled = true;
    };
  }, [nearbyPlaces, radiusKm, mapReady, coordsValid, lat, lng]);

  if (!token) {
    return (
      <div
        className={[
          'flex items-center justify-center rounded-lg border border-amber-200 bg-amber-50 px-3 text-center text-[11px] text-amber-800',
          heightClass,
          className,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        Thiếu `NEXT_PUBLIC_MAPBOX_TOKEN` — không tải được bản đồ.
      </div>
    );
  }

  if (!coordsValid) {
    if (compact) return null;
    return (
      <div
        className={[
          'flex items-center justify-center rounded-lg border border-slate-200 bg-slate-50 px-3 text-center text-[11px] text-slate-500',
          heightClass,
          className,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        Tin đăng chưa có tọa độ hợp lệ.
      </div>
    );
  }

  return (
    <div className={['space-y-1.5', className].filter(Boolean).join(' ')}>
      {!compact ? (
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
            Vị trí trên bản đồ
          </p>
          <a
            href={`https://www.google.com/maps?q=${lat},${lng}`}
            target="_blank"
            rel="noreferrer"
            className="text-[11px] font-medium text-[#115E59] hover:underline"
          >
            Mở Google Maps
          </a>
        </div>
      ) : null}
      <div
        ref={mapContainerRef}
        className={['overflow-hidden rounded-xl border border-slate-200 bg-slate-100', heightClass].join(
          ' ',
        )}
      />
      {!compact ? (
        <p className="text-[10px] text-slate-500">
          {lat.toFixed(6)}, {lng.toFixed(6)}
          {!mapReady ? ' · đang tải map…' : ''}
        </p>
      ) : null}
    </div>
  );
}
