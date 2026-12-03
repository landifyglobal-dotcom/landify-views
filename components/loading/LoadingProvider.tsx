'use client';

import {
  createContext,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { FullScreenLoading } from '@/components/ui/FullScreenLoading';
import { TopProgressBar } from '@/components/loading/TopProgressBar';

type LoadingContextValue = {
  /** Bật loading thủ công (có thể lồng nhau). */
  start: (message?: string, opts?: { overlay?: boolean }) => void;
  /** Tắt một lần start tương ứng. */
  stop: () => void;
  /** Bọc promise / async fn — tự start/stop. */
  withLoading: <T>(
    fn: () => Promise<T>,
    opts?: { message?: string; overlay?: boolean },
  ) => Promise<T>;
  busy: boolean;
};

const LoadingContext = createContext<LoadingContextValue | null>(null);

const DEFAULT_API_MESSAGE = 'Đang xử lý…';
const DEFAULT_NAV_MESSAGE = 'Đang chuyển trang…';

function resolveUrl(input: RequestInfo | URL): string {
  if (typeof input === 'string') return input;
  if (input instanceof URL) return input.href;
  if (typeof Request !== 'undefined' && input instanceof Request) return input.url;
  return String(input);
}

function mergeHeaders(input: RequestInfo | URL, init?: RequestInit): Headers {
  const headers = new Headers();
  if (typeof Request !== 'undefined' && input instanceof Request) {
    input.headers.forEach((v, k) => headers.set(k, v));
  }
  if (init?.headers) {
    new Headers(init.headers).forEach((v, k) => headers.set(k, v));
  }
  return headers;
}

/** Phân loại request để quyết định có hiện loading hay không. */
function classifyFetch(
  input: RequestInfo | URL,
  init?: RequestInit,
): 'skip' | 'nav' | 'action' | 'api' {
  const url = resolveUrl(input);
  const lower = url.toLowerCase();

  if (
    lower.includes('/_next/') ||
    lower.includes('mapbox') ||
    lower.includes('.css') ||
    lower.includes('.woff') ||
    lower.includes('hot-update')
  ) {
    return 'skip';
  }

  const headers = mergeHeaders(input, init);
  if (headers.get('Next-Router-Prefetch') === '1') return 'skip';
  if (headers.get('purpose') === 'prefetch') return 'skip';
  if (headers.get('x-app-loading') === '0') return 'skip';

  if (headers.has('Next-Action')) return 'action';
  if (headers.has('RSC') || headers.has('Next-Router-State-Tree')) return 'nav';

  try {
    const u = new URL(url, typeof window !== 'undefined' ? window.location.origin : 'http://local');
    if (
      typeof window !== 'undefined' &&
      u.origin === window.location.origin &&
      u.pathname.startsWith('/api/')
    ) {
      const method = (
        init?.method || (input instanceof Request ? input.method : 'GET')
      ).toUpperCase();
      if (method === 'GET' || method === 'HEAD') return 'api';
      return 'action';
    }
  } catch {
    // ignore
  }

  return 'skip';
}

function isInternalNavigableHref(href: string): boolean {
  if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')) {
    return false;
  }
  if (href.startsWith('http://') || href.startsWith('https://')) {
    try {
      const u = new URL(href);
      return u.origin === window.location.origin;
    } catch {
      return false;
    }
  }
  return href.startsWith('/');
}

