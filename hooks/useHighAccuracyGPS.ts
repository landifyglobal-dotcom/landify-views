'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export type GpsReading = {
  lat: number;
  lng: number;
  accuracy: number;
  altitude: number | null;
  speed: number | null;
  heading: number | null;
  /** Thời điểm thiết bị lấy toạ độ (Unix ms) */
  timestamp: number;
};

export type GpsState = {
  reading: GpsReading | null;
  error: string | null;
  /** Trình duyệt không có Geolocation hoặc trang không chạy HTTPS */
  unsupported: boolean;
  watching: boolean;
};

const OPTIONS: PositionOptions = { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 };

function messageOf(err: GeolocationPositionError): string {
  if (err.code === err.PERMISSION_DENIED) {
    return 'Bạn đã chặn quyền vị trí. Hãy cho phép Landify truy cập vị trí trong cài đặt trình duyệt rồi thử lại.';
  }
  if (err.code === err.POSITION_UNAVAILABLE) return 'Không lấy được vị trí — hãy bật GPS / Dịch vụ định vị của máy.';
  if (err.code === err.TIMEOUT) return 'Lấy vị trí quá lâu — hãy ra gần cửa sổ / ban công rồi thử lại.';
  return 'Không lấy được vị trí.';
}

function toReading(p: GeolocationPosition): GpsReading {
  const c = p.coords;
  return {
    // Giữ nguyên số trình duyệt trả — server dùng số chữ số thập phân để phát hiện giả lập
    lat: c.latitude,
    lng: c.longitude,
    accuracy: c.accuracy,
    altitude: c.altitude ?? null,
    speed: c.speed ?? null,
    heading: c.heading ?? null,
    timestamp: p.timestamp || Date.now(),
  };
}

/**
 * GPS độ chính xác cao: getCurrentPosition({ enableHighAccuracy, timeout 15s, maximumAge 0 }) cho lần đầu,
 * sau đó watchPosition để toạ độ luôn mới trong lúc người dùng chụp ảnh (server từ chối toạ độ > 60 giây).
 * Giữ bản đọc có sai số nhỏ nhất trong 20 giây gần nhất — GPS thường tốt dần sau vài giây.
 */
export function useHighAccuracyGPS(enabled: boolean) {
  const [state, setState] = useState<GpsState>({ reading: null, error: null, unsupported: false, watching: false });
  const watchId = useRef<number | null>(null);

  const accept = useCallback((p: GeolocationPosition) => {
    const next = toReading(p);
    setState((s) => {
      const prev = s.reading;
      const keepPrev = prev && next.timestamp - prev.timestamp < 20_000 && prev.accuracy < next.accuracy;
      return { ...s, reading: keepPrev ? prev : next, error: null };
    });
  }, []);

  const stop = useCallback(() => {
    if (watchId.current != null && typeof navigator !== 'undefined') navigator.geolocation?.clearWatch(watchId.current);
    watchId.current = null;
    setState((s) => ({ ...s, watching: false }));
  }, []);

  const start = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation || (typeof window !== 'undefined' && !window.isSecureContext)) {
      setState((s) => ({ ...s, unsupported: true, error: 'Trình duyệt không hỗ trợ định vị (cần mở trang bằng HTTPS).' }));
      return;
    }
    stop();
    setState((s) => ({ ...s, reading: null, error: null, unsupported: false, watching: true }));
    navigator.geolocation.getCurrentPosition(accept, (e) => setState((s) => ({ ...s, error: messageOf(e) })), OPTIONS);
    watchId.current = navigator.geolocation.watchPosition(
      accept,
      (e) => setState((s) => (s.reading ? s : { ...s, error: messageOf(e) })),
      OPTIONS,
    );
  }, [accept, stop]);

  /**
   * Lấy 1 toạ độ mới ngay (dùng lúc bấm gửi nếu bản đang giữ đã cũ — vài trình duyệt chỉ gọi watchPosition
   * khi vị trí thay đổi, toạ độ đứng yên có thể quá 60 giây).
   */
  const refresh = useCallback(
    () =>
      new Promise<GpsReading>((resolve, reject) => {
        if (typeof navigator === 'undefined' || !navigator.geolocation) {
          reject(new Error('Trình duyệt không hỗ trợ định vị.'));
          return;
        }
        navigator.geolocation.getCurrentPosition(
          (p) => {
            const r = toReading(p);
            setState((s) => ({ ...s, reading: r, error: null }));
            resolve(r);
          },
          (e) => reject(new Error(messageOf(e))),
          OPTIONS,
        );
      }),
    [],
  );

  useEffect(() => {
    if (enabled) start();
    else stop();
    return stop;
  }, [enabled, start, stop]);

  return { ...state, restart: start, stop, refresh };
}
