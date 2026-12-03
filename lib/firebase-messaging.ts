'use client';

import { collectWebDevicePayload } from '@/lib/device-fingerprint';
import type { FirebaseApp } from 'firebase/app';
import type { MessagePayload, Messaging } from 'firebase/messaging';

/**
 * Web Push qua Firebase Cloud Messaging.
 * - Cấu hình web là công khai (NEXT_PUBLIC_*); service worker public/firebase-messaging-sw.js giữ bản sao riêng.
 * - Token được gửi về /api/auth/register-device (gắn với tài khoản đang đăng nhập qua cookie) — notification_service
 *   dùng token này để gửi push bằng firebase-admin.
 * - Thư viện firebase chỉ được nạp động phía trình duyệt (không vào bundle server / trang không dùng).
 */

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};
const VAPID_KEY = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY || '';
const SW_URL = '/firebase-messaging-sw.js';

export type PushSupport = { ok: true } | { ok: false; reason: 'ssr' | 'unsupported' | 'insecure' | 'not-configured' };

export type PushPermission = NotificationPermission | 'unsupported';

/** Trình duyệt có dùng được Web Push không (HTTPS / localhost, có Notification + Service Worker + Push API) */
export async function getPushSupport(): Promise<PushSupport> {
  if (typeof window === 'undefined') return { ok: false, reason: 'ssr' };
  // Thiếu cấu hình web hoặc khoá VAPID → coi như chưa cấu hình (ẩn nút bật, không cho người dùng bấm rồi mới báo lỗi)
  if (
    !firebaseConfig.apiKey ||
    !firebaseConfig.projectId ||
    !firebaseConfig.messagingSenderId ||
    !firebaseConfig.appId ||
    !VAPID_KEY
  ) {
    if (process.env.NODE_ENV !== 'production' && !VAPID_KEY) {
      console.warn(
        '[firebase-messaging] Thiếu NEXT_PUBLIC_FIREBASE_VAPID_KEY trong .env — Firebase Console → Project settings → Cloud Messaging → Web Push certificates.',
      );
    }
    return { ok: false, reason: 'not-configured' };
  }
  if (!window.isSecureContext) return { ok: false, reason: 'insecure' };
  if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
    return { ok: false, reason: 'unsupported' };
  }
  const { isSupported } = await import('firebase/messaging');
  return (await isSupported().catch(() => false)) ? { ok: true } : { ok: false, reason: 'unsupported' };
}

export function currentPushPermission(): PushPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

let messagingPromise: Promise<Messaging> | null = null;

async function getMessagingInstance(): Promise<Messaging> {
  if (!messagingPromise) {
    messagingPromise = (async () => {
      const [{ initializeApp, getApps }, { getMessaging }] = await Promise.all([
        import('firebase/app'),
        import('firebase/messaging'),
      ]);
      const app: FirebaseApp = getApps()[0] ?? initializeApp(firebaseConfig);
      return getMessaging(app);
    })();
  }
  return messagingPromise;
}

async function registerServiceWorker() {
  // Dùng lại bản đã đăng ký nếu ĐÚNG là firebase-messaging-sw.js (getRegistration tìm theo scope, không theo file —
  // một service worker khác ở scope "/" sẽ nhận push mà không hiện thông báo); scope gốc để nhận push cho toàn site
  const existing = await navigator.serviceWorker.getRegistration('/');
  const script = (existing?.active ?? existing?.waiting ?? existing?.installing)?.scriptURL;
  if (existing && script && new URL(script).pathname === SW_URL) return existing;
  return navigator.serviceWorker.register(SW_URL, { scope: '/' });
}

/** Gửi token về backend, gắn với thiết bị (deviceId) + tài khoản đang đăng nhập */
async function saveTokenToServer(token: string) {
  const device = collectWebDevicePayload();
  if (!device.deviceId) return false;
  const res = await fetch('/api/auth/register-device', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...device, deviceToken: token, tokenType: 'fcm' }),
  });
  return res.ok;
}

export type EnablePushResult = { ok: true; token: string } | { ok: false; error: string; permission?: PushPermission };

/**
 * Xin quyền thông báo → lấy FCM token → lưu về backend.
 * Phải gọi từ thao tác của người dùng (bấm nút) để trình duyệt không chặn hộp xin quyền.
 */
export async function enablePushNotifications(): Promise<EnablePushResult> {
  const support = await getPushSupport();
  if (!support.ok) {
    const error =
      support.reason === 'not-configured'
        ? 'Hệ thống chưa cấu hình Firebase cho trình duyệt.'
        : support.reason === 'insecure'
          ? 'Thông báo đẩy chỉ hoạt động trên HTTPS (hoặc localhost).'
          : 'Trình duyệt này không hỗ trợ thông báo đẩy.';
    return { ok: false, error };
  }
  if (!VAPID_KEY)
    return { ok: false, error: 'Thiếu khoá VAPID (NEXT_PUBLIC_FIREBASE_VAPID_KEY) — liên hệ quản trị viên.' };

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return {
      ok: false,
      permission,
      error:
        permission === 'denied'
          ? 'Bạn đã chặn thông báo cho trang này. Mở cài đặt trang của trình duyệt (biểu tượng ổ khoá cạnh địa chỉ) để cho phép lại.'
          : 'Bạn chưa cho phép nhận thông báo.',
    };
  }
  return syncPushToken();
}

