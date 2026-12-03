export type PublicSiteContact = {
  hotline: string;
  email: string;
  address: string;
  facebook: string;
  /** Link Zalo OA — trống thì dùng zalo.me/<hotline> */
  zalo: string;
  linkedin: string;
  tiktok: string;
  maintenanceMode: boolean;
};

export const PUBLIC_SITE_CONTACT_FALLBACK: PublicSiteContact = {
  hotline: '',
  email: '',
  address: 'Phường Cái Răng, TP. Cần Thơ',
  facebook: 'https://www.facebook.com/landifi',
  zalo: '',
  linkedin: 'https://www.linkedin.com/company/landifi',
  tiktok: 'https://www.tiktok.com/@landifi',
  maintenanceMode: false,
};

const STORAGE_KEY = 'landifi.public_site_settings.v3';

type CachedPayload = {
  savedAt: number;
  contact: PublicSiteContact;
};

function asString(value: unknown, fallback = '') {
  if (value == null) return fallback;
  const s = String(value).trim();
  return s || fallback;
}

export function mapPublicSettingsValues(
  values: Record<string, string | number | boolean> | null | undefined,
): PublicSiteContact {
  const v = values || {};
  return {
    hotline: asString(v.contact_hotline, PUBLIC_SITE_CONTACT_FALLBACK.hotline),
    email: asString(v.contact_email, PUBLIC_SITE_CONTACT_FALLBACK.email),
    address: asString(v.contact_address, PUBLIC_SITE_CONTACT_FALLBACK.address),
    facebook: asString(v.social_facebook, PUBLIC_SITE_CONTACT_FALLBACK.facebook),
    zalo: asString(v.social_zalo, PUBLIC_SITE_CONTACT_FALLBACK.zalo),
    linkedin: asString(v.social_linkedin, PUBLIC_SITE_CONTACT_FALLBACK.linkedin),
    tiktok: asString(v.social_tiktok, PUBLIC_SITE_CONTACT_FALLBACK.tiktok),
    maintenanceMode:
      v.site_maintenance_mode === true ||
      String(v.site_maintenance_mode).toLowerCase() === 'true',
  };
}

export function readSessionPublicSiteContact(): PublicSiteContact | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedPayload;
    if (!parsed?.contact || typeof parsed.contact !== 'object') return null;
    return {
      ...PUBLIC_SITE_CONTACT_FALLBACK,
      ...parsed.contact,
    };
  } catch {
    return null;
  }
}

export function writeSessionPublicSiteContact(contact: PublicSiteContact) {
  if (typeof window === 'undefined') return;
  try {
    const payload: CachedPayload = {
      savedAt: Date.now(),
      contact,
    };
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore quota / private mode
  }
}

export function clearSessionPublicSiteContact() {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

/**
 * Lần đầu trong phiên: gọi API rồi lưu sessionStorage.
 * Có thể giới hạn tuổi cache (vd. bảo trì kiểm tra lại mỗi 2 phút).
 */
export async function loadPublicSiteContactCached(opts?: {
  forceRefresh?: boolean;
  /** Nếu cache cũ hơn maxAgeMs thì fetch lại. Mặc định: không hết hạn trong phiên. */
  maxAgeMs?: number;
}): Promise<PublicSiteContact> {
  const forceRefresh = opts?.forceRefresh === true;
  const maxAgeMs = opts?.maxAgeMs;

  if (!forceRefresh && typeof window !== 'undefined') {
    try {
      const raw = window.sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as CachedPayload;
        const age = Date.now() - Number(parsed.savedAt || 0);
        const fresh =
          maxAgeMs == null || !Number.isFinite(maxAgeMs)
            ? true
            : age >= 0 && age < maxAgeMs;
        if (fresh && parsed.contact) {
          return {
            ...PUBLIC_SITE_CONTACT_FALLBACK,
            ...parsed.contact,
          };
        }
      }
    } catch {
      // fallthrough fetch
    }
  }

  try {
    const response = await fetch('/api/public-settings', {
      method: 'GET',
      cache: 'no-store',
    });
    if (!response.ok) {
      return readSessionPublicSiteContact() || PUBLIC_SITE_CONTACT_FALLBACK;
    }
    const data = (await response.json()) as {
      values?: Record<string, string | number | boolean>;
      contact?: PublicSiteContact;
    };
    const contact = data.contact || mapPublicSettingsValues(data.values);
    writeSessionPublicSiteContact(contact);
    return contact;
  } catch {
    return readSessionPublicSiteContact() || PUBLIC_SITE_CONTACT_FALLBACK;
  }
}
