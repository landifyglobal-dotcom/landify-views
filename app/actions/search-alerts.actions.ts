'use server';

import { nestJson } from '@/lib/server/nest-json';
import type { SearchAlert, SearchAlertInput, SearchAlertListing } from '@/lib/search-alerts';

/**
 * Tìm trọ (gateway Nest /search-alerts). Không revalidatePath: gọi từ panel bản đồ,
 * tránh Next dựng lại cả trang /maps.
 */

type Result<T> = { data: T | null; error: string | null };

function ok<T>(data: T): Result<T> {
  return { data, error: null };
}

export async function listSearchAlertsAction(): Promise<Result<SearchAlert[]>> {
  const r = await nestJson<SearchAlert[]>('/search-alerts');
  return r.ok ? ok(Array.isArray(r.data) ? r.data : []) : { data: null, error: r.error };
}

export async function createSearchAlertAction(input: SearchAlertInput): Promise<Result<SearchAlert>> {
  const r = await nestJson<SearchAlert>('/search-alerts', { method: 'POST', body: JSON.stringify(input) });
  return r.ok ? ok(r.data) : { data: null, error: r.error };
}

export async function updateSearchAlertAction(
  id: string,
  input: Partial<SearchAlertInput>,
): Promise<Result<SearchAlert>> {
  const r = await nestJson<SearchAlert>(`/search-alerts/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
  return r.ok ? ok(r.data) : { data: null, error: r.error };
}

export async function deleteSearchAlertAction(id: string): Promise<Result<{ deleted: boolean }>> {
  const r = await nestJson<{ deleted: boolean }>(`/search-alerts/${encodeURIComponent(id)}`, { method: 'DELETE' });
  return r.ok ? ok(r.data) : { data: null, error: r.error };
}

export async function previewSearchAlertAction(
  input: SearchAlertInput,
): Promise<Result<{ total: number; items: SearchAlertListing[] }>> {
  const r = await nestJson<{ total: number; items: SearchAlertListing[] }>('/search-alerts/preview', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return r.ok ? ok(r.data) : { data: null, error: r.error };
}

export async function getSearchAlertMatchesAction(
  id: string,
): Promise<Result<{ total: number; items: SearchAlertListing[] }>> {
  const r = await nestJson<{ total: number; items: SearchAlertListing[] }>(
    `/search-alerts/${encodeURIComponent(id)}/matches?limit=50`,
  );
  return r.ok ? ok(r.data) : { data: null, error: r.error };
}