/**
 * Lấy token hiện tại (đã có quyền) và lưu về backend — gọi lại mỗi lần mở dashboard vì FCM có thể đổi token.
 */
export async function syncPushToken(): Promise<EnablePushResult> {
  try {
    if (currentPushPermission() !== 'granted') return { ok: false, error: 'Chưa cho phép thông báo.' };
    if (!VAPID_KEY) return { ok: false, error: 'Thiếu khoá VAPID.' };
    const [{ getToken }, messaging, registration] = await Promise.all([
      import('firebase/messaging'),
      getMessagingInstance(),
      registerServiceWorker(),
    ]);
    const token = await getToken(messaging, { vapidKey: VAPID_KEY, serviceWorkerRegistration: registration });
    if (!token) return { ok: false, error: 'Không lấy được mã thiết bị từ Firebase.' };
    const saved = await saveTokenToServer(token);
    return saved ? { ok: true, token } : { ok: false, error: 'Không lưu được thiết bị — vui lòng đăng nhập lại.' };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Bật thông báo thất bại.' };
  }
}

/** Nhận push khi đang mở trang (foreground) — trình duyệt không tự hiện thông báo trong trường hợp này */
export async function listenForegroundMessages(onPayload: (payload: MessagePayload) => void): Promise<() => void> {
  const support = await getPushSupport();
  if (!support.ok) return () => undefined;
  const [{ onMessage }, messaging] = await Promise.all([import('firebase/messaging'), getMessagingInstance()]);
  return onMessage(messaging, onPayload);
}

export type PushDiagnostics = {
  permission: PushPermission;
  /** Service worker đang dùng cho push (scope + file) */
  swScope: string | null;
  swScript: string | null;
  swState: string | null;
  /** Đúng file firebase-messaging-sw.js chưa */
  swIsFirebase: boolean;
  /** 12 ký tự đầu token FCM của trình duyệt này (so với log backend) */
  tokenPrefix: string | null;
  error: string | null;
};

/** Thu thập trạng thái push của trình duyệt này để tìm nguyên nhân "gửi được nhưng không thấy" */
export async function getPushDiagnostics(): Promise<PushDiagnostics> {
  const out: PushDiagnostics = {
    permission: currentPushPermission(),
    swScope: null,
    swScript: null,
    swState: null,
    swIsFirebase: false,
    tokenPrefix: null,
    error: null,
  };
  try {
    if (!('serviceWorker' in navigator)) return { ...out, error: 'Trình duyệt không hỗ trợ Service Worker.' };
    const reg = await navigator.serviceWorker.getRegistration('/');
    const sw = reg?.active ?? reg?.waiting ?? reg?.installing ?? null;
    out.swScope = reg?.scope ?? null;
    out.swScript = sw?.scriptURL ?? null;
    out.swState = sw?.state ?? null;
    out.swIsFirebase = !!sw?.scriptURL && new URL(sw.scriptURL).pathname === SW_URL;
    if (out.permission === 'granted' && VAPID_KEY && reg) {
      const [{ getToken }, messaging] = await Promise.all([import('firebase/messaging'), getMessagingInstance()]);
      const token = await getToken(messaging, { vapidKey: VAPID_KEY, serviceWorkerRegistration: reg });
      out.tokenPrefix = token ? token.slice(0, 12) : null;
    }
  } catch (e) {
    out.error = e instanceof Error ? e.message : 'Không đọc được trạng thái.';
  }
  return out;
}

/**
 * Hiện 1 thông báo hệ điều hành NGAY trên máy này (không qua FCM) — nếu không thấy thì hệ điều hành / trình duyệt
 * đang chặn hiển thị (macOS: Cài đặt hệ thống › Thông báo, chế độ Tập trung / Không làm phiền…).
 */
export async function showLocalTestNotification(): Promise<{ ok: boolean; error?: string }> {
  try {
    if (currentPushPermission() !== 'granted')
      return { ok: false, error: 'Chưa cho phép thông báo trên trình duyệt này.' };
    const reg = (await navigator.serviceWorker.getRegistration('/')) ?? (await registerServiceWorker());
    await reg.showNotification('LANDIFY — kiểm tra hiển thị', {
      body: 'Nếu bạn thấy thông báo này, máy của bạn hiển thị được thông báo của LANDIFY.',
      icon: '/favicon.ico',
      tag: 'landify-local-test',
      data: { deeplink: '/dashboard/settings?tab=notifications' },
    });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Không hiện được thông báo.' };
  }
}
