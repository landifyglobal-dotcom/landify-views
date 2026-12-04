import { nestFetch } from '@/lib/server/nest-fetch';
import { getNestApiBaseUrl } from '@/lib/nest-api';

const API = `${getNestApiBaseUrl()}/account`;

export async function resolvePosterByKey(key: string): Promise<{
  accountId: number;
  publicCode: string | null;
  fullname: string | null;
  avatarUrl: string | null;
} | null> {
  const raw = String(key || '').trim();
  if (!raw) return null;

  if (/^\d+$/.test(raw)) {
    const accountId = Number(raw);
    if (!Number.isFinite(accountId) || accountId <= 0) return null;
    return {
      accountId,
      publicCode: null,
      fullname: null,
      avatarUrl: null,
    };
  }

  if (!/^[A-Za-z0-9]{20}$/.test(raw)) return null;

  try {
    const response = await nestFetch(
      `${API}/public/by-code/${encodeURIComponent(raw)}`,
      { cache: 'no-store' },
    );
    if (!response.ok) return null;
    const data = (await response.json()) as {
      accountId?: number | null;
      publicCode?: string | null;
      fullname?: string | null;
      avatarUrl?: string | null;
    };
    const accountId = Number(data.accountId);
    if (!Number.isFinite(accountId) || accountId <= 0) return null;
    return {
      accountId,
      publicCode: data.publicCode ?? raw,
      fullname: data.fullname ?? null,
      avatarUrl: data.avatarUrl ?? null,
    };
  } catch {
    return null;
  }
}
