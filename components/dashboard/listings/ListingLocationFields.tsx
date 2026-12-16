'use client';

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

const inputClass =
  'h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-100';
const labelClass = 'block space-y-1.5 text-sm';

type WardOption = { id: string; name: string; fullName: string };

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

function createPinElement(): HTMLDivElement {
  const el = document.createElement('div');
  el.style.cssText = [
    'width: 28px',
    'height: 28px',
    'border-radius: 9999px 9999px 9999px 4px',
    'transform: rotate(-45deg)',
    'background: #0F766E',
    'border: 2px solid #fff',
    'box-shadow: 0 2px 10px rgba(15,23,42,0.35)',
  ].join(';');
  return el;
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
  const [locating, setLocating] = useState(false);
  /** Độ chính xác (m) của lần định vị gần nhất; xoá khi người dùng tự đổi vị trí ghim */
  const [accuracyM, setAccuracyM] = useState<number | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [locationHint, setLocationHint] = useState<string | null>(null);
  const [mismatchDetail, setMismatchDetail] = useState<LocationMismatchDetail | null>(null);
  const [focusTick, setFocusTick] = useState(0);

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
    (nextLat: number, nextLng: number, opts?: { resolveAddress?: boolean; accuracyM?: number }) => {
      const roundedLat = Number(nextLat.toFixed(7));
      const roundedLng = Number(nextLng.toFixed(7));
      setLat(roundedLat);
      setLng(roundedLng);
      setCoordText(`${roundedLat}, ${roundedLng}`);
      setCoordError(null);
      setAccuracyM(opts?.accuracyM ?? null);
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
      const map = new mapboxgl.Map({
        container: mapContainerRef.current,
        style: 'mapbox://styles/mapbox/streets-v12',
        center: [CAN_THO_MAP_CENTER.lng, CAN_THO_MAP_CENTER.lat],
        zoom: CAN_THO_MAP_CENTER.zoom,
        attributionControl: false,
        maxBounds: CAN_THO_MAP_MAX_BOUNDS,
        minZoom: CAN_THO_MAP_MIN_ZOOM,
      });
      map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'top-right');
      map.addControl(new mapboxgl.AttributionControl({ compact: true }), 'bottom-left');

      const marker = new mapboxgl.Marker({
        element: createPinElement(),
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

      map.on('load', () => {
        map.resize();
        setMapReady(true);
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

  useEffect(() => {
    if (!mapReady || !markerRef.current || !coordsValid) return;
    markerRef.current.setLngLat([lng, lat]);
  }, [lat, lng, coordsValid, mapReady]);

  /** Lấy toạ độ hiện tại của thiết bị → đặt ghim, zoom và nhận diện phường / đường */
  const locateMe = () => {
    if (locating) return;
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setCoordError('Trình duyệt này không hỗ trợ định vị.');
      return;
    }
    if (!window.isSecureContext) {
      setCoordError('Định vị chỉ hoạt động trên HTTPS hoặc localhost.');
      return;
    }
    setLocating(true);
    setCoordError(null);
    setLocationHint('Đang lấy vị trí hiện tại…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const { latitude, longitude, accuracy } = pos.coords;
        const [[west, south], [east, north]] = CAN_THO_MAP_MAX_BOUNDS;
        if (longitude < west || longitude > east || latitude < south || latitude > north) {
          setLocationHint(null);
          setCoordError(
            'Vị trí hiện tại của bạn nằm ngoài khu vực Cần Thơ. Hãy chọn trên bản đồ hoặc nhập tọa độ.',
          );
          return;
        }
        applyCoords(latitude, longitude, { accuracyM: Number.isFinite(accuracy) ? accuracy : undefined });
        const map = mapRef.current;
        if (map) {
          map.flyTo({ center: [longitude, latitude], zoom: Math.max(map.getZoom(), 16), essential: true });
        }
      },
      (err) => {
        setLocating(false);
        setLocationHint(null);
        setCoordError(
          err.code === 1
            ? 'Bạn đã chặn quyền truy cập vị trí. Bấm biểu tượng ổ khóa cạnh thanh địa chỉ → Vị trí → Cho phép, rồi thử lại.'
            : err.code === 3
              ? 'Hết thời gian chờ lấy vị trí. Hãy thử lại (nên bật GPS hoặc Wi-Fi).'
              : 'Không xác định được vị trí hiện tại (thiếu tín hiệu GPS hoặc mạng).',
        );
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  };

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

      <div className="grid gap-3 sm:grid-cols-[minmax(0,1.2fr)_5.5rem_minmax(0,1.4fr)]">
        <label className={labelClass}>
          <span className="font-medium text-slate-700">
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
          <span className="font-medium text-slate-700">Số nhà</span>
          <input
            name="houseNumber"
            value={houseNumber}
            onChange={(e) => setHouseNumber(e.target.value)}
            placeholder="12A"
            className={inputClass}
            autoComplete="off"
          />
        </label>

        <label className={labelClass}>
          <span className="font-medium text-slate-700">
            Tên đường *{' '}
            <span className="font-normal text-slate-400">
              {streetsLoading ? '…' : streetNames.length || '0'}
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
            {streetNames.map((s) => (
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
          <span className="font-medium text-slate-700">Nhập tên đường *</span>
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

      <p className="truncate rounded-lg border border-slate-100 bg-slate-50 px-3 py-1.5 text-xs text-slate-600">
        <span className="font-medium text-slate-700">Địa chỉ: </span>
        {composedAddress || '—'}
      </p>

      <div className="space-y-2">
        <div className="flex items-end gap-2">
          <label className={`${labelClass} min-w-0 flex-1`}>
            <span className="font-medium text-slate-700">Tọa độ (lat, lng) *</span>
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
          <button
            type="button"
            onClick={locateMe}
            disabled={locating}
            title="Dùng vị trí hiện tại của thiết bị"
            className="inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-teal-700 bg-white px-3 text-sm font-semibold text-teal-800 transition hover:bg-teal-50 disabled:cursor-wait disabled:opacity-60"
          >
            <span aria-hidden>📍</span>
            {locating ? 'Đang lấy…' : 'Vị trí hiện tại'}
          </button>
        </div>
        {coordError ? <p className="text-xs text-rose-600">{coordError}</p> : null}
        {locationHint ? (
          <p className="text-xs text-slate-500">{locationHint}</p>
        ) : null}
        {accuracyM !== null ? (
          <p className={accuracyM > 100 ? 'text-xs font-medium text-amber-700' : 'text-xs text-slate-500'}>
            Độ chính xác định vị ≈ {Math.round(accuracyM)} m
            {accuracyM > 100 ? ' — khá thấp, hãy kéo ghim trên bản đồ để chỉnh lại cho đúng.' : '.'}
          </p>
        ) : null}

        <div className="overflow-hidden rounded-lg border border-slate-200">
          {token ? (
            <div
              ref={mapContainerRef}
              className={compact ? 'h-56 w-full bg-slate-100' : 'h-64 w-full bg-slate-100 sm:h-72'}
            />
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
