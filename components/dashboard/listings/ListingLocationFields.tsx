'use client';

import { formFieldCls, formInputCls, formLabelTextCls } from '@/components/dashboard/listings/form-styles';
import { createBrandPinElement } from '@/lib/map-marker';
import {
  getDistinctRoadNamesByWardAction,
  getNearestRoadNameAction,
  getRoadMapFocusAction,
} from '@/app/actions/admin-road-names.actions';
import {
  CAN_THO_PROVINCE_ID,
  CAN_THO_PROVINCE_NAME,
  CAN_THO_WARDS_NEW_SORTED,
  compareWardsByPriority,
} from '@/lib/can-tho-admin-units';
import {
  buildLocationMismatch,
  type LocationMismatchDetail,
  type PinLocationExpected,
} from '@/lib/location-mismatch';
import {
  CAN_THO_MAP_CENTER,
  CAN_THO_MAP_MAX_BOUNDS,
  CAN_THO_MAP_MIN_ZOOM,
} from '@/lib/sample-room-listings';
import { STREET_OTHER_VALUE } from '@/lib/user-listings';
import type { Map as MapboxMap, Marker } from 'mapbox-gl';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import 'mapbox-gl/dist/mapbox-gl.css';

const inputClass = formInputCls;
const labelClass = formFieldCls;

type WardOption = { id: string; name: string; fullName: string };

/** Nền bản đồ: đường phố · địa hình (đường đồng mức, bóng đồi) · vệ tinh */
type Basemap = 'streets' | 'terrain' | 'satellite';
const BASEMAPS: Array<{ id: Basemap; label: string; style: string }> = [
  { id: 'streets', label: 'Bản đồ', style: 'mapbox://styles/mapbox/streets-v12' },
  { id: 'terrain', label: 'Địa hình', style: 'mapbox://styles/mapbox/outdoors-v12' },
  { id: 'satellite', label: 'Vệ tinh', style: 'mapbox://styles/mapbox/satellite-streets-v12' },
];
/** Zoom mặc định khi đã có toạ độ (nhìn rõ nhà / ngõ) */
const COORDS_ZOOM = 17;
const MAP_MIN_HEIGHT = 200;
const MAP_MAX_HEIGHT = 720;

function parseCoordPair(raw: string): { lat: number; lng: number } | null {
  const cleaned = raw.trim().replace(/;/g, ',').replace(/\s+/g, ' ');
  if (!cleaned) return null;

  const parts = cleaned.includes(',')
    ? cleaned.split(',').map((s) => s.trim())
    : cleaned.split(' ').filter(Boolean);

  if (parts.length !== 2) return null;
  const a = Number(parts[0]);
  const b = Number(parts[1]);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;

  const looksLikeLatLng = a >= -90 && a <= 90 && b >= -180 && b <= 180;
  if (!looksLikeLatLng) return null;

  if (a > 90 && b >= -90 && b <= 90) {
    return { lat: b, lng: a };
  }
  return { lat: a, lng: b };
}

function buildAddressLine(houseNumber: string, streetName: string, wardFull: string, province: string) {
  const parts = [
    houseNumber.trim() ? `Số ${houseNumber.trim()}` : null,
    streetName.trim() || null,
    wardFull.trim() || null,
    province.trim() ? `TP. ${province.trim()}` : null,
  ].filter(Boolean);
  return parts.join(', ');
}

function normalizeApiWards(payload: unknown): WardOption[] {
  const raw = Array.isArray(payload)
    ? payload
    : payload && typeof payload === 'object' && Array.isArray((payload as { data?: unknown }).data)
      ? (payload as { data: unknown[] }).data
      : [];

  return raw
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const row = item as Record<string, unknown>;
      const id = String(row.wardid ?? row.wardId ?? row.id ?? '').trim();
      const name = String(row.name ?? row.wardName ?? '').trim();
      const fullName = String(row.fullname ?? row.fullName ?? (name ? `Phường/Xã ${name}` : '')).trim();
      if (!name) return null;
      return { id: id || name, name, fullName: fullName || name };
    })
    .filter((x): x is WardOption => Boolean(x))
    .sort(compareWardsByPriority);
}

function pickStreetSelect(streetNames: string[], preferred?: string) {
  const preferredTrim = (preferred || '').trim();
  if (preferredTrim && streetNames.includes(preferredTrim)) return preferredTrim;
  if (preferredTrim) return STREET_OTHER_VALUE;
  if (streetNames.length > 0) return streetNames[0];
  return STREET_OTHER_VALUE;
}

