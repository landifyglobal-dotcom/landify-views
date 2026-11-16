'use client';

import { collectWebDevicePayload, getOrCreateDeviceId, guessBrowserName } from '@/lib/device-fingerprint';
import { useEffect, useRef } from 'react';

/**
 * Điền các input ẩn phục vụ đăng ký thiết bị sau đăng nhập (server action đọc FormData).
 */
export function DeviceFingerprintFields() {
  const deviceIdRef = useRef<HTMLInputElement>(null);
  const userAgentRef = useRef<HTMLInputElement>(null);
  const platformRef = useRef<HTMLInputElement>(null);
  const deviceNameRef = useRef<HTMLInputElement>(null);
  const tokenTypeRef = useRef<HTMLInputElement>(null);
  const deviceTokenRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (typeof navigator === 'undefined') return;
    const ua = navigator.userAgent;
    if (deviceIdRef.current) deviceIdRef.current.value = getOrCreateDeviceId();
    if (userAgentRef.current) userAgentRef.current.value = ua;
    if (platformRef.current) platformRef.current.value = navigator.platform || '';
    if (deviceNameRef.current) deviceNameRef.current.value = guessBrowserName(ua);
    if (tokenTypeRef.current) tokenTypeRef.current.value = 'web';
    if (deviceTokenRef.current) deviceTokenRef.current.value = '';
  }, []);

  return (
    <>
      <input ref={deviceIdRef} type="hidden" name="deviceId" defaultValue="" />
      <input ref={userAgentRef} type="hidden" name="userAgent" defaultValue="" />
      <input ref={platformRef} type="hidden" name="platform" defaultValue="" />
      <input ref={deviceNameRef} type="hidden" name="deviceName" defaultValue="" />
      <input ref={tokenTypeRef} type="hidden" name="tokenType" defaultValue="web" />
      <input ref={deviceTokenRef} type="hidden" name="deviceToken" defaultValue="" />
    </>
  );
}
