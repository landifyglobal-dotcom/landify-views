"use client";

import { useEffect, useRef, useState } from "react";
import type { Map as MapboxMap, Marker } from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { PlanningModal } from "@/components/admin/PlanningModal";
import { formatCoordinates } from "@/lib/planning-articles";

type LatLng = { lat: number; lng: number };

/** Chọn toạ độ trên bản đồ vệ tinh: bấm để ghim, kéo ghim để chỉnh, rồi "Dùng toạ độ này". */
export function CoordinatePickerModal({
  initial,
  center,
  onClose,
  onPick,
}: {
  initial: LatLng | null;
  /** tâm mở bản đồ khi chưa có toạ độ */
  center: LatLng;
  onClose: () => void;
  onPick: (p: LatLng) => void;
}) {
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  const box = useRef<HTMLDivElement>(null);
  const [pin, setPin] = useState<LatLng | null>(initial);
  const pinRef = useRef<(p: LatLng) => void>(() => undefined);
  pinRef.current = setPin;

  useEffect(() => {
    if (!token || !box.current) return;
    let cancelled = false;
    let map: MapboxMap | null = null;
    let marker: Marker | null = null;
    (async () => {
      const mapboxgl = (await import("mapbox-gl")).default;
      if (cancelled || !box.current) return;
      mapboxgl.accessToken = token;
      const start = initial ?? center;
      map = new mapboxgl.Map({
        container: box.current,
        style: "mapbox://styles/mapbox/satellite-streets-v12",
        center: [start.lng, start.lat],
        zoom: initial ? 17 : 12,
        attributionControl: false,
      });
      map.addControl(
        new mapboxgl.NavigationControl({ showCompass: false }),
        "top-right",
      );
      const place = (p: LatLng) => {
        if (!map) return;
        if (!marker) {
          marker = new mapboxgl.Marker({ color: "#e11d48", draggable: true })
            .setLngLat([p.lng, p.lat])
            .addTo(map);
          marker.on("dragend", () => {
            const q = marker!.getLngLat();
            pinRef.current({ lat: q.lat, lng: q.lng });
          });
        } else {
          marker.setLngLat([p.lng, p.lat]);
        }
      };
      if (initial) place(initial);
      map.on("click", (e) => {
        const p = { lat: e.lngLat.lat, lng: e.lngLat.lng };
        place(p);
        pinRef.current(p);
      });
    })();
    return () => {
      cancelled = true;
      marker?.remove();
      map?.remove();
    };
    // khởi tạo 1 lần khi mở
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  return (
    <PlanningModal title="Chọn toạ độ trên bản đồ" onClose={onClose}>
      {token ? (
        <div
          ref={box}
          className="h-[55vh] min-h-[320px] w-full overflow-hidden rounded-xl bg-slate-100"
        />
      ) : (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Thiếu cấu hình bản đồ (Mapbox token).
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-600">
          {pin ? formatCoordinates(pin) : "Bấm lên bản đồ để ghim vị trí."}
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 items-center rounded-lg px-3 text-sm font-semibold text-slate-700 hover:bg-slate-100"
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={!pin}
            onClick={() => pin && onPick(pin)}
            className="inline-flex h-9 items-center rounded-lg bg-[#115E59] px-4 text-sm font-semibold text-white hover:bg-[#0f4f4b] disabled:opacity-50"
          >
            Dùng toạ độ này
          </button>
        </div>
      </div>
    </PlanningModal>
  );
}