function extractWardFromInfoAll(payload: unknown): { wardId: string; name: string } | null {
  if (!payload || typeof payload !== 'object') return null;
  const root = payload as Record<string, unknown>;
  const data =
    root.data && typeof root.data === 'object'
      ? (root.data as Record<string, unknown>)
      : root;
  const neu = data.new;
  if (!neu || typeof neu !== 'object') return null;
  const row = neu as Record<string, unknown>;
  const wardId = String(row.wardId ?? row.wardid ?? '').trim();
  const name = String(row.name ?? '').trim();
  if (!wardId) return null;
  return { wardId, name };
}

async function resolveWardAtLatLng(
  lat: number,
  lng: number,
): Promise<{ wardId: string; name: string } | null> {
  // Ưu tiên GeoJSON Cần Thơ (cùng mã ma_xa với dropdown)
  try {
    const res = await fetch(
      `/api/geo/wards/at-point?lat=${encodeURIComponent(String(lat))}&lng=${encodeURIComponent(String(lng))}`,
      { cache: 'no-store' },
    );
    if (res.ok) {
      const payload = (await res.json()) as {
        ward?: { code?: string; name?: string; fullName?: string } | null;
      };
      const code = String(payload.ward?.code || '').trim();
      const name = String(payload.ward?.fullName || payload.ward?.name || '').trim();
      if (code) return { wardId: code, name };
    }
  } catch {
    // fallback Nest
  }

  try {
    const qs = new URLSearchParams({ lat: String(lat), lng: String(lng) });
    const infoPayload = await fetch(`/api/location-data/info-all?${qs.toString()}`, {
      cache: 'no-store',
    })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
    return extractWardFromInfoAll(infoPayload);
  } catch {
    return null;
  }
}

