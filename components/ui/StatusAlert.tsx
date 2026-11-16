import { cn } from '@/lib/cn';
import * as React from 'react';

/**
 * Format thống nhất từ commonService (_checkArray / _checkObject / _checkUpdate / _checkDelete).
 */
export type ApiCommonServiceResponse = {
  success: boolean;
  message?: string | null;
  data?: unknown;
};

/** Tương thích code cũ dùng `status` thay vì `success`. */
export type ApiStatusPayload = {
  status: boolean;
  message?: string;
};

type StatusAlertProps = {
  /** `true` = thành công (xanh), `false` = lỗi (đỏ) — tương ứng `success` từ API */
  status: boolean;
  /** Nội dung lấy từ `message` trong response (khi API có gửi). */
  message: string;
  title?: string;
  className?: string;
  /** Nền tối (trang đăng nhập LANDIFI). */
  tone?: 'light' | 'dark';
};

export function StatusAlert({
  status,
  message,
  title,
  className = '',
  tone = 'light',
}: StatusAlertProps) {
  const text = message?.trim();
  if (!text) return null;

  const styles =
    tone === 'dark'
      ? status
        ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-100'
        : 'border-red-500/35 bg-red-950/45 text-red-100'
      : status
        ? 'border-green-200 bg-green-50 text-green-800'
        : 'border-red-200 bg-red-50 text-red-800';

  return (
    <div
      role="alert"
      aria-live="polite"
      className={cn('rounded border px-3 py-2 text-sm', styles, className)}
    >
      {title ? <p className="font-medium">{title}</p> : null}
      <p>{text}</p>
    </div>
  );
}

export type StatusAlertFromApiProps = {
  response: ApiCommonServiceResponse | ApiStatusPayload | null | undefined;
  successTitle?: string;
  errorTitle?: string;
  className?: string;
  /**
   * Khi `message` từ API rỗng/không có, vẫn hiển thị alert theo success/false (dùng fallback).
   * Mặc định: chỉ hiện khi có `message` từ server.
   */
  showWithoutMessage?: boolean;
  messageFallbackSuccess?: string;
  messageFallbackError?: string;
};

function normalizeApiPayload(
  response: ApiCommonServiceResponse | ApiStatusPayload,
): { success: boolean; message: string } {
  if ('success' in response && typeof response.success === 'boolean') {
    const msg =
      response.message != null && typeof response.message === 'string'
        ? response.message.trim()
        : '';
    return { success: response.success, message: msg };
  }
  const r = response as ApiStatusPayload;
  const msg = typeof r.message === 'string' ? r.message.trim() : '';
  return { success: r.status, message: msg };
}

/**
 * Hiển thị alert theo `success`/`status` và **nội dung `message`** từ response.
 * Hỗ trợ cả `{ success, message, data }` và `{ status, message }`.
 */
export function StatusAlertFromApi({
  response,
  successTitle,
  errorTitle,
  className,
  showWithoutMessage = false,
  messageFallbackSuccess = 'Thành công',
  messageFallbackError = 'Thất bại',
}: StatusAlertFromApiProps) {
  if (!response) return null;

  const { success, message } = normalizeApiPayload(response);
  let text = message;
  if (!text && showWithoutMessage) {
    text = success ? messageFallbackSuccess : messageFallbackError;
  }
  if (!text) return null;

  return (
    <StatusAlert
      status={success}
      message={text}
      title={success ? successTitle : errorTitle}
      className={className}
    />
  );
}

/**
 * Parse JSON API commonService: bắt buộc có `success: boolean`.
 */
export function parseCommonServiceResponse(data: unknown): ApiCommonServiceResponse | null {
  if (!data || typeof data !== 'object') return null;
  const o = data as Record<string, unknown>;
  if (typeof o.success !== 'boolean') return null;
  return {
    success: o.success,
    message: typeof o.message === 'string' ? o.message : null,
    data: 'data' in o ? o.data : undefined,
  };
}

/**
 * Parse response có `success` **hoặc** `status` (legacy).
 */
export function parseApiResponse(data: unknown): ApiCommonServiceResponse | null {
  const common = parseCommonServiceResponse(data);
  if (common) return common;

  if (!data || typeof data !== 'object') return null;
  const o = data as Record<string, unknown>;
  if (typeof o.status !== 'boolean') return null;
  return {
    success: o.status,
    message: typeof o.message === 'string' ? o.message : null,
    data: 'data' in o ? o.data : undefined,
  };
}

/** @deprecated Dùng `parseApiResponse` hoặc `parseCommonServiceResponse`. */
export function parseApiStatusPayload(data: unknown): ApiStatusPayload | null {
  const r = parseApiResponse(data);
  if (!r) return null;
  return { status: r.success, message: r.message ?? undefined };
}

/** Đọc `response.json()` rồi parse format commonService (hoặc `status` legacy). */
export async function parseApiResponseFromFetch(
  res: Response,
): Promise<ApiCommonServiceResponse | null> {
  try {
    const data = await res.json();
    return parseApiResponse(data);
  } catch {
    return null;
  }
}
