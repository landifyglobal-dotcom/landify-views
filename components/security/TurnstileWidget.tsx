'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';

type TurnstileRenderOptions = {
  sitekey: string;
  action?: string;
  theme?: 'light' | 'dark' | 'auto';
  language?: string;
  size?: 'normal' | 'flexible' | 'compact';
  appearance?: 'always' | 'interaction-only';
  'response-field'?: boolean;
  'refresh-expired'?: 'auto' | 'manual' | 'never';
  callback?: (token: string) => void;
  'expired-callback'?: () => void;
  'error-callback'?: (code?: string) => void;
};

type TurnstileApi = {
  render: (el: HTMLElement, opts: TurnstileRenderOptions) => string;
  reset: (widgetId?: string) => void;
  remove: (widgetId: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
let scriptPromise: Promise<TurnstileApi> | null = null;

/** Nạp script Turnstile một lần cho cả trang (chế độ explicit để React điều khiển). */
function loadTurnstile(): Promise<TurnstileApi> {
  if (typeof window === 'undefined') return Promise.reject(new Error('ssr'));
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise<TurnstileApi>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src^="https://challenges.cloudflare.com/turnstile/v0/api.js"]`);
    const script = existing ?? document.createElement('script');
    const done = () => {
      if (window.turnstile) resolve(window.turnstile);
      else reject(new Error('turnstile_unavailable'));
    };
    script.addEventListener('load', done, { once: true });
    script.addEventListener('error', () => {
      scriptPromise = null;
      reject(new Error('turnstile_load_failed'));
    }, { once: true });
    if (!existing) {
      script.src = SCRIPT_SRC;
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
  });
  return scriptPromise;
}

export type TurnstileHandle = {
  /** Token chỉ dùng 1 lần — gọi sau mỗi lần gửi để lấy token mới */
  reset: () => void;
};

/**
 * Widget Cloudflare Turnstile (chống bot).
 * Tương đương: <div class="cf-turnstile" data-sitekey="…" data-action="…"></div>
 */
export const TurnstileWidget = forwardRef<
  TurnstileHandle,
  {
    siteKey: string;
    action?: string;
    onToken?: (token: string | null) => void;
    className?: string;
    theme?: 'light' | 'dark' | 'auto';
    /** 'interaction-only': chỉ hiện ô khi Cloudflare cần người dùng thao tác */
    appearance?: 'always' | 'interaction-only';
    /** Có giá trị → render <input type="hidden" name={fieldName}> chứa token (dùng cho <form action>) */
    fieldName?: string;
  }
>(function TurnstileWidget({ siteKey, action, onToken, className = '', theme = 'light', appearance = 'always', fieldName }, ref) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const [fieldToken, setFieldToken] = useState('');
  const emit = (token: string | null) => {
    setFieldToken(token ?? '');
    onToken?.(token);
  };
  const onTokenRef = useRef(emit);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    onTokenRef.current = emit;
  });

  useImperativeHandle(ref, () => ({
    reset: () => {
      onTokenRef.current(null);
      if (widgetIdRef.current && window.turnstile) window.turnstile.reset(widgetIdRef.current);
    },
  }));

  useEffect(() => {
    let cancelled = false;
    loadTurnstile()
      .then((api) => {
        if (cancelled || !containerRef.current || widgetIdRef.current) return;
        widgetIdRef.current = api.render(containerRef.current, {
          sitekey: siteKey,
          action,
          theme,
          language: 'vi',
          // 'flexible' cần tối thiểu 300px, khung hẹp hơn sẽ bị tràn
          size: containerRef.current.clientWidth > 0 && containerRef.current.clientWidth < 300 ? 'compact' : 'flexible',
          appearance,
          'response-field': false, // token gửi qua state → FormData, tránh trùng trường
          'refresh-expired': 'auto',
          callback: (token) => {
            setError(null);
            onTokenRef.current(token);
          },
          'expired-callback': () => onTokenRef.current(null),
          'error-callback': () => {
            onTokenRef.current(null);
            setError('Không tải được xác minh chống bot. Kiểm tra kết nối mạng rồi tải lại trang.');
          },
        });
      })
      .catch(() => {
        if (!cancelled) setError('Không tải được Cloudflare Turnstile. Tắt chặn quảng cáo (nếu có) rồi tải lại trang.');
      });
    return () => {
      cancelled = true;
      onTokenRef.current(null);
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // widget đã bị gỡ
        }
      }
      widgetIdRef.current = null;
    };
  }, [siteKey, action, theme, appearance]);

  return (
    <div className={className}>
      <div ref={containerRef} className={appearance === 'always' ? 'min-h-[65px]' : undefined} />
      {fieldName ? <input type="hidden" name={fieldName} value={fieldToken} /> : null}
      {error ? <p className="mt-1.5 text-xs text-rose-600">{error}</p> : null}
    </div>
  );
});