export function ListingLocationFields({
  active = true,
  compact = false,
  initial,
}: {
  active?: boolean;
  compact?: boolean;
  initial?: {
    wardName?: string;
    street?: string;
    houseNumber?: string;
    roomCode?: string;
    roadNameId?: string;
    lat?: number;
    lng?: number;
  };
}) {
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapboxMap | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const preferredStreetRef = useRef((initial?.street || '').trim());
  const streetNamesRef = useRef<string[]>([]);
  const reverseSeqRef = useRef(0);
  /** Sau ghim tọa độ không tìm thấy đường → giữ “Khác…”, không auto chọn đường đầu list */
  const forceStreetOtherRef = useRef(false);
  /** Bỏ zoom map khi ward/street bị set bởi reverse-geocode từ pin */
  const suppressMapFocusRef = useRef(false);
  /** Đang đổi dropdown + zoom — tạm không coi là lệch vị trí */
  const selectionFocusingRef = useRef(false);
  const pinExpectedRef = useRef<PinLocationExpected | null>(null);
  const resolveAddressFromCoordsRef = useRef<(lat: number, lng: number) => void>(() => {});

  const fallbackWards = useMemo(
    () =>
      CAN_THO_WARDS_NEW_SORTED.map((w) => ({
        id: w.id,
        name: w.name,
        fullName: w.fullName,
      })),
    [],
  );
  const wardsRef = useRef(fallbackWards);

  const initialStreet = (initial?.street || '').trim();
  const initialLat = initial?.lat ?? CAN_THO_MAP_CENTER.lat;
  const initialLng = initial?.lng ?? CAN_THO_MAP_CENTER.lng;

  const [wards, setWards] = useState<WardOption[]>(fallbackWards);
  const [wardsLoading, setWardsLoading] = useState(true);
  const [wardId, setWardId] = useState<string>(() => {
    const byName = fallbackWards.find(
      (w) => w.name === initial?.wardName || w.fullName === initial?.wardName,
    );
    return byName?.id ?? fallbackWards.find((w) => w.name === 'Ninh Kiều')?.id ?? fallbackWards[0]?.id ?? '';
  });
  const [streetNames, setStreetNames] = useState<string[]>([]);
  const [streetsLoading, setStreetsLoading] = useState(false);
  const [streetSelect, setStreetSelect] = useState<string>(STREET_OTHER_VALUE);
  const [streetCustom, setStreetCustom] = useState(initialStreet);
  const [houseNumber, setHouseNumber] = useState(initial?.houseNumber || '');
  const [roadNameId, setRoadNameId] = useState(initial?.roadNameId || '');
  const [lat, setLat] = useState<number>(initialLat);
  const [lng, setLng] = useState<number>(initialLng);
  const [coordText, setCoordText] = useState(`${initialLat}, ${initialLng}`);
  const [coordError, setCoordError] = useState<string | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [locationHint, setLocationHint] = useState<string | null>(null);
  const [mismatchDetail, setMismatchDetail] = useState<LocationMismatchDetail | null>(null);
  const [focusTick, setFocusTick] = useState(0);
  // Lọc danh sách đường theo khung bản đồ đang xem (mặc định bật)
  const [filterByView, setFilterByView] = useState(true);
  const [viewBbox, setViewBbox] = useState<[number, number, number, number] | null>(null);
  const [streetsInView, setStreetsInView] = useState<string[] | null>(null);
  const [streetsInViewLoading, setStreetsInViewLoading] = useState(false);
  const viewTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [basemap, setBasemap] = useState<Basemap>('satellite');
  // null = chiều cao mặc định theo CSS; số = người dùng đã kéo
  const [mapHeight, setMapHeight] = useState<number | null>(null);
  const appliedStyleRef = useRef<Basemap>('satellite');
  const resizeDragRef = useRef<{ startY: number; startH: number } | null>(null);
  const mapFrameRef = useRef<HTMLDivElement | null>(null);
  // Đã có toạ độ thật (tin đang sửa / đã ghim) → mở bản đồ thẳng vào vị trí đó
  const hasCoordsRef = useRef(
    Number.isFinite(initial?.lat) &&
      Number.isFinite(initial?.lng) &&
      !(initial?.lat === 0 && initial?.lng === 0),
  );

  const selectedWard = wards.find((w) => w.id === wardId) ?? wards[0];
  const resolvedStreet =
    streetSelect === STREET_OTHER_VALUE ? streetCustom.trim() : streetSelect;
  const composedAddress = buildAddressLine(
    houseNumber,
    resolvedStreet,
    selectedWard?.fullName ?? selectedWard?.name ?? '',
    CAN_THO_PROVINCE_NAME,
  );

  const coordsValid = Number.isFinite(lat) && Number.isFinite(lng);

  const recomputeMismatch = useCallback(() => {
    if (selectionFocusingRef.current) {
      setMismatchDetail(null);
      return;
    }
    const detail = buildLocationMismatch({
      pin: pinExpectedRef.current,
      selectedWardId: wardId,
      selectedWardLabel: selectedWard?.fullName || selectedWard?.name || '',
      selectedStreet: resolvedStreet,
    });
    setMismatchDetail(detail);
  }, [wardId, selectedWard?.fullName, selectedWard?.name, resolvedStreet]);

  useEffect(() => {
    wardsRef.current = wards;
  }, [wards]);

  useEffect(() => {
    streetNamesRef.current = streetNames;
  }, [streetNames]);

  useEffect(() => {
    if (streetsLoading) return;
    recomputeMismatch();
  }, [recomputeMismatch, streetsLoading, focusTick]);

  const applyStreetPreference = useCallback((names: string[], preferred: string) => {
    if (forceStreetOtherRef.current) {
      forceStreetOtherRef.current = false;
      preferredStreetRef.current = '';
      setStreetSelect(STREET_OTHER_VALUE);
      setStreetCustom('');
      return;
    }
    const nextSelect = pickStreetSelect(names, preferred || undefined);
    setStreetSelect(nextSelect);
    if (nextSelect === STREET_OTHER_VALUE) {
      setStreetCustom(preferred || '');
    } else {
      setStreetCustom('');
      preferredStreetRef.current = '';
    }
  }, []);

  const selectStreetOther = useCallback((hint?: string) => {
    forceStreetOtherRef.current = true;
    preferredStreetRef.current = '';
    setStreetSelect(STREET_OTHER_VALUE);
    setStreetCustom('');
    setRoadNameId('');
    if (hint) setLocationHint(hint);
  }, []);

  const resolveAddressFromCoords = useCallback(
    async (nextLat: number, nextLng: number) => {
      const seq = ++reverseSeqRef.current;
      suppressMapFocusRef.current = true;
      setLocationHint('Đang nhận diện vị trí…');

      try {
        const ward = await resolveWardAtLatLng(nextLat, nextLng);
        if (seq !== reverseSeqRef.current) return;

        const knownWard =
          ward?.wardId && wardsRef.current.some((w) => w.id === ward.wardId)
            ? ward.wardId
            : '';

        const nearest = await getNearestRoadNameAction({
          lat: nextLat,
          lng: nextLng,
          maxDistanceM: 150,
          ...(knownWard ? { wardId: knownWard } : {}),
        });
        if (seq !== reverseSeqRef.current) return;

        const road =
          nearest ??
          (knownWard
            ? await getNearestRoadNameAction({
                lat: nextLat,
                lng: nextLng,
                maxDistanceM: 150,
              })
            : null);
        if (seq !== reverseSeqRef.current) return;

        pinExpectedRef.current = {
          wardId: knownWard || ward?.wardId || '',
          wardName: ward?.name || '',
          streetName: road?.name?.trim() || null,
          lat: nextLat,
          lng: nextLng,
          checkedAt: new Date().toISOString(),
        };

        const hintParts: string[] = [];
        if (knownWard && ward) {
          hintParts.push(ward.name || 'phường/xã');
        }

        if (road?.name) {
          forceStreetOtherRef.current = false;
          preferredStreetRef.current = road.name;
          if (road.id) setRoadNameId(road.id);
          hintParts.push(road.name);

          if (knownWard) {
            setWardId((prev) => {
              if (prev === knownWard) {
                applyStreetPreference(streetNamesRef.current, road.name);
              }
              return knownWard;
            });
          } else {
            applyStreetPreference(streetNamesRef.current, road.name);
          }

          setLocationHint(`Đã chọn: ${hintParts.join(' · ')}`);
          window.setTimeout(() => {
            suppressMapFocusRef.current = false;
          }, 400);
          return;
        }

        // Không có tên đường gần vị trí ghim → Khác… + form nhập tay
        preferredStreetRef.current = '';
        if (knownWard) {
          setWardId((prev) => {
            if (prev === knownWard) {
              forceStreetOtherRef.current = false;
              setStreetSelect(STREET_OTHER_VALUE);
              setStreetCustom('');
              setRoadNameId('');
            } else {
              forceStreetOtherRef.current = true;
            }
            return knownWard;
          });
        } else {
          forceStreetOtherRef.current = false;
          setStreetSelect(STREET_OTHER_VALUE);
          setStreetCustom('');
          setRoadNameId('');
        }

        setLocationHint(
          hintParts.length
            ? `${hintParts.join(' · ')} · chưa có tên đường gần đây — chọn Khác để nhập tay`
            : 'Chưa có tên đường gần vị trí ghim — chọn Khác để nhập tay',
        );
        window.setTimeout(() => {
          suppressMapFocusRef.current = false;
        }, 400);
      } catch {
        if (seq !== reverseSeqRef.current) return;
        selectStreetOther('Không nhận diện được vị trí từ tọa độ.');
        suppressMapFocusRef.current = false;
      }
    },
    [applyStreetPreference, selectStreetOther],
  );

  useEffect(() => {
    resolveAddressFromCoordsRef.current = resolveAddressFromCoords;
  }, [resolveAddressFromCoords]);

  const applyCoords = useCallback(
    (nextLat: number, nextLng: number, opts?: { resolveAddress?: boolean }) => {
      const roundedLat = Number(nextLat.toFixed(7));
      const roundedLng = Number(nextLng.toFixed(7));
      hasCoordsRef.current = true;
      setLat(roundedLat);
      setLng(roundedLng);
      setCoordText(`${roundedLat}, ${roundedLng}`);
      setCoordError(null);
      if (opts?.resolveAddress !== false) {
        void resolveAddressFromCoordsRef.current(roundedLat, roundedLng);
      }
    },
    [],
  );

  const focusMapOnBounds = useCallback(
    (
      bbox: [number, number, number, number],
      center: { lat: number; lng: number },
      maxZoom = 15,
    ) => {
      applyCoords(center.lat, center.lng, { resolveAddress: false });
      const map = mapRef.current;
      if (!map) return;
      const [west, south, east, north] = bbox;
      const span = Math.max(Math.abs(east - west), Math.abs(north - south));
      if (span < 1e-5) {
        map.flyTo({ center: [center.lng, center.lat], zoom: maxZoom, essential: true });
        return;
      }
      map.fitBounds(
        [
          [west, south],
          [east, north],
        ],
        { padding: 48, maxZoom, duration: 900, essential: true },
      );
    },
    [applyCoords],
  );

  const focusMapOnWard = useCallback(
    async (nextWardId: string) => {
      if (suppressMapFocusRef.current || !nextWardId) return;
      selectionFocusingRef.current = true;
      setMismatchDetail(null);
      try {
        const res = await fetch(
          `/api/geo/wards/focus?code=${encodeURIComponent(nextWardId)}`,
          { cache: 'no-store' },
        );
        if (!res.ok) return;
        const payload = (await res.json()) as {
          focus?: {
            name?: string;
            fullName?: string;
            center?: { lat?: number; lng?: number };
            bbox?: number[];
          } | null;
        };
        const focus = payload.focus;
        const lat = Number(focus?.center?.lat);
        const lng = Number(focus?.center?.lng);
        const bbox = Array.isArray(focus?.bbox) ? focus!.bbox!.map(Number) : [];
        if (
          !Number.isFinite(lat) ||
          !Number.isFinite(lng) ||
          bbox.length !== 4 ||
          bbox.some((n) => !Number.isFinite(n))
        ) {
          return;
        }
        const wardMeta = wardsRef.current.find((w) => w.id === nextWardId);
        pinExpectedRef.current = {
          wardId: nextWardId,
          wardName: String(focus?.fullName || focus?.name || wardMeta?.fullName || wardMeta?.name || ''),
          streetName: null,
          lat,
          lng,
          checkedAt: new Date().toISOString(),
        };
        focusMapOnBounds(
          bbox as [number, number, number, number],
          { lat, lng },
          14,
        );
        setLocationHint('Đã zoom bản đồ theo phường/xã đã chọn.');
      } catch {
        // ignore
      } finally {
        selectionFocusingRef.current = false;
        setFocusTick((n) => n + 1);
      }
    },
    [focusMapOnBounds],
  );

  const focusMapOnStreet = useCallback(
    async (nextWardId: string, streetName: string) => {
      if (suppressMapFocusRef.current) return;
      if (!nextWardId || !streetName || streetName === STREET_OTHER_VALUE) return;
      selectionFocusingRef.current = true;
      setMismatchDetail(null);
      try {
        const focus = await getRoadMapFocusAction(nextWardId, streetName);
        if (!focus) {
          setRoadNameId('');
          setLocationHint('Không có hình đường trên bản đồ cho tên đã chọn.');
          return;
        }
        if (focus.id) setRoadNameId(focus.id);
        const wardMeta = wardsRef.current.find((w) => w.id === nextWardId);
        pinExpectedRef.current = {
          wardId: nextWardId,
          wardName: wardMeta?.fullName || wardMeta?.name || '',
          streetName,
          lat: focus.lat,
          lng: focus.lng,
          checkedAt: new Date().toISOString(),
        };
        focusMapOnBounds(focus.bbox, { lat: focus.lat, lng: focus.lng }, 16);
        setLocationHint(`Đã zoom bản đồ theo đường “${streetName}”.`);
      } catch {
        // ignore
      } finally {
        selectionFocusingRef.current = false;
        setFocusTick((n) => n + 1);
      }
    },
    [focusMapOnBounds],
  );

  useEffect(() => {
    let cancelled = false;
    setWardsLoading(true);
    void fetch(`/api/location-data?mode=new&type=ward&parentId=${CAN_THO_PROVINCE_ID}`, {
      cache: 'no-store',
    })
      .then(async (res) => {
        const json = await res.json();
        const next = normalizeApiWards(json);
        if (!cancelled && next.length > 0) {
          setWards(next);
          setWardId((prev) => {
            const byName = next.find(
              (w) => w.name === initial?.wardName || w.fullName === initial?.wardName,
            );
            if (byName) return byName.id;
            return next.some((w) => w.id === prev) ? prev : next[0].id;
          });
        }
      })
      .catch(() => {
        /* giữ fallback static */
      })
      .finally(() => {
        if (!cancelled) setWardsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!wardId) {
      setStreetNames([]);
      setStreetSelect(STREET_OTHER_VALUE);
      return;
    }

    let cancelled = false;
    setStreetsLoading(true);
    void getDistinctRoadNamesByWardAction(wardId).then((names) => {
      if (cancelled) return;
      setStreetNames(names);
      streetNamesRef.current = names;
      applyStreetPreference(names, preferredStreetRef.current);
      setStreetsLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [wardId, applyStreetPreference]);

  useEffect(() => {
    if (!active || !token || !mapContainerRef.current || mapRef.current) return;
    let cancelled = false;

    (async () => {
      const mapboxgl = (await import('mapbox-gl')).default;
      if (cancelled || !mapContainerRef.current) return;
      mapboxgl.accessToken = token;
      // Có toạ độ → zoom thẳng vào vị trí; chưa có → toàn cảnh Cần Thơ
      const atPin = hasCoordsRef.current;
      const map = new mapboxgl.Map({
        container: mapContainerRef.current,
        style: (BASEMAPS.find((b) => b.id === appliedStyleRef.current) ?? BASEMAPS[0]).style,
        center: atPin ? [lng, lat] : [CAN_THO_MAP_CENTER.lng, CAN_THO_MAP_CENTER.lat],
        zoom: atPin ? COORDS_ZOOM : CAN_THO_MAP_CENTER.zoom,
        attributionControl: false,
        maxBounds: CAN_THO_MAP_MAX_BOUNDS,
        minZoom: CAN_THO_MAP_MIN_ZOOM,
      });
      map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'top-right');
      map.addControl(new mapboxgl.AttributionControl({ compact: true }), 'bottom-left');

      const marker = new mapboxgl.Marker({
        // Ghim thương hiệu (public/assets/png/icon-1024.png) — kéo để chỉnh vị trí
        element: createBrandPinElement(32, { draggable: true }),
        draggable: true,
        anchor: 'bottom',
      })
        .setLngLat([lng, lat])
        .addTo(map);

      marker.on('dragend', () => {
        const pos = marker.getLngLat();
        applyCoords(pos.lat, pos.lng);
      });

      map.on('click', (e) => {
        marker.setLngLat(e.lngLat);
        applyCoords(e.lngLat.lat, e.lngLat.lng);
      });

      // Mỗi lần kéo / zoom xong → cập nhật khung nhìn (debounce) để lọc danh sách đường
      const syncView = () => {
        if (viewTimerRef.current) clearTimeout(viewTimerRef.current);
        viewTimerRef.current = setTimeout(() => {
          const b = map.getBounds();
          if (!b) return;
          const r = (n: number) => Number(n.toFixed(5));
          setViewBbox([r(b.getWest()), r(b.getSouth()), r(b.getEast()), r(b.getNorth())]);
        }, 400);
      };
      map.on('moveend', syncView);

      map.on('load', () => {
        map.resize();
        setMapReady(true);
        syncView();
      });
      mapRef.current = map;
      markerRef.current = marker;
    })();

    return () => {
      cancelled = true;
      markerRef.current?.remove();
      markerRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
      setMapReady(false);
    };
    // Chỉ init khi bước địa chỉ active — tránh map 0px khi panel ẩn
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, token]);

  useEffect(() => {
    if (!active || !mapRef.current) return;
    mapRef.current.resize();
  }, [active]);

  // Đổi nền bản đồ (ghim là phần tử DOM nên giữ nguyên sau setStyle)
  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map || appliedStyleRef.current === basemap) return;
    appliedStyleRef.current = basemap;
    map.setStyle((BASEMAPS.find((b) => b.id === basemap) ?? BASEMAPS[0]).style);
  }, [basemap, mapReady]);

  // Kéo giãn khung → bản đồ vẽ lại theo kích thước mới
  useEffect(() => {
    if (mapHeight == null) return;
    mapRef.current?.resize();
  }, [mapHeight]);

  const currentFrameHeight = () => mapFrameRef.current?.getBoundingClientRect().height ?? 384;
  const clampHeight = (h: number) => Math.min(MAP_MAX_HEIGHT, Math.max(MAP_MIN_HEIGHT, Math.round(h)));

  useEffect(() => {
    if (!mapReady || !markerRef.current || !coordsValid) return;
    markerRef.current.setLngLat([lng, lat]);
  }, [lat, lng, coordsValid, mapReady]);

  // Đường thuộc phường đang chọn và cắt khung bản đồ hiện tại
  useEffect(() => {
    if (!filterByView || !viewBbox || !wardId) {
      setStreetsInView(null);
      return;
    }
    let cancelled = false;
    setStreetsInViewLoading(true);
    void getDistinctRoadNamesByWardAction(wardId, 'active', viewBbox).then((names) => {
      if (cancelled) return;
      setStreetsInView(names);
      setStreetsInViewLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [filterByView, viewBbox, wardId]);

  useEffect(
    () => () => {
      if (viewTimerRef.current) clearTimeout(viewTimerRef.current);
    },
    [],
  );

  // Danh sách hiển thị: chỉ đường trong khung; luôn giữ đường đang chọn để ô chọn không bị trống
  const visibleStreetNames = useMemo(() => {
    if (!filterByView || streetsInView == null) return streetNames;
    const inView = new Set(streetsInView);
    return streetNames.filter((n) => inView.has(n) || n === streetSelect);
  }, [filterByView, streetsInView, streetNames, streetSelect]);

  const commitCoordText = (raw: string) => {
    const parsed = parseCoordPair(raw);
    if (!parsed) {
      setCoordError('Không đọc được tọa độ. Thử dạng: 10.0452, 105.7469');
      return;
    }
    applyCoords(parsed.lat, parsed.lng);
    if (mapRef.current) {
      mapRef.current.flyTo({ center: [parsed.lng, parsed.lat], zoom: 15 });
    }
  };

  return (
    <fieldset className={compact ? 'space-y-3' : 'space-y-3.5'}>
      <legend className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-500">
        Địa chỉ · TP. {CAN_THO_PROVINCE_NAME}
      </legend>

      <input type="hidden" name="province" value={CAN_THO_PROVINCE_NAME} />
      <input type="hidden" name="provinceId" value={CAN_THO_PROVINCE_ID} />
      <input type="hidden" name="district" value={CAN_THO_PROVINCE_NAME} />
      <input type="hidden" name="ward" value={selectedWard?.name ?? ''} />
      <input type="hidden" name="wardFullName" value={selectedWard?.fullName ?? ''} />
      <input type="hidden" name="roadNameId" value={roadNameId} />
      <input type="hidden" name="street" value={resolvedStreet} />
      <input type="hidden" name="address" value={composedAddress} />
      <input type="hidden" name="locationMismatch" value={mismatchDetail ? '1' : '0'} />
      <input
        type="hidden"
        name="locationMismatchDetail"
        value={mismatchDetail ? JSON.stringify(mismatchDetail) : ''}
      />

      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_5.5rem_7.5rem_minmax(0,1.5fr)]">
        <label className={labelClass}>
          <span className={formLabelTextCls}>
            Phường / Xã *{' '}
            <span className="font-normal text-slate-400">
              {wardsLoading ? '…' : wards.length}
            </span>
          </span>
          <select
            name="wardId"
            required
            value={wardId}
            onChange={(e) => {
              preferredStreetRef.current = '';
              forceStreetOtherRef.current = false;
              setRoadNameId('');
              const nextId = e.target.value;
              selectionFocusingRef.current = true;
              setMismatchDetail(null);
              setWardId(nextId);
              void focusMapOnWard(nextId);
            }}
            className={inputClass}
            disabled={wardsLoading && wards.length === 0}
          >
            {wards.map((w) => (
              <option key={w.id} value={w.id}>
                {w.fullName}
              </option>
            ))}
          </select>
        </label>

        <label className={labelClass}>
          <span className={formLabelTextCls}>Số nhà</span>
          <input
            name="houseNumber"
            value={houseNumber}
            onChange={(e) => setHouseNumber(e.target.value)}
            placeholder="12A"
            className={inputClass}
            autoComplete="off"
          />
        </label>

        {/* Nhiều phòng cùng địa chỉ: mã phòng giúp hệ thống không nhầm là đăng lại tin cũ */}
        <label className={labelClass}>
          <span className={formLabelTextCls}>Mã phòng</span>
          <input
            name="roomCode"
            defaultValue={initial?.roomCode || ''}
            placeholder="P302 (nếu có)"
            maxLength={50}
            className={inputClass}
            autoComplete="off"
            title="Nhập khi bạn đăng nhiều phòng trong cùng một căn nhà / dãy trọ"
          />
        </label>

        <label className={labelClass}>
          <span className={formLabelTextCls}>
            Tên đường *{' '}
            <span className="font-normal text-slate-400">
              {streetsLoading
                ? '…'
                : filterByView && streetsInView != null
                  ? `${visibleStreetNames.length}/${streetNames.length}`
                  : streetNames.length || '0'}
            </span>
          </span>
          <select
            name="streetSelect"
            required
            value={streetSelect}
            onChange={(e) => {
              const next = e.target.value;
              selectionFocusingRef.current = true;
              setMismatchDetail(null);
              setStreetSelect(next);
              if (next !== STREET_OTHER_VALUE) {
                void focusMapOnStreet(wardId, next);
              } else {
                setRoadNameId('');
                selectionFocusingRef.current = false;
              }
            }}
            className={inputClass}
            disabled={streetsLoading}
          >
            {visibleStreetNames.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
            <option value={STREET_OTHER_VALUE}>Khác…</option>
          </select>
        </label>
      </div>

      {streetSelect === STREET_OTHER_VALUE ? (
        <label className={labelClass}>
          <span className={formLabelTextCls}>Nhập tên đường *</span>
          <input
            name="streetCustom"
            required
            value={streetCustom}
            onChange={(e) => {
              setStreetCustom(e.target.value);
              setRoadNameId('');
            }}
            placeholder="Tên đường"
            className={inputClass}
            autoComplete="off"
          />
        </label>
      ) : null}

      {token ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
          <label className="inline-flex cursor-pointer items-center gap-1.5">
            <input
              type="checkbox"
              checked={filterByView}
              onChange={(e) => setFilterByView(e.target.checked)}
              className="accent-teal-700"
            />
            Chỉ hiện đường trong khung bản đồ
          </label>
          {filterByView && streetsInView != null ? (
            <span className="text-slate-500">
              {streetsInViewLoading
                ? 'Đang lọc…'
                : streetsInView.length > 0
                  ? `${streetsInView.length} đường trong khung — kéo / zoom bản đồ để đổi danh sách.`
                  : 'Không có đường nào trong khung — zoom ra hoặc bỏ lọc.'}
            </span>
          ) : null}
        </div>
      ) : null}

      <p className="truncate rounded-lg border border-slate-100 bg-slate-50 px-3 py-1.5 text-xs text-slate-600">
        <span className="font-medium text-slate-700">Địa chỉ: </span>
        {composedAddress || '—'}
      </p>

      <div className="space-y-2">
        <label className={labelClass}>
          <span className={formLabelTextCls}>Tọa độ (lat, lng) *</span>
          <input type="hidden" name="lat" value={lat} />
          <input type="hidden" name="lng" value={lng} />
          <input
            type="text"
            value={coordText}
            onChange={(e) => {
              setCoordText(e.target.value);
              setCoordError(null);
            }}
            onBlur={() => commitCoordText(coordText)}
            onPaste={(e) => {
              const pasted = e.clipboardData.getData('text');
              if (!pasted) return;
              e.preventDefault();
              setCoordText(pasted.trim());
              commitCoordText(pasted);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commitCoordText(coordText);
              }
            }}
            placeholder="10.0452, 105.7469"
            className={inputClass}
            autoComplete="off"
          />
        </label>
        {coordError ? <p className="text-xs text-rose-600">{coordError}</p> : null}
        {locationHint ? (
          <p className="text-xs text-slate-500">{locationHint}</p>
        ) : null}

        {/* compact (form đăng tin, trong thẻ p-3.5 / sm:p-4): bản đồ tràn hết bề ngang thẻ — rộng hơn để ghim vị trí */}
        <div
          className={
            compact
              ? '-mx-3.5 overflow-hidden border-y border-slate-200 sm:-mx-4'
              : 'overflow-hidden rounded-lg border border-slate-200'
          }
        >
          {token ? (
            <div ref={mapFrameRef} className="relative">
              <div
                ref={mapContainerRef}
                style={mapHeight != null ? { height: mapHeight } : undefined}
                className={
                  mapHeight != null
                    ? 'w-full bg-slate-100'
                    : compact
                      ? 'h-96 w-full bg-slate-100 lg:h-[28rem]'
                      : 'h-80 w-full bg-slate-100 sm:h-96'
                }
              />
              {/* Chọn nền: bản đồ / địa hình / vệ tinh */}
              <div
                role="radiogroup"
                aria-label="Nền bản đồ"
                className="absolute left-2 top-2 z-10 flex overflow-hidden rounded-md border border-slate-200 bg-white text-[12px] font-semibold shadow-sm"
              >
                {BASEMAPS.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    role="radio"
                    aria-checked={basemap === b.id}
                    onClick={() => setBasemap(b.id)}
                    className={`px-2.5 py-1 transition ${
                      basemap === b.id ? 'bg-teal-700 text-white' : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
              {/* Nắm kéo mép dưới để thay đổi chiều cao khung; nhấp đúp để về mặc định */}
              <div
                role="separator"
                aria-orientation="horizontal"
                aria-label="Kéo để thay đổi chiều cao bản đồ"
                aria-valuemin={MAP_MIN_HEIGHT}
                aria-valuemax={MAP_MAX_HEIGHT}
                aria-valuenow={mapHeight ?? undefined}
                tabIndex={0}
                title="Kéo để thay đổi chiều cao · nhấp đúp để đặt lại"
                className="group absolute inset-x-0 bottom-0 z-10 flex h-8 cursor-ns-resize touch-none items-end justify-center pb-1.5 focus:outline-none"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  resizeDragRef.current = { startY: e.clientY, startH: currentFrameHeight() };
                }}
                onPointerMove={(e) => {
                  const d = resizeDragRef.current;
                  if (d) setMapHeight(clampHeight(d.startH + (e.clientY - d.startY)));
                }}
                onPointerUp={() => {
                  resizeDragRef.current = null;
                }}
                onPointerCancel={() => {
                  resizeDragRef.current = null;
                }}
                onDoubleClick={() => setMapHeight(null)}
                onKeyDown={(e) => {
                  if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
                  e.preventDefault();
                  setMapHeight(clampHeight(currentFrameHeight() + (e.key === 'ArrowDown' ? 40 : -40)));
                }}
              >
                <span className="flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 py-1 text-[11px] font-semibold text-slate-700 shadow-md transition group-hover:border-teal-600 group-hover:text-teal-700 group-focus-visible:ring-2 group-focus-visible:ring-teal-600">
                  <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M8 2v12M5 5l3-3 3 3M5 11l3 3 3-3" />
                  </svg>
                  Kéo để đổi chiều cao
                </span>
              </div>
            </div>
          ) : (
            <div className="flex h-32 items-center justify-center bg-slate-100 px-3 text-center text-xs text-slate-500">
              Thiếu NEXT_PUBLIC_MAPBOX_TOKEN — nhập tọa độ thủ công.
            </div>
          )}
        </div>
      </div>
    </fieldset>
  );
}
