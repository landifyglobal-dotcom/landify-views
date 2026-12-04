'use client';

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ensureSecureSession, secureFetch } from '@/lib/security/secure-fetch';

type SecureStatus = 'connecting' | 'ready' | 'error';

interface SecureApiContext {
  status: SecureStatus;
  secureFetch: typeof secureFetch;
}

const SecureApi = createContext<SecureApiContext>({ status: 'connecting', secureFetch });

/**
 * Bắt tay ECDH ngay khi trang mount để request mã hoá đầu tiên không phải chờ.
 * Chỉ bọc các trang/khối thật sự gọi @SecureEndpoint — mỗi lần mount ở tab mới là 1 lần bắt tay.
 * Khoá chỉ nằm trong RAM (module secure-fetch), không vào state React / storage.
 */
export function SecurityProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<SecureStatus>('connecting');

  useEffect(() => {
    let alive = true;
    ensureSecureSession().then(
      () => alive && setStatus('ready'),
      () => alive && setStatus('error'),
    );
    return () => {
      alive = false;
    };
  }, []);

  const value = useMemo(() => ({ status, secureFetch }), [status]);
  return <SecureApi.Provider value={value}>{children}</SecureApi.Provider>;
}

/** secureFetch tự bắt tay khi cần nên vẫn dùng được cả khi status chưa 'ready'. */
export function useSecureApi() {
  return useContext(SecureApi);
}