function RouteChangeListener({ onChange }: { onChange: (routeKey: string) => void }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname}?${searchParams?.toString() || ''}`;

  useEffect(() => {
    onChange(routeKey);
  }, [routeKey, onChange]);

  return null;
}

export function LoadingProvider({ children }: { children: ReactNode }) {
  const [navCount, setNavCount] = useState(0);
  const [apiCount, setApiCount] = useState(0);
  const [manualCount, setManualCount] = useState(0);
  const [overlayCount, setOverlayCount] = useState(0);
  const [message, setMessage] = useState(DEFAULT_API_MESSAGE);

  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [visibleBar, setVisibleBar] = useState(false);
  const messageStackRef = useRef<string[]>([]);
  const routeKeyRef = useRef('');
  /** pathname + search hiện tại — để phân biệt popstate chỉ đổi #hash (không phải chuyển trang) */
  const pathKeyRef = useRef('');

  const bump = useCallback((kind: 'nav' | 'api' | 'manual' | 'overlay', delta: 1 | -1, msg?: string) => {
    const apply = (n: number) => Math.max(0, n + delta);
    if (kind === 'nav') setNavCount(apply);
    if (kind === 'api') setApiCount(apply);
    if (kind === 'manual') setManualCount(apply);
    if (kind === 'overlay') setOverlayCount(apply);

    if (delta > 0 && msg) {
      messageStackRef.current.push(msg);
      setMessage(msg);
    } else if (delta < 0) {
      messageStackRef.current.pop();
      setMessage(messageStackRef.current.at(-1) || DEFAULT_API_MESSAGE);
    }
  }, []);

  const start = useCallback(
    (msg?: string, opts?: { overlay?: boolean }) => {
      bump('manual', 1, msg || DEFAULT_API_MESSAGE);
      if (opts?.overlay !== false) bump('overlay', 1);
    },
    [bump],
  );

  const stop = useCallback(() => {
    bump('manual', -1);
    bump('overlay', -1);
  }, [bump]);

  const withLoading = useCallback(
    async <T,>(fn: () => Promise<T>, opts?: { message?: string; overlay?: boolean }) => {
      start(opts?.message, { overlay: opts?.overlay });
      try {
        return await fn();
      } finally {
        stop();
      }
    },
    [start, stop],
  );

  const busy = navCount + apiCount + manualCount > 0;
  const showOverlay = overlayCount > 0;

  const onRouteChange = useCallback((routeKey: string) => {
    if (routeKeyRef.current && routeKeyRef.current !== routeKey) {
      setNavCount(0);
    }
    routeKeyRef.current = routeKey;
    pathKeyRef.current = window.location.pathname + window.location.search;
  }, []);

  // Debounce ẩn thanh progress để tránh nhấp nháy
  useEffect(() => {
    if (busy) {
      if (hideTimerRef.current) {
        clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
      setVisibleBar(true);
      return;
    }
    hideTimerRef.current = setTimeout(() => setVisibleBar(false), 180);
    return () => {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, [busy]);

  // Click link nội bộ → bắt đầu nav loading ngay
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented) return;
      if (event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      const target = event.target as Element | null;
      const anchor = target?.closest?.('a');
      if (!anchor) return;
      if (anchor.hasAttribute('download')) return;
      if (anchor.getAttribute('target') === '_blank') return;
      if (anchor.dataset.noLoading === '1') return;

      const href = anchor.getAttribute('href');
      if (!href || !isInternalNavigableHref(href)) return;

      try {
        const next = new URL(href, window.location.href);
        const cur = window.location;
        if (next.pathname === cur.pathname && next.search === cur.search && next.hash !== cur.hash) {
          return;
        }
        if (next.href === cur.href) return;
      } catch {
        return;
      }

      bump('nav', 1, DEFAULT_NAV_MESSAGE);
    };

    document.addEventListener('click', onClick, true);
    // Bấm link neo (#section) / Back giữa các #hash cũng phát popstate nhưng không đổi route
    // → không bật loading, nếu không thanh loading treo tới khi hết hạn 15 giây.
    const onPopState = () => {
      const pathKey = window.location.pathname + window.location.search;
      if (pathKeyRef.current && pathKey === pathKeyRef.current) return;
      pathKeyRef.current = pathKey;
      bump('nav', 1, DEFAULT_NAV_MESSAGE);
    };
    window.addEventListener('popstate', onPopState);
    return () => {
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('popstate', onPopState);
    };
  }, [bump]);

  // Tránh kẹt thanh progress nếu navigation bị hủy giữa chừng
  useEffect(() => {
    if (navCount === 0) return;
    const t = setTimeout(() => setNavCount(0), 15_000);
    return () => clearTimeout(t);
  }, [navCount]);

  // Patch fetch: RSC nav, Server Action, /api
  useEffect(() => {
    const original = window.fetch.bind(window);

    window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const kind = classifyFetch(input, init);
      if (kind === 'skip') {
        return original(input, init);
      }

      if (kind === 'nav') bump('nav', 1, DEFAULT_NAV_MESSAGE);
      else bump('api', 1, DEFAULT_API_MESSAGE);

      try {
        return await original(input, init);
      } finally {
        if (kind === 'nav') bump('nav', -1);
        else bump('api', -1);
      }
    };

    return () => {
      window.fetch = original;
    };
  }, [bump]);

  const value = useMemo<LoadingContextValue>(
    () => ({ start, stop, withLoading, busy }),
    [start, stop, withLoading, busy],
  );

  return (
    <LoadingContext.Provider value={value}>
      {children}
      <Suspense fallback={null}>
        <RouteChangeListener onChange={onRouteChange} />
      </Suspense>
      <TopProgressBar active={visibleBar} />
      <FullScreenLoading
        open={showOverlay && visibleBar}
        message={message || DEFAULT_API_MESSAGE}
      />
    </LoadingContext.Provider>
  );
}

export function useAppLoading(): LoadingContextValue {
  const ctx = useContext(LoadingContext);
  if (!ctx) {
    return {
      start: () => undefined,
      stop: () => undefined,
      withLoading: async (fn) => fn(),
      busy: false,
    };
  }
  return ctx;
}
