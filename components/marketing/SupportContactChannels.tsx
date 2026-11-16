'use client';

import { useEffect, useState } from 'react';
import {
  loadPublicSiteContactCached,
  PUBLIC_SITE_CONTACT_FALLBACK,
  readSessionPublicSiteContact,
  type PublicSiteContact,
} from '@/lib/public-site-settings';

function digitsOnly(value: string) {
  return value.replace(/\D+/g, '');
}

function ContactIcon({ name }: { name: 'phone' | 'email' | 'zalo' }) {
  if (name === 'phone') {
    return (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
        <path
          d="M8.5 4.5h3l1.2 3.2-1.8 1.2a12 12 0 0 0 5.2 5.2l1.2-1.8 3.2 1.2v3a2 2 0 0 1-2.2 2A15.5 15.5 0 0 1 4.5 6.7 2 2 0 0 1 6.5 4.5Z"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (name === 'email') {
    return (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
        <rect x="3.5" y="5.5" width="17" height="13" rx="2" />
        <path d="m5 8 7 5 7-5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
      <path d="M12.2 3C7.4 3 3.5 6.5 3.5 10.9c0 2.5 1.3 4.7 3.3 6.2-.1.7-.5 2.1-1.8 3.6 2-.2 3.6-1.1 4.6-1.8.8.2 1.7.3 2.6.3 4.8 0 8.7-3.5 8.7-7.9S17 3 12.2 3Zm.9 10.7-2.3-2.5-4.3 2.5 4.8-5.1 2.4 2.5 4.2-2.5-4.8 5.1Z" />
    </svg>
  );
}

export function SupportContactChannels() {
  const [contact, setContact] = useState<PublicSiteContact>(PUBLIC_SITE_CONTACT_FALLBACK);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const cached = readSessionPublicSiteContact();
    const needRefresh = !cached?.hotline || !cached?.email;
    void loadPublicSiteContactCached({ forceRefresh: needRefresh }).then((next) => {
      if (cancelled) return;
      setContact(next);
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const phoneDigits = digitsOnly(contact.hotline);
  const zaloHref = phoneDigits ? `https://zalo.me/${phoneDigits}` : '';

  const cards = [
    {
      key: 'hotline',
      label: 'Hotline',
      icon: 'phone' as const,
      value: contact.hotline || (ready ? 'Đang cập nhật' : 'Đang tải…'),
      href: phoneDigits ? `tel:${phoneDigits}` : undefined,
      hint: 'Gọi trực tiếp để được hỗ trợ',
    },
    {
      key: 'email',
      label: 'Email',
      icon: 'email' as const,
      value: contact.email || (ready ? 'Đang cập nhật' : 'Đang tải…'),
      href: contact.email ? `mailto:${contact.email}` : undefined,
      hint: 'Gửi yêu cầu hỗ trợ bằng email',
    },
    {
      key: 'zalo',
      label: 'Zalo',
      icon: 'zalo' as const,
      value: phoneDigits ? contact.hotline : ready ? 'Đang cập nhật' : 'Đang tải…',
      href: zaloHref || undefined,
      hint: 'Nhắn tin nhanh qua Zalo',
      external: true,
    },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-3 md:gap-5">
      {cards.map((card) => {
        const inner = (
          <>
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--home-sky)] text-[var(--home-blue)]">
              <ContactIcon name={card.icon} />
            </span>
            <h2 className="mt-4 text-xs font-bold tracking-[0.14em] text-slate-400 uppercase">
              {card.label}
            </h2>
            <p className="mt-2 font-display text-xl font-bold tracking-[-0.02em] text-[var(--home-ink)]">
              {card.value}
            </p>
            <p className="mt-1.5 text-sm text-slate-500">{card.hint}</p>
          </>
        );

        const className =
          'rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_8px_24px_rgba(17, 94, 89,0.05)] transition hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-[0_12px_28px_rgba(15, 118, 110,0.12)]';

        if (card.href) {
          return (
            <a
              key={card.key}
              href={card.href}
              className={className}
              {...(card.external
                ? { target: '_blank', rel: 'noopener noreferrer' }
                : {})}
            >
              {inner}
            </a>
          );
        }

        return (
          <div key={card.key} className={className}>
            {inner}
          </div>
        );
      })}
    </div>
  );
}
