// public/firebase-messaging-sw.js — Firebase Cloud Messaging (Web Push)
// Phiên bản phải cùng major với package `firebase` của frontend (10.x).

// Bấm vào thông báo → mở / chuyển tới trang deeplink (cùng site).
// Đăng ký TRƯỚC importScripts để chạy trước handler mặc định của Firebase SDK.
self.addEventListener('notificationclick', (event) => {
  const data = event.notification?.data || {};
  // Thông báo do FCM tự hiện: payload nằm ở data.FCM_MSG.data; thông báo tự hiện bằng showNotification: data.deeplink
  const raw = data.FCM_MSG?.data?.deeplink || data.deeplink || '/dashboard/notifications';
  let target;
  try {
    const url = new URL(raw, self.location.origin);
    target = url.origin === self.location.origin ? url.href : new URL('/dashboard/notifications', self.location.origin).href;
  } catch {
    target = new URL('/dashboard/notifications', self.location.origin).href;
  }
  event.notification.close();
  event.stopImmediatePropagation();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => {
      const same = wins.find((w) => w.url === target);
      if (same) return same.focus();
      const anyWin = wins.find((w) => new URL(w.url).origin === self.location.origin);
      if (anyWin && 'navigate' in anyWin) return anyWin.navigate(target).then((w) => w && w.focus());
      return self.clients.openWindow(target);
    }),
  );
});

importScripts('https://www.gstatic.com/firebasejs/10.13.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.13.2/firebase-messaging-compat.js');

// Service Worker không đọc được .env → cấu hình web (công khai) điền trực tiếp, khớp NEXT_PUBLIC_FIREBASE_* của frontend
firebase.initializeApp({
  apiKey: 'AIzaSyAk6cDCWLGX0uZ1LTUJ-kIrVVzwl51x3Xk',
  authDomain: 'landify-tindang.firebaseapp.com',
  projectId: 'landify-tindang',
  storageBucket: 'landify-tindang.firebasestorage.app',
  messagingSenderId: '359137596217',
  appId: '1:359137596217:web:6e28267452fe2e862bcee8',
});

const messaging = firebase.messaging();

// Chạy nền (tab đóng / không focus):
// - Tin có trường `notification` (backend hiện gửi kiểu này) → trình duyệt / Firebase SDK TỰ hiện thông báo,
//   không gọi showNotification nữa để tránh hiện trùng 2 thông báo.
// - Tin chỉ có `data` → tự dựng thông báo từ data.
messaging.onBackgroundMessage((payload) => {
  if (payload.notification) return;
  const data = payload.data || {};
  self.registration.showNotification(data.title || 'Thông báo mới', {
    body: data.body || '',
    icon: '/assets/png/icon-tile-192.png',
    data: { deeplink: data.deeplink || '' },
  });
});
