'use client';

import type { PublicPersonalProfile } from '@/app/actions/personal-profile.actions';
import { cn } from '@/lib/cn';
import type { ProfileListingCard } from '@/lib/profile-listings';
import { profileThemeVars } from '@/lib/profile-themes';
import Link from 'next/link';
import { useMemo, useState, type ReactNode } from 'react';

export type { ProfileListingCard };

type SortKey = 'newest' | 'price-asc' | 'price-desc' | 'area-desc';

/** Nền chấm của phần hồ sơ — theo mẫu profile_moigioi.html */
const HERO_PATTERN = {
  backgroundColor: '#0F172A',
  backgroundImage:
    'radial-gradient(rgb(var(--pp-600) / 0.14) 1px, transparent 1px), radial-gradient(rgba(255,255,255,0.05) 1px, #0F172A 1px)',
  backgroundSize: '32px 32px',
  backgroundPosition: '0 0, 16px 16px',
} as const;

// ---------- Tiện ích ----------

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/** "Nguyễn Minh Tuấn" → "MINH TUẤN" (2 chữ cuối) cho thương hiệu ở thanh đầu trang */
function brandName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return parts.slice(-2).join(' ').toUpperCase() || 'HỒ SƠ';
}

function formatPhone(phone: string) {
  const d = phone.replace(/\D/g, '');
  if (d.length === 10) return `${d.slice(0, 4)} ${d.slice(4, 7)} ${d.slice(7)}`;
  return phone;
}

/** Link Zalo: zalo.me/{số dạng 0xxx} */
function zaloHref(phone: string) {
  let d = phone.replace(/\D/g, '');
  if (d.startsWith('84')) d = `0${d.slice(2)}`;
  return `https://zalo.me/${d}`;
}

function formatPrice(vnd: number) {
  if (vnd >= 1_000_000_000) return `${(vnd / 1_000_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 2 })} tỷ`;
  if (vnd >= 1_000_000) return `${(vnd / 1_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} triệu`;
  return `${vnd.toLocaleString('vi-VN')}đ`;
}

function formatDate(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('vi-VN');
}

function yearsSince(iso: string | null) {
  if (!iso) return null;
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return null;
  return Math.max(0, Math.floor((Date.now() - t) / (365.25 * 24 * 3600 * 1000)));
}

/** vCard 3.0 để lưu danh bạ */
function buildVCard(p: PublicPersonalProfile, pageUrl: string) {
  const esc = (s: string) => s.replace(/[\\;,]/g, (m) => `\\${m}`).replace(/\n/g, '\\n');
  const lines = ['BEGIN:VCARD', 'VERSION:3.0', `FN:${esc(p.fullname)}`];
  if (p.headline) lines.push(`TITLE:${esc(p.headline)}`);
  if (p.phone) lines.push(`TEL;TYPE=CELL:${p.phone}`);
  if (p.email) lines.push(`EMAIL:${p.email}`);
  if (p.officeAddress) lines.push(`ADR;TYPE=WORK:;;${esc(p.officeAddress)};;;;`);
  lines.push(`URL:${pageUrl}`, 'END:VCARD');
  return lines.join('\r\n');
}

// ---------- Icon (SVG thay FontAwesome) ----------

