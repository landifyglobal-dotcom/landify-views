import { nestFetch } from '@/lib/server/nest-fetch';
import { getAccessToken } from '@/lib/cookies';
import { getNestApiBaseUrl } from '@/lib/nest-api';

const API_BASE_URL = getNestApiBaseUrl();

export async function serverApiFetch(path: string, init?: RequestInit) {
  const token = getAccessToken();
  const headers = new Headers(init?.headers);

  headers.set('Content-Type', 'application/json');
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await nestFetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error(`API request failed: ${response.status}`);
  }

  return response;
}
