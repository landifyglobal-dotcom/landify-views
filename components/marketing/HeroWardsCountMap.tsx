'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { wardSlugByCode } from '@/lib/cantho-wards-geo-shared';
import { wardByCode, wardSeoSlug } from '@/lib/map-seo';
import Link from 'next/link';
import type { WardsListingCountsFeatureCollection } from '@/lib/ward-listing-counts';

const SVG_W = 640;
const SVG_H = 560;
const PAD = 6;

type HoverInfo = {
  code: string;
  name: string;
  count: number;
  x: number;
  y: number;
};

type ProjectedWard = {
  code: string;
  name: string;
  count: number;
  path: string;
};

type Bounds = {
  minLng: number;
  minLat: number;
  maxLng: number;
  maxLat: number;
};

function walkCoords(
  coords: unknown,
  visit: (lng: number, lat: number) => void,
): void {
  if (!Array.isArray(coords) || coords.length === 0) return;
  if (typeof coords[0] === 'number' && typeof coords[1] === 'number') {
    visit(coords[0], coords[1]);
    return;
  }
  for (const child of coords) walkCoords(child, visit);
}

function computeBounds(
  features: WardsListingCountsFeatureCollection['features'],
): Bounds | null {
  let minLng = Infinity;
  let minLat = Infinity;
  let maxLng = -Infinity;
  let maxLat = -Infinity;
  for (const f of features) {
    walkCoords(f.geometry?.coordinates, (lng, lat) => {
      if (!Number.isFinite(lng) || !Number.isFinite(lat)) return;
      minLng = Math.min(minLng, lng);
      maxLng = Math.max(maxLng, lng);
      minLat = Math.min(minLat, lat);
      maxLat = Math.max(maxLat, lat);
    });
  }
  if (!Number.isFinite(minLng)) return null;
  return { minLng, minLat, maxLng, maxLat };
}

