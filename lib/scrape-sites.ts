/** Danh mục website nguồn cào (mã khớp prefix external_id: `{site}:...`). */
export const SCRAPE_SITE_OPTIONS = [
  {
    value: 'batdongsan',
    label: 'Batdongsan.com.vn',
    urlHint: 'batdongsan.com',
  },
  {
    value: 'chotot',
    label: 'Chợ Tốt',
    urlHint: 'chotot.com',
  },
  {
    value: 'nhatot',
    label: 'Nhà Tốt',
    urlHint: 'nhatot.com',
  },
  {
    value: 'alonhadat',
    label: 'Alo Nhà Đất',
    urlHint: 'alonhadat.com.vn',
  },
  {
    value: 'mogi',
    label: 'Mogi.vn',
    urlHint: 'mogi.vn',
  },
  {
    value: 'homedy',
    label: 'Homedy',
    urlHint: 'homedy.com',
  },
] as const;

export type ScrapeSiteValue = (typeof SCRAPE_SITE_OPTIONS)[number]['value'];

export function isScrapeSiteValue(raw?: string | null): raw is ScrapeSiteValue {
  return SCRAPE_SITE_OPTIONS.some((o) => o.value === raw);
}

export function scrapeSiteLabel(value?: string | null): string {
  const found = SCRAPE_SITE_OPTIONS.find((o) => o.value === value);
  return found?.label || (value?.trim() ? value : '—');
}
