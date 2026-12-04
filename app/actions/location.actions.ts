'use server';

import { nestFetch } from '@/lib/server/nest-fetch';
import { getNestApiBaseUrl } from '@/lib/nest-api';

export type ProvinceOption = {
  provinceId: string;
  name: string;
};

/**
 * Danh sách tỉnh/thành (province_news) — GET .../location-data/new/list-all-province
 */
export async function listProvincesAction(): Promise<ProvinceOption[]> {
  const base = getNestApiBaseUrl();
  try {
    const res = await nestFetch(`${base}/location-data/new/list-all-province`, {
      cache: 'no-store',
    });
    if (!res.ok) {
      return [];
    }
    const json = (await res.json()) as {
      success?: boolean;
      data?: unknown;
    };
    const raw = json?.data;
    const list = Array.isArray(raw) ? raw : [];
    return list
      .map((row: Record<string, unknown>) => {
        const id = row.provinceId ?? row.provinceid;
        const name = row.name;
        return {
          provinceId: typeof id === 'string' || typeof id === 'number' ? String(id) : '',
          name: typeof name === 'string' ? name : '',
        };
      })
      .filter((p) => p.provinceId && p.name);
  } catch {
    return [];
  }
}