function Icon({ name, className }: { name: string; className?: string }) {
  const c = cn('h-4 w-4 shrink-0', className);
  const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  switch (name) {
    case 'phone':
      return (
        <svg viewBox="0 0 24 24" className={c} {...stroke}>
          <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z" />
        </svg>
      );
    case 'mail':
      return (
        <svg viewBox="0 0 24 24" className={c} {...stroke}>
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="m3 7 9 6 9-6" />
        </svg>
      );
    case 'pin':
      return (
        <svg viewBox="0 0 24 24" className={c} {...stroke}>
          <path d="M12 21s7-6.3 7-12a7 7 0 1 0-14 0c0 5.7 7 12 7 12Z" />
          <circle cx="12" cy="9" r="2.5" />
        </svg>
      );
    case 'clock':
      return (
        <svg viewBox="0 0 24 24" className={c} {...stroke}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
      );
    case 'check':
      return (
        <svg viewBox="0 0 24 24" className={c} {...stroke}>
          <circle cx="12" cy="12" r="9" />
          <path d="m8.5 12 2.5 2.5 4.5-5" />
        </svg>
      );
    case 'shield':
      return (
        <svg viewBox="0 0 24 24" className={c} {...stroke}>
          <path d="M12 3.5 5 6.5v5c0 4.3 3 7.7 7 9 4-1.3 7-4.7 7-9v-5z" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      );
    case 'card':
      return (
        <svg viewBox="0 0 24 24" className={c} {...stroke}>
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <circle cx="9" cy="11" r="2.2" />
          <path d="M5.8 16.2c.6-1.6 1.8-2.4 3.2-2.4s2.6.8 3.2 2.4M14.5 10h4M14.5 13.5h3" />
        </svg>
      );
    case 'share':
      return (
        <svg viewBox="0 0 24 24" className={c} {...stroke}>
          <circle cx="18" cy="5" r="3" />
          <circle cx="6" cy="12" r="3" />
          <circle cx="18" cy="19" r="3" />
          <path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" />
        </svg>
      );
    case 'search':
      return (
        <svg viewBox="0 0 24 24" className={c} {...stroke}>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
      );
    case 'menu':
      return (
        <svg viewBox="0 0 24 24" className={c} {...stroke}>
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      );
    case 'home':
      return (
        <svg viewBox="0 0 24 24" className={c} {...stroke}>
          <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
        </svg>
      );
    default:
      return null;
  }
}

function SectionTitle({ eyebrow, title, desc }: { eyebrow: string; title: string; desc?: string }) {
  return (
    <div>
      <span className="mb-2 inline-block text-xs font-bold uppercase tracking-widest text-[rgb(var(--pp-600))]">{eyebrow}</span>
      <h2 className="font-display text-2xl font-extrabold text-slate-900 sm:text-3xl">{title}</h2>
      {desc ? <p className="mt-2 max-w-2xl text-sm text-slate-600 sm:text-base">{desc}</p> : null}
    </div>
  );
}

function ContactRow({ icon, label, children }: { icon: string; label: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[rgb(var(--pp-500)/0.15)] text-[rgb(var(--pp-400))]">
        <Icon name={icon} className="h-5 w-5" />
      </div>
      <div className="min-w-0">
        <p className="text-xs text-slate-400">{label}</p>
        <div className="break-words text-sm font-semibold text-white sm:text-base">{children}</div>
      </div>
    </div>
  );
}

// ---------- Trang ----------