function ringToPath(
  ring: number[][],
  project: (lng: number, lat: number) => [number, number],
): string {
  if (!ring?.length) return '';
  return ring
    .map((pt, i) => {
      const [x, y] = project(pt[0], pt[1]);
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ')
    .concat(' Z');
}

function geometryToPath(
  geometry: { type?: string; coordinates?: unknown } | undefined,
  project: (lng: number, lat: number) => [number, number],
): string {
  if (!geometry?.coordinates) return '';
  const type = geometry.type;
  const coords = geometry.coordinates as number[][][] | number[][][][];

  if (type === 'Polygon') {
    return (coords as number[][][])
      .map((ring) => ringToPath(ring, project))
      .filter(Boolean)
      .join(' ');
  }
  if (type === 'MultiPolygon') {
    return (coords as number[][][][])
      .map((poly) =>
        poly.map((ring) => ringToPath(ring, project)).filter(Boolean).join(' '),
      )
      .filter(Boolean)
      .join(' ');
  }
  return '';
}

function fillForCount(count: number, max: number): string {
  if (count <= 0) return 'rgba(15, 118, 110, 0.12)';
  if (max <= 1) return 'rgba(15, 118, 110, 0.72)';
  const t = Math.min(1, count / max);
  if (t < 0.35) return 'rgba(15, 118, 110, 0.42)';
  if (t < 0.7) return 'rgba(15, 118, 110, 0.82)';
  return 'rgba(245, 158, 11, 0.88)';
}

export function HeroWardsCountMap() {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [geojson, setGeojson] = useState<WardsListingCountsFeatureCollection | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [hover, setHover] = useState<HoverInfo | null>(null);
  const [activeCode, setActiveCode] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch('/api/geo/wards/listing-counts');
        if (!res.ok) throw new Error(`counts_${res.status}`);
        const data = (await res.json()) as WardsListingCountsFeatureCollection;
        if (!cancelled) setGeojson(data);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'load_failed');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const { wards, maxCount } = useMemo(() => {
    if (!geojson?.features?.length) {
      return { wards: [] as ProjectedWard[], maxCount: 0 };
    }
    const bounds = computeBounds(geojson.features);
    if (!bounds) {
      return { wards: [] as ProjectedWard[], maxCount: 0 };
    }

    const spanLng = Math.max(bounds.maxLng - bounds.minLng, 1e-6);
    const spanLat = Math.max(bounds.maxLat - bounds.minLat, 1e-6);
    const drawW = SVG_W - PAD * 2;
    const drawH = SVG_H - PAD * 2;
    const scale = Math.min(drawW / spanLng, drawH / spanLat);
    const usedW = spanLng * scale;
    const usedH = spanLat * scale;
    const ox = PAD + (drawW - usedW) / 2;
    const oy = PAD + (drawH - usedH) / 2;

    const project = (lng: number, lat: number): [number, number] => [
      ox + (lng - bounds.minLng) * scale,
      oy + (bounds.maxLat - lat) * scale,
    ];

    const projected: ProjectedWard[] = geojson.features
      .map((f) => {
        const code = String(f.properties?.ma_xa || '').trim();
        const name = String(f.properties?.ten_xa || '').trim();
        const count = Number(f.properties?.listing_count || 0);
        const path = geometryToPath(f.geometry, project);
        if (!code || !name || !path) return null;
        return {
          code,
          name,
          count: Number.isFinite(count) ? count : 0,
          path,
        };
      })
      .filter(Boolean) as ProjectedWard[];

    return {
      wards: projected,
      maxCount: geojson.max_count || 0,
    };
  }, [geojson]);

  return (
    <div className="relative w-full">
      <div ref={wrapRef} className="relative w-full">
        {error ? (
          <div className="flex min-h-[280px] items-center justify-center px-6 text-center text-sm text-slate-600">
            Không tải được hình thể bản đồ
          </div>
        ) : !geojson ? (
          <div className="flex min-h-[280px] items-center justify-center text-sm font-medium text-slate-500">
            Đang vẽ bản đồ Cần Thơ…
          </div>
        ) : (
          <svg
            viewBox={`0 0 ${SVG_W} ${SVG_H}`}
            className="relative z-[1] h-auto w-full drop-shadow-[0_16px_36px_rgba(17, 94, 89,0.1)]"
            role="img"
            aria-label="Bản đồ số lượng tin đăng theo xã phường Cần Thơ"
            onMouseLeave={() => {
              setHover(null);
              setActiveCode(null);
            }}
          >
            <g transform="translate(3 4)" opacity="0.08">
              {wards.map((w) => (
                <path key={`shadow-${w.code}`} d={w.path} fill="#115E59" />
              ))}
            </g>

            {wards.map((w) => {
              const active = activeCode === w.code;
              return (
                <path
                  key={w.code}
                  d={w.path}
                  fill={fillForCount(w.count, maxCount)}
                  fillRule="evenodd"
                  stroke={active ? '#F59E0B' : '#115E59'}
                  strokeOpacity={active ? 1 : 0.22}
                  strokeWidth={active ? 2.4 : 0.65}
                  className="cursor-pointer transition-[fill,stroke-width] duration-150"
                  onMouseEnter={(e) => {
                    setActiveCode(w.code);
                    const wrap = wrapRef.current;
                    if (!wrap) return;
                    const rect = wrap.getBoundingClientRect();
                    setHover({
                      code: w.code,
                      name: w.name,
                      count: w.count,
                      x: e.clientX - rect.left,
                      y: e.clientY - rect.top,
                    });
                  }}
                  onMouseMove={(e) => {
                    const wrap = wrapRef.current;
                    if (!wrap) return;
                    const rect = wrap.getBoundingClientRect();
                    setHover({
                      code: w.code,
                      name: w.name,
                      count: w.count,
                      x: e.clientX - rect.left,
                      y: e.clientY - rect.top,
                    });
                  }}
                  onClick={() => {
                    // URL SEO của phường (vd. /maps/phuong-ninh-kieu)
                    const ward = wardByCode(w.code);
                    window.location.href = ward
                      ? `/maps/${wardSeoSlug(ward)}`
                      : `/maps?ward=${encodeURIComponent(wardSlugByCode(w.code, w.name) ?? w.code)}`;
                  }}
                />
              );
            })}
          </svg>
        )}

        {hover ? (
          <div
            className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[120%] rounded-lg border border-teal-100/80 bg-white/95 px-3 py-2 text-left shadow-lg backdrop-blur-sm"
            style={{ left: hover.x, top: hover.y }}
          >
            <p className="text-sm font-bold text-[var(--home-ink)]">{hover.name}</p>
            <p className="text-xs text-slate-600">{hover.count} tin đăng</p>
          </div>
        ) : null}
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-0.5 text-[10px] font-medium text-slate-500">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-5 rounded-sm bg-[#0F766E]/15" />
            0 tin
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-5 rounded-sm bg-[#0F766E]/80" />
            Nhiều
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-5 rounded-sm bg-[#F59E0B]/90" />
            Cao
          </span>
        </div>
        <Link
          href="/maps"
          className="text-xs font-semibold text-[var(--home-blue)] transition hover:underline"
        >
          Mở bản đồ lớn →
        </Link>
      </div>
    </div>
  );
}
