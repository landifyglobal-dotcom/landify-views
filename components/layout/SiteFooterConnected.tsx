'use client';

import { useEffect, useState } from 'react';
import { SiteFooter } from '@/components/layout/Footer';
import {
  loadPublicSiteContactCached,
  PUBLIC_SITE_CONTACT_FALLBACK,
  readSessionPublicSiteContact,
  type PublicSiteContact,
} from '@/lib/public-site-settings';

/** Footer client: lần đầu fetch + cache sessionStorage trong phiên */
export function SiteFooterConnected({ note }: { note?: string }) {
  const [contact, setContact] = useState<PublicSiteContact>(PUBLIC_SITE_CONTACT_FALLBACK);

  useEffect(() => {
    let cancelled = false;
    const cached = readSessionPublicSiteContact();
    if (cached) {
      setContact(cached);
    }
    // Cache cũ thiếu hotline/email → bắt buộc fetch lại
    const needRefresh = !cached?.hotline || !cached?.email;
    void loadPublicSiteContactCached({ forceRefresh: needRefresh }).then((next) => {
      if (!cancelled) setContact(next);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return <SiteFooter note={note} contact={contact} />;
}
