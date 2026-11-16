const STORAGE_KEY = 'landify_device_id';

export function getOrCreateDeviceId(): string {
  if (typeof window === 'undefined') {
    return '';
  }
  try {
    let id = localStorage.getItem(STORAGE_KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(STORAGE_KEY, id);
    }
    return id;
  } catch {
    return crypto.randomUUID();
  }
}

export function guessBrowserName(userAgent: string): string {
  const ua = userAgent || '';
  if (ua.includes('Edg/')) return 'Microsoft Edge';
  if (ua.includes('Chrome/') && !ua.includes('Edg')) return 'Google Chrome';
  if (ua.includes('Firefox/')) return 'Firefox';
  if (ua.includes('Safari/') && !ua.includes('Chrome')) return 'Safari';
  return 'Trình duyệt web';
}

export function collectWebDevicePayload() {
  if (typeof navigator === 'undefined') {
    return {
      deviceId: '',
      tokenType: 'web',
      deviceType: 'web',
      deviceName: 'Web',
      os: '',
      userAgent: '',
      appVersion: '',
    };
  }
  const userAgent = navigator.userAgent;
  return {
    deviceId: getOrCreateDeviceId(),
    tokenType: 'web',
    deviceType: 'web',
    deviceName: guessBrowserName(userAgent),
    os: navigator.platform || '',
    userAgent,
    appVersion: '',
  };
}
