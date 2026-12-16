'use client';

/**
 * Âm thanh thông báo trong trang — tổng hợp bằng Web Audio (không cần file âm thanh, không vướng bản quyền).
 * - Trình duyệt chỉ cho phát âm thanh sau khi người dùng đã tương tác với trang (bấm / gõ phím):
 *   `armNotificationSound()` gắn 1 lần để "mở khoá" AudioContext ở lần tương tác đầu.
 * - Tuỳ chọn bật / tắt lưu theo trình duyệt (localStorage) — mặc định bật.
 * - Thông báo hệ điều hành (tab ẩn / đóng) dùng âm thanh mặc định của máy, web không đổi được.
 */

export type NotificationSoundKind = 'default' | 'urgent';

const PREF_KEY = 'landify_notify_sound';
const EVENT = 'landify:notify-sound-pref';
/** Không phát dồn khi nhiều thông báo đến cùng lúc */
const MIN_GAP_MS = 1500;

let ctx: AudioContext | null = null;
let armed = false;
let lastPlayedAt = 0;

export function isNotificationSoundEnabled(): boolean {
  try {
    return localStorage.getItem(PREF_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setNotificationSoundEnabled(on: boolean) {
  try {
    localStorage.setItem(PREF_KEY, on ? 'on' : 'off');
  } catch {
    // localStorage bị chặn — chỉ áp dụng trong phiên
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: on }));
}

/** Nghe thay đổi tuỳ chọn (từ trang cài đặt / tab khác) */
export function onNotificationSoundPrefChange(cb: (on: boolean) => void) {
  const local = (e: Event) => cb(Boolean((e as CustomEvent<boolean>).detail));
  const storage = (e: StorageEvent) => {
    if (e.key === PREF_KEY) cb(e.newValue !== 'off');
  };
  window.addEventListener(EVENT, local);
  window.addEventListener('storage', storage);
  return () => {
    window.removeEventListener(EVENT, local);
    window.removeEventListener('storage', storage);
  };
}

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (ctx) return ctx;
  const Ctor =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    ctx = new Ctor();
  } catch {
    ctx = null;
  }
  return ctx;
}

/** Gắn 1 lần: lần bấm / gõ phím đầu tiên trên trang sẽ mở khoá âm thanh */
export function armNotificationSound() {
  if (armed || typeof window === 'undefined') return;
  armed = true;
  const unlock = () => {
    const c = getContext();
    if (c && c.state === 'suspended') void c.resume().catch(() => undefined);
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock);
}

/** 1 nốt: sóng sine, lên nhanh – tắt dần (nghe như chuông nhẹ) */
function tone(c: AudioContext, freq: number, start: number, duration: number, peak: number) {
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peak, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain).connect(c.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

/**
 * Phát âm thanh thông báo.
 * - default: chuông 2 nốt nhẹ.
 * - urgent ("⚡ Gửi ngay"): 3 tiếng ngắn, cao hơn — dễ nhận ra.
 * @param force bỏ qua tuỳ chọn tắt (nút "Nghe thử")
 * @returns false nếu không phát được (đã tắt / trình duyệt chưa cho phép vì chưa tương tác)
 */
export async function playNotificationSound(kind: NotificationSoundKind = 'default', force = false): Promise<boolean> {
  if (!force && !isNotificationSoundEnabled()) return false;
  const now = Date.now();
  if (!force && now - lastPlayedAt < MIN_GAP_MS) return false;
  const c = getContext();
  if (!c) return false;
  if (c.state === 'suspended') {
    // Chưa tương tác với trang: resume() treo tới lần bấm đầu → chỉ chờ ngắn rồi bỏ (không phát muộn, không giữ chân bên gọi)
    await Promise.race([c.resume().catch(() => undefined), new Promise((r) => window.setTimeout(r, 300))]);
  }
  if (c.state !== 'running') return false;
  lastPlayedAt = now;
  const t = c.currentTime + 0.01;
  if (kind === 'urgent') {
    tone(c, 1046.5, t, 0.16, 0.22); // C6
    tone(c, 1046.5, t + 0.2, 0.16, 0.22);
    tone(c, 1318.5, t + 0.4, 0.3, 0.24); // E6
  } else {
    tone(c, 880, t, 0.35, 0.16); // A5
    tone(c, 1318.5, t + 0.13, 0.5, 0.14); // E6
  }
  return true;
}
