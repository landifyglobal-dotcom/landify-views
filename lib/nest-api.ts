const DEFAULT_NEST_API_URL = 'http://localhost:3000';
const API_PREFIX = '/api-landify';

function trimTrailingSlash(value: string) {
  return value.replace(/\/+$/, '');
}

export function getNestApiBaseUrl() {
  const rawBaseUrl = process.env.NEST_API_URL ?? DEFAULT_NEST_API_URL;
  const normalizedBaseUrl = trimTrailingSlash(rawBaseUrl);

  if (normalizedBaseUrl.endsWith(API_PREFIX)) {
    return normalizedBaseUrl;
  }

  return `${normalizedBaseUrl}${API_PREFIX}`;
}
