'use server';
import { nestFetch } from '@/lib/server/nest-fetch';

import { getNestApiBaseUrl } from '@/lib/nest-api';
import {
  mapPublicSettingsValues,
  PUBLIC_SITE_CONTACT_FALLBACK,
} from '@/lib/public-site-settings';
import type { PublicSiteContact } from '@/lib/public-site-settings';

export type { PublicSiteContact };

export async function getPublicSiteContact(): Promise<PublicSiteContact> {
  try {
    const response = await nestFetch(
      `${getNestApiBaseUrl()}/account/public/settings`,
      { method: 'GET', cache: 'no-store' },
    );
    if (!response.ok) return PUBLIC_SITE_CONTACT_FALLBACK;

    const data = (await response.json()) as {
      values?: Record<string, string | number | boolean>;
    };
    return mapPublicSettingsValues(data.values);
  } catch {
    return PUBLIC_SITE_CONTACT_FALLBACK;
  }
}
