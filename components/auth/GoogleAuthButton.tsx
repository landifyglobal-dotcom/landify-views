'use client';

import { cn } from '@/lib/cn';
import { StatusAlert } from '@/components/ui/StatusAlert';
import { collectWebDevicePayload } from '@/lib/device-fingerprint';
import { sanitizeNextPath } from '@/lib/post-listing';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

type GoogleCredentialResponse = {
  credential: string;
};

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (options: {
            client_id: string;
            callback: (response: GoogleCredentialResponse) => void;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              theme?: 'outline' | 'filled_blue' | 'filled_black';
              size?: 'large' | 'medium' | 'small';
              text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
              width?: string | number;
              locale?: string;
              logo_alignment?: 'left' | 'center';
              shape?: 'rectangular' | 'pill' | 'circle' | 'square';
              type?: 'standard' | 'icon';
            },
          ) => void;
        };
      };
    };
  }
}

function GoogleGLogo({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width={18}
      height={18}
      viewBox="0 0 18 18"
      fill="none"
      aria-hidden
    >
      <path
        d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 01-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z"
        fill="#4285F4"
      />
      <path
        d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 009 18z"
        fill="#34A853"
      />
      <path
        d="M3.964 10.71A5.41 5.41 0 013.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 000 9c0 1.452.348 2.827.957 4.042l3.007-2.332z"
        fill="#FBBC05"
      />
      <path
        d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 00.957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z"
        fill="#EA4335"
      />
    </svg>
  );
}