export function PersonalProfileView({
  profile: p,
  listings,
  listingTotal,
  preview = false,
}: {
  profile: PublicPersonalProfile;
  listings: ProfileListingCard[];
  listingTotal: number;
  /** Xem trước trong trang soạn hồ sơ: không có nút nổi / toast cố định theo màn hình */
  preview?: boolean;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [q, setQ] = useState('');
  const [type, setType] = useState('all');
  const [sort, setSort] = useState<SortKey>('newest');
  const [toast, setToast] = useState<string | null>(null);

  const zaloPhone = p.zaloPhone || p.phone;
  const callPhone = p.phone || p.zaloPhone;

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2500);
  };

  const pageUrl = () => (typeof window !== 'undefined' ? window.location.href : '');

  const downloadVCard = () => {
    const blob = new Blob([buildVCard(p, pageUrl())], { type: 'text/vcard;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${p.fullname.replace(/\s+/g, '_') || 'lien-he'}.vcf`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Đã tải danh thiếp vCard.');
  };

  const share = async () => {
    const url = pageUrl();
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ title: p.fullname, text: p.headline || 'Hồ sơ cá nhân', url });
        return;
      }
      await navigator.clipboard.writeText(url);
      notify('Đã sao chép đường dẫn hồ sơ.');
    } catch {
      // Người dùng huỷ chia sẻ
    }
  };

  // Badge xác thực: Môi giới (CCCD) / Môi giới chuyên nghiệp (chứng chỉ hành nghề)
  const badge =
    p.brokerLevel >= 2
      ? `Môi giới chuyên nghiệp — có chứng chỉ hành nghề${p.brokerCertificateNumber ? ` (Số: ${p.brokerCertificateNumber})` : ''}`
      : p.brokerLevel === 1
        ? 'Môi giới đã xác thực danh tính'
        : p.posterRole === 'chu_nha'
          ? 'Chủ nhà trên LANDIFI'
          : null;

  // Thẻ số liệu: số năm làm việc (tự khai) + số liệu hệ thống (tin đang đăng, năm tham gia)
  const stats = useMemo(() => {
    const out: Array<{ value: string; label: string; sub: string }> = [];
    if (p.yearsExperience != null) out.push({ value: `${p.yearsExperience}+`, label: 'Năm kinh nghiệm', sub: p.serviceArea || 'Thị trường địa phương' });
    out.push({ value: String(listingTotal), label: 'Tin đang đăng', sub: 'Cập nhật trên LANDIFI' });
    const years = yearsSince(p.memberSince);
    if (years != null) out.push({ value: years < 1 ? '<1' : `${years}`, label: 'Năm tham gia LANDIFI', sub: `Từ ${formatDate(p.memberSince ?? '')}` });
    return out.slice(0, 3);
  }, [p, listingTotal]);

  const types = useMemo(() => [...new Set(listings.map((l) => l.roomType))].sort((a, b) => a.localeCompare(b, 'vi')), [listings]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const rows = listings.filter(
      (l) =>
        (type === 'all' || l.roomType === type) &&
        (!needle || l.title.toLowerCase().includes(needle) || l.address.toLowerCase().includes(needle)),
    );
    const byDate = (x: ProfileListingCard) => Date.parse(x.postedAt) || 0;
    return [...rows].sort((a, b) =>
      sort === 'price-asc'
        ? a.price - b.price
        : sort === 'price-desc'
          ? b.price - a.price
          : sort === 'area-desc'
            ? b.area - a.area
            : byDate(b) - byDate(a),
    );
  }, [listings, q, type, sort]);

  const nav = [
    { href: '#profile', label: 'Hồ sơ' },
    { href: '#listings', label: 'Tin đăng' },
    { href: '#contact', label: 'Liên hệ' },
  ];

  return (
    <div style={profileThemeVars(p.themeColor)} className={cn('scroll-smooth bg-slate-50 text-slate-900 antialiased', !preview && 'min-h-screen')}>
      {/* ===== 1. Thanh điều hướng ===== */}
      <header className="sticky top-0 z-40 border-b border-slate-800 bg-slate-900/95 text-white shadow-lg backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:h-20 sm:px-6 lg:px-8">
          <a href="#profile" className="group flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[rgb(var(--pp-500))] to-[rgb(var(--pp-700))] font-display text-lg font-extrabold shadow-md shadow-[color:rgb(var(--pp-600)/0.2)] transition-transform group-hover:scale-105">
              {initials(p.fullname)}
            </div>
            <div>
              <span className="block font-display text-base font-bold leading-tight tracking-tight sm:text-lg">
                {brandName(p.fullname)} <span className="text-[rgb(var(--pp-500))]">LANDIFI</span>
              </span>
              <span className="block max-w-[220px] truncate text-[11px] uppercase tracking-wider text-slate-400">
                {p.headline || 'Hồ sơ cá nhân'}
              </span>
            </div>
          </a>
          <nav className="hidden items-center gap-8 text-sm font-medium text-slate-300 md:flex">
            {nav.map((n) => (
              <a key={n.href} href={n.href} className="py-2 transition-colors hover:text-[rgb(var(--pp-400))]">
                {n.label}
              </a>
            ))}
          </nav>
          <div className="hidden items-center gap-3 sm:flex">
            {zaloPhone ? (
              <a
                href={zaloHref(zaloPhone)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-sm font-medium text-slate-200 transition-all hover:bg-slate-700"
              >
                <span className="flex h-5 w-8 items-center justify-center rounded-md bg-sky-500 text-[10px] font-extrabold text-white">Zalo</span>
                Nhắn Zalo
              </a>
            ) : null}
            {callPhone ? (
              <a
                href={`tel:${callPhone}`}
                className="inline-flex items-center gap-2 rounded-xl bg-[rgb(var(--pp-600))] px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-[color:rgb(var(--pp-600)/0.25)] transition-all hover:bg-[rgb(var(--pp-500))]"
              >
                <Icon name="phone" className="animate-pulse" /> Gọi tư vấn
              </a>
            ) : null}
          </div>
          <button
            type="button"
            aria-label="Mở menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
            className="rounded-xl bg-slate-800 p-2.5 text-slate-200 hover:bg-slate-700 hover:text-white md:hidden"
          >
            <Icon name="menu" className="h-5 w-5" />
          </button>
        </div>
        {menuOpen ? (
          <div className="space-y-3 border-t border-slate-800 bg-slate-900 px-4 pb-5 pt-3 md:hidden">
            {nav.map((n) => (
              <a
                key={n.href}
                href={n.href}
                onClick={() => setMenuOpen(false)}
                className="block rounded-xl px-3 py-2.5 font-medium text-slate-200 hover:bg-slate-800 hover:text-[rgb(var(--pp-400))]"
              >
                {n.label}
              </a>
            ))}
          </div>
        ) : null}
      </header>

      {/* ===== 2. Hồ sơ ===== */}
      <section id="profile" style={HERO_PATTERN} className="relative overflow-hidden pb-16 pt-10 text-white sm:pb-20 sm:pt-14">
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-[rgb(var(--pp-600)/0.1)] blur-3xl" />
        <div className="pointer-events-none absolute bottom-0 left-10 h-72 w-72 rounded-full bg-sky-500/10 blur-3xl" />
        <div className="relative z-10 mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8">
          <div className="space-y-6 lg:col-span-7">
            {badge ? (
              <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-[rgb(var(--pp-500)/0.3)] bg-[rgb(var(--pp-500)/0.15)] px-3.5 py-1.5 text-xs font-semibold text-[rgb(var(--pp-300))] sm:text-sm">
                <Icon name="check" className="text-[rgb(var(--pp-400))]" /> {badge}
              </div>
            ) : null}
            <div>
              <h1 className="font-display text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl lg:text-5xl">{p.fullname}</h1>
              {p.headline ? <p className="mt-2 text-lg font-semibold text-[rgb(var(--pp-400))] sm:text-xl">{p.headline}</p> : null}
              {p.serviceArea ? (
                <div className="mt-3 flex items-center gap-2 text-sm text-slate-300 sm:text-base">
                  <Icon name="pin" className="text-[rgb(var(--pp-500))]" />
                  <span>
                    Khu vực hoạt động: <strong className="font-medium text-white">{p.serviceArea}</strong>
                  </span>
                </div>
              ) : null}
            </div>
            {p.bio ? <p className="max-w-2xl whitespace-pre-line text-sm leading-relaxed text-slate-300 sm:text-base">{p.bio}</p> : null}

            <div className="grid grid-cols-3 gap-3 pt-1 sm:gap-4">
              {stats.map((s) => (
                <div key={s.label} className="rounded-2xl border border-slate-700/80 bg-slate-800/80 p-3.5 backdrop-blur-sm sm:p-5">
                  <div className="font-display text-2xl font-extrabold text-[rgb(var(--pp-400))] sm:text-3xl">{s.value}</div>
                  <div className="mt-1 text-xs font-medium text-slate-200 sm:text-sm">{s.label}</div>
                  <div className="mt-0.5 hidden truncate text-xs text-slate-400 sm:block">{s.sub}</div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              {callPhone ? (
                <a href={`tel:${callPhone}`} className="inline-flex items-center gap-2.5 rounded-xl bg-[rgb(var(--pp-600))] px-5 py-3 text-sm font-semibold shadow-lg shadow-[color:rgb(var(--pp-600)/0.25)] transition-all hover:bg-[rgb(var(--pp-500))]">
                  <Icon name="phone" /> {formatPhone(callPhone)}
                </a>
              ) : null}
              {zaloPhone ? (
                <a href={zaloHref(zaloPhone)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2.5 rounded-xl bg-sky-600 px-5 py-3 text-sm font-semibold shadow-lg shadow-sky-600/20 transition-all hover:bg-sky-500">
                  Chat Zalo
                </a>
              ) : null}
              {p.email ? (
                <a href={`mailto:${p.email}`} className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-sm font-medium text-slate-100 transition-all hover:bg-slate-700">
                  <Icon name="mail" className="text-[rgb(var(--pp-400))]" /> Gửi Email
                </a>
              ) : null}
              <button type="button" onClick={downloadVCard} className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-3 text-sm font-medium transition-all hover:bg-white/15">
                <Icon name="card" className="text-[rgb(var(--pp-400))]" /> Lưu danh bạ (vCard)
              </button>
              <button type="button" onClick={share} className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-3 text-sm font-medium transition-all hover:bg-white/15">
                <Icon name="share" className="text-[rgb(var(--pp-400))]" /> Chia sẻ
              </button>
            </div>
          </div>

          {/* Ảnh chân dung */}
          <div className="lg:col-span-5">
            <div className="relative mx-auto max-w-md">
              <div className="absolute -inset-2 rounded-3xl bg-gradient-to-tr from-[rgb(var(--pp-600)/0.4)] via-slate-700/20 to-sky-500/30 blur-sm" />
              <div className="relative overflow-hidden rounded-3xl border border-slate-700/80 bg-slate-800 shadow-2xl">
                <div className="relative aspect-[4/4.3] w-full overflow-hidden bg-slate-800">
                  {p.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.avatarUrl} alt={`Chân dung ${p.fullname}`} className="h-full w-full object-cover object-top" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-700 to-slate-900 font-display text-7xl font-extrabold text-[rgb(var(--pp-400)/0.8)]">
                      {initials(p.fullname)}
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-transparent to-transparent opacity-80" />
                  {p.commitment ? (
                    <div className="absolute bottom-4 left-4 right-4 rounded-2xl border border-slate-700/80 bg-slate-900/90 p-4 backdrop-blur-md">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wider text-[rgb(var(--pp-400))]">Cam kết dịch vụ</p>
                          <p className="mt-0.5 text-sm font-medium">{p.commitment}</p>
                        </div>
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[rgb(var(--pp-500)/0.3)] bg-[rgb(var(--pp-500)/0.2)] text-[rgb(var(--pp-400))]">
                          <Icon name="shield" className="h-5 w-5" />
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>
                <div className="flex items-center justify-between bg-slate-900/60 px-5 py-4 text-xs text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 animate-ping rounded-full bg-emerald-400" />
                    <span className="font-medium text-emerald-400">Đang sẵn sàng tư vấn</span>
                  </span>
                  <span>
                    Mã cá nhân: <strong className="font-mono text-white">{p.publicCode.slice(0, 6)}…</strong>
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===== 3. Tin đăng ===== */}
      <section id="listings" className="scroll-mt-20 bg-slate-50 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8">
            <SectionTitle
              eyebrow="Tin đăng đang hiển thị"
              title="Danh sách tin đăng"
              desc={`Toàn bộ tin đăng đang hiển thị của ${p.fullname} trên LANDIFI — bấm vào tin để xem chi tiết, bản đồ và liên hệ.`}
            />
          </div>

          <div className="mb-8 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm sm:p-5">
            <div className="grid grid-cols-1 items-center gap-4 lg:grid-cols-12">
              <div className="relative lg:col-span-6">
                <Icon name="search" className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Tìm theo tiêu đề, phường, quận…"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm placeholder-slate-400 focus:border-[rgb(var(--pp-500))] focus:outline-none focus:ring-2 focus:ring-[rgb(var(--pp-500)/0.4)]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3 lg:col-span-6">
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                  aria-label="Loại hình"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium focus:border-[rgb(var(--pp-500))] focus:outline-none focus:ring-2 focus:ring-[rgb(var(--pp-500)/0.4)]"
                >
                  <option value="all">Tất cả loại hình</option>
                  {types.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value as SortKey)}
                  aria-label="Sắp xếp"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium focus:border-[rgb(var(--pp-500))] focus:outline-none focus:ring-2 focus:ring-[rgb(var(--pp-500)/0.4)]"
                >
                  <option value="newest">Mới cập nhật</option>
                  <option value="price-asc">Giá: Thấp đến Cao</option>
                  <option value="price-desc">Giá: Cao đến Thấp</option>
                  <option value="area-desc">Diện tích lớn nhất</option>
                </select>
              </div>
            </div>
            <div className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-500 sm:text-sm">
              Hiển thị <strong className="font-bold text-slate-900">{filtered.length}</strong> / {listings.length} tin đăng
              {listingTotal > listings.length ? ` (tổng ${listingTotal})` : ''}
            </div>
          </div>

          {filtered.length > 0 ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((l) => (
                <Link
                  key={l.id}
                  href={l.href}
                  className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-xl"
                >
                  <div className="relative aspect-[16/10] overflow-hidden bg-slate-100">
                    {l.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={l.image} alt={l.title} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                    ) : (
                      <div className="flex h-full items-center justify-center text-slate-300">
                        <Icon name="home" className="h-12 w-12" />
                      </div>
                    )}
                    <span className="absolute left-3 top-3 rounded-lg bg-slate-900/85 px-2.5 py-1 text-xs font-semibold text-white">{l.roomType}</span>
                  </div>
                  <div className="space-y-2 p-4">
                    <p className="font-display text-lg font-extrabold text-[rgb(var(--pp-600))]">
                      {formatPrice(l.price)}
                      <span className="text-sm font-medium text-slate-500">/tháng</span>
                    </p>
                    <h3 className="line-clamp-2 font-semibold text-slate-900 group-hover:text-[rgb(var(--pp-700))]">{l.title}</h3>
                    {l.address ? (
                      <p className="flex items-center gap-1.5 text-xs text-slate-500">
                        <Icon name="pin" className="h-3.5 w-3.5" /> <span className="truncate">{l.address}</span>
                      </p>
                    ) : null}
                    <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-xs text-slate-600">
                      <span>
                        {l.area > 0 ? `${l.area} m²` : '—'}
                        {l.bedrooms ? ` · ${l.bedrooms} PN` : ''}
                      </span>
                      <span>{formatDate(l.postedAt)}</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                <Icon name="search" className="h-6 w-6" />
              </div>
              <h3 className="mt-4 font-display text-lg font-bold text-slate-900">
                {listings.length ? 'Không tìm thấy tin đăng phù hợp' : 'Chưa có tin đăng đang hiển thị'}
              </h3>
              {listings.length ? (
                <button
                  type="button"
                  onClick={() => {
                    setQ('');
                    setType('all');
                    setSort('newest');
                  }}
                  className="mt-4 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
                >
                  Xem tất cả tin đăng
                </button>
              ) : null}
            </div>
          )}
        </div>
      </section>

      {/* ===== 4. Liên hệ ===== */}
      <section id="contact" className="scroll-mt-20 bg-slate-50 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 overflow-hidden rounded-3xl bg-slate-900 p-6 text-white shadow-2xl sm:p-10 lg:grid-cols-2">
            <div className="space-y-6">
              <div>
                <span className="mb-2 inline-block text-xs font-bold uppercase tracking-widest text-[rgb(var(--pp-400))]">Kết nối trực tiếp</span>
                <h2 className="font-display text-2xl font-extrabold sm:text-3xl">Liên hệ với {p.fullname}</h2>
                <p className="mt-2 text-sm text-slate-300">Gọi điện, nhắn Zalo hoặc lưu danh thiếp để được tư vấn nhanh nhất.</p>
              </div>
              <div className="space-y-4">
                {callPhone ? (
                  <ContactRow icon="phone" label="Hotline / Zalo">
                    <a href={`tel:${callPhone}`} className="hover:text-[rgb(var(--pp-400))]">
                      {formatPhone(callPhone)}
                    </a>
                  </ContactRow>
                ) : null}
                {p.email ? (
                  <ContactRow icon="mail" label="Email">
                    <a href={`mailto:${p.email}`} className="hover:text-[rgb(var(--pp-400))]">
                      {p.email}
                    </a>
                  </ContactRow>
                ) : null}
                {p.officeAddress ? (
                  <ContactRow icon="pin" label="Văn phòng giao dịch">
                    {p.officeAddress}
                  </ContactRow>
                ) : null}
                {p.workingHours ? (
                  <ContactRow icon="clock" label="Thời gian làm việc">
                    {p.workingHours}
                  </ContactRow>
                ) : null}
              </div>
            </div>
            <div className="flex flex-col justify-center gap-3 rounded-2xl border border-slate-700 bg-slate-800/60 p-6">
              <p className="font-display text-lg font-bold">Lưu & chia sẻ hồ sơ</p>
              <p className="text-sm text-slate-300">
                Mã cá nhân: <span className="font-mono font-semibold text-[rgb(var(--pp-400))]">{p.publicCode}</span>
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <button type="button" onClick={downloadVCard} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[rgb(var(--pp-600))] px-4 py-3 text-sm font-semibold hover:bg-[rgb(var(--pp-500))]">
                  <Icon name="card" /> Tải danh thiếp vCard
                </button>
                <button type="button" onClick={share} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-600 bg-slate-800 px-4 py-3 text-sm font-semibold hover:bg-slate-700">
                  <Icon name="share" /> Chia sẻ hồ sơ
                </button>
              </div>
              {zaloPhone ? (
                <a href={zaloHref(zaloPhone)} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-3 text-sm font-semibold hover:bg-sky-500">
                  Nhắn Zalo ngay
                </a>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {/* ===== Footer ===== */}
      <footer className="border-t border-slate-800 bg-slate-900 py-6 text-sm text-slate-400">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 sm:flex-row sm:px-6 lg:px-8">
          <span>
            © {new Date().getFullYear()} <strong className="text-slate-200">{p.fullname}</strong> · Hồ sơ trên{' '}
            <Link href="/" className="font-semibold text-[rgb(var(--pp-400))] hover:underline">
              LANDIFI
            </Link>
          </span>
          <div className="flex gap-5">
            {nav.map((n) => (
              <a key={n.href} href={n.href} className="hover:text-[rgb(var(--pp-400))]">
                {n.label}
              </a>
            ))}
          </div>
        </div>
      </footer>

      {/* ===== Nút liên hệ nổi (điện thoại) ===== */}
      {callPhone && !preview ? (
        <div className="fixed bottom-4 right-4 z-40 flex flex-col gap-2 sm:hidden">
          {zaloPhone ? (
            <a href={zaloHref(zaloPhone)} target="_blank" rel="noreferrer" aria-label="Chat Zalo" className="flex h-12 w-12 items-center justify-center rounded-full bg-sky-500 text-[11px] font-extrabold text-white shadow-lg">
              Zalo
            </a>
          ) : null}
          <a href={`tel:${callPhone}`} aria-label="Gọi điện" className="flex h-12 w-12 items-center justify-center rounded-full bg-[rgb(var(--pp-600))] text-white shadow-lg">
            <Icon name="phone" className="h-5 w-5" />
          </a>
        </div>
      ) : null}

      {toast ? (
        <div role="status" className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white shadow-xl">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