/** Decode JWT payload as UTF-8 JSON (fixes Vietnamese / Unicode in `name`, etc.). */
function decodeJwtPayload(idToken: string): Record<string, unknown> | null {
  try {
    const part = idToken.split('.')[1];
    if (!part) return null;
    const base64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder('utf-8').decode(bytes);
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function decodeGoogleName(idToken: string): string | undefined {
  const payload = decodeJwtPayload(idToken);
  const name = payload?.name;
  return typeof name === 'string' ? name : undefined;
}

function findGisRoleButton(host: HTMLElement): HTMLElement | null {
  const direct = host.querySelector('[role="button"]');
  if (direct instanceof HTMLElement) return direct;
  const root = host.shadowRoot;
  if (root) {
    const inner = root.querySelector('[role="button"]');
    if (inner instanceof HTMLElement) return inner;
  }
  return null;
}

export type GoogleAuthButtonProps = {
  /** Trang đăng nhập: `signin`; trang đăng ký: `signup` (nút Google đổi nhãn). */
  variant?: 'signin' | 'signup';
  /** Theme nút Google Identity Services (chỉ áp dụng khi không dùng lớp phủ nền tối). */
  gisTheme?: 'outline' | 'filled_blue' | 'filled_black';
  /** dark / light: hiển thị chữ + icon tự vẽ; GIS ẩn, forward click → [role=button] (tránh lỗi iframe mất chữ). */
  appearance?: 'default' | 'dark' | 'light';
  nextPath?: string | null;
  openNew?: boolean;
};

/** GIS theme khi nút ẩn — outline ổn định hơn khi forward programmatic click. */
const GIS_THEME_HIDDEN = 'outline' as const;

export function GoogleAuthButton({
  variant = 'signin',
  gisTheme = 'outline',
  appearance = 'default',
  nextPath = null,
  openNew = false,
}: GoogleAuthButtonProps) {
  const buttonRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const googleClientId = useMemo(
    () => process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? '',
    [],
  );
  const safeNext = useMemo(() => sanitizeNextPath(nextPath), [nextPath]);

  const finishLoginRedirect = useCallback(() => {
    if (openNew && safeNext) {
      const params = new URLSearchParams({
        to: safeNext,
        openNew: '1',
        fallback: '/dashboard',
      });
      window.location.href = `/auth/continue?${params.toString()}`;
      return;
    }
    if (safeNext) {
      window.location.href = safeNext;
      return;
    }
    window.location.href = '/dashboard';
  }, [openNew, safeNext]);

  const triggerProgrammaticGoogleClick = useCallback(() => {
    const tryClick = () => {
      const host = buttonRef.current;
      if (!host) return false;
      const inner = findGisRoleButton(host);
      if (inner) {
        inner.click();
        return true;
      }
      return false;
    };
    if (tryClick()) return;
    window.setTimeout(() => {
      if (!tryClick()) {
        window.location.href = '/api/auth/google';
      }
    }, 200);
  }, []);

  useEffect(() => {
    if (!googleClientId) {
      setError('Đăng nhập Google chưa được cấu hình');
      return;
    }

    let cancelled = false;
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (cancelled || !buttonRef.current || !window.google?.accounts?.id) {
        return;
      }

      const mountGisButton = () => {
        if (cancelled || !buttonRef.current || !window.google?.accounts?.id) {
          return;
        }
        const el = buttonRef.current;
        el.innerHTML = '';
        const measureRoot = el.parentElement ?? el;
        const measured = Math.floor(measureRoot.getBoundingClientRect().width);
        const btnW = Math.max(300, Math.min(measured > 0 ? measured : 400, 440));
        const theme = appearance !== 'default' ? GIS_THEME_HIDDEN : gisTheme;
        window.google.accounts.id.renderButton(el, {
          theme,
          size: 'large',
          text: variant === 'signup' ? 'signup_with' : 'continue_with',
          width: btnW,
          locale: 'vi',
          logo_alignment: 'left',
          shape: 'rectangular',
        });
      };

      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async ({ credential }) => {
          try {
            const device = collectWebDevicePayload();
            const response = await fetch('/api/auth/google', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                idToken: credential,
                fullname: decodeGoogleName(credential),
                ...(device.deviceId ? { deviceId: device.deviceId } : {}),
              }),
            });

            if (!response.ok) {
              const payload = (await response.json().catch(() => null)) as {
                message?: string | string[];
              } | null;
              const message = Array.isArray(payload?.message)
                ? payload.message[0]
                : payload?.message;
              throw new Error(message || 'Đăng nhập Google thất bại');
            }

            if (device.deviceId) {
              try {
                await fetch('/api/auth/register-device', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    deviceId: device.deviceId,
                    tokenType: device.tokenType,
                    deviceType: device.deviceType,
                    deviceName: device.deviceName,
                    os: device.os,
                    userAgent: device.userAgent,
                    deviceToken: undefined,
                  }),
                });
              } catch {
                // Bỏ qua lỗi lưu thiết bị, vẫn vào dashboard.
              }
            }

            finishLoginRedirect();
          } catch (e) {
            setError(e instanceof Error ? e.message : 'Đăng nhập Google thất bại');
          }
        },
      });

      requestAnimationFrame(() => {
        requestAnimationFrame(mountGisButton);
      });
    };

    document.body.appendChild(script);
    return () => {
      cancelled = true;
      script.remove();
    };
  }, [appearance, finishLoginRedirect, gisTheme, googleClientId, variant]);

  const label = variant === 'signup' ? 'Đăng ký bằng Google' : 'Tiếp tục với Google';

  const overlayShell =
    appearance === 'dark'
      ? 'rounded-[10px] border-[1.5px] border-[rgba(245, 158, 11,0.45)] bg-[rgba(245, 158, 11,0.08)] transition-colors hover:border-[rgba(245, 158, 11,0.8)] hover:bg-[rgba(245, 158, 11,0.16)]'
      : appearance === 'light'
        ? 'rounded-[10px] border border-slate-300 bg-white transition-colors hover:bg-slate-50'
        : '';

  return (
    <div className="w-full space-y-2">
      {googleClientId ? (
        appearance !== 'default' ? (
          <div className={cn('relative w-full', overlayShell)}>
            <div
              className={cn(
                'pointer-events-none flex min-h-[48px] w-full items-center justify-center gap-2.5 px-3 py-3.5 text-[14px] font-medium',
                appearance === 'dark' ? 'text-[#E2E8F0]' : 'text-slate-700',
              )}
              aria-hidden
            >
              <GoogleGLogo className="shrink-0" />
              <span>{label}</span>
            </div>
            <div
              ref={buttonRef}
              className="google-gis-host google-gis-host--silent absolute inset-0 opacity-0"
              aria-hidden
            />
            <button
              type="button"
              className="absolute inset-0 z-[2] cursor-pointer bg-transparent text-transparent"
              aria-label={label}
              onClick={triggerProgrammaticGoogleClick}
            />
          </div>
        ) : (
          <div className={cn('w-full', overlayShell)}>
            <div ref={buttonRef} className="google-gis-host w-full min-w-0" />
          </div>
        )
      ) : (
        <a
          href="/api/auth/google"
          className={cn(
            'flex w-full items-center justify-center gap-2.5 rounded-[10px] px-4 py-3 text-center text-sm font-medium transition',
            appearance === 'dark'
              ? 'border-[1.5px] border-[rgba(245, 158, 11,0.45)] bg-[rgba(245, 158, 11,0.08)] text-[#E2E8F0] hover:border-[rgba(245, 158, 11,0.8)] hover:bg-[rgba(245, 158, 11,0.16)] hover:text-white'
              : 'border border-slate-200 text-slate-700 shadow-sm hover:bg-slate-50',
          )}
        >
          {label}
        </a>
      )}
      {error ? <StatusAlert status={false} message={error} /> : null}
    </div>
  );
}
