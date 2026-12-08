import Link from 'next/link';

import type { PublicBrokerCard } from '@/app/actions/personal-profile.actions';
import { brokerLevelText, brokerProfilePath } from '@/lib/broker-profile';
import { seoSlug, wardByCode } from '@/lib/map-seo';

export function brokerInitials(name: string) {
  const parts = name.trim().split(/\s+/);
  return ((parts.at(-2)?.[0] ?? '') + (parts.at(-1)?.[0] ?? '')).toUpperCase() || '?';
}

const PIN = 'M12 21s7-6.3 7-12a7 7 0 1 0-14 0c0 5.7 7 12 7 12Z';

function LocationRow({ children, title }: { children: React.ReactNode; title?: string }) {
  return (
    <li title={title} className="flex items-start gap-2 text-[13px] leading-snug text-slate-600">
      <svg
        viewBox="0 0 24 24"
        className="mt-px h-4 w-4 shrink-0 text-slate-400"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <path d={PIN} />
        <circle cx="12" cy="9" r="2.5" />
      </svg>
      <span className="line-clamp-2 min-w-0">{children}</span>
    </li>
  );
}

/**
 * Thẻ môi giới dùng chung (danh bạ /moi-gioi, trang chủ, trang Tin đăng trọ):
 * dải màu + ảnh đại diện nổi, nhãn cấp xác thực, chức danh, địa chỉ, kinh nghiệm và nút "Xem hồ sơ".
 */
export function BrokerCard({ broker: b, tone = 'teal' }: { broker: PublicBrokerCard; tone?: 'teal' | 'home' }) {
  const ward = wardByCode(b.wardId);
  // Địa chỉ chi tiết (văn phòng giao dịch) + phường/xã của tài khoản — không lặp lại nếu đã ghi sẵn tên phường;
  // chưa có địa chỉ thì hiện phường/xã của tài khoản
  const address = b.officeAddress
    ? ward && !seoSlug(b.officeAddress).includes(ward.slug)
      ? `${b.officeAddress}, ${ward.fullName}`
      : b.officeAddress
    : ward
      ? `${ward.fullName}, Cần Thơ`
      : 'Cần Thơ';
  const pro = b.brokerLevel >= 2;
  const home = tone === 'home';

  return (
    <Link
      href={brokerProfilePath(b)}
      className={`group flex h-full flex-col overflow-hidden rounded-2xl border bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-[0_16px_40px_-14px_rgba(15,23,42,0.3)] ${
        home ? 'border-slate-200 hover:border-sky-200' : 'border-slate-200 hover:border-teal-200'
      }`}
    >
      <div
        className={`relative h-20 ${
          home
            ? 'bg-gradient-to-br from-[#0a2342] via-[#0d2e5c] to-[#1a4a8a]'
            : 'bg-gradient-to-br from-[#0f3d3a] via-[#115e59] to-[#0f766e]'
        }`}
      >
        <div
          className="absolute inset-0 opacity-30"
          style={{
            backgroundImage: 'radial-gradient(rgba(255,255,255,0.35) 1px, transparent 1px)',
            backgroundSize: '14px 14px',
          }}
          aria-hidden
        />
        <span
          className={`absolute top-3 right-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold shadow-sm ${
            pro ? 'bg-amber-300 text-amber-950' : 'bg-white/90 text-slate-800'
          }`}
        >
          <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="m5 12.5 4.5 4.5L19 7.5" />
          </svg>
          {brokerLevelText(b.brokerLevel)}
        </span>
      </div>

      <div className="relative flex flex-1 flex-col px-4 pb-4">
        {/* Ảnh nổi bên trái, tên + chức danh nằm ngay bên phải ảnh */}
        <div className="flex items-start gap-3">
          <span
            className={`-mt-9 flex h-[72px] w-[72px] shrink-0 items-center justify-center overflow-hidden rounded-2xl text-xl font-bold shadow-md ring-4 ring-white ${
              home ? 'bg-sky-50 text-[var(--home-blue)]' : 'bg-teal-50 text-teal-800'
            }`}
          >
            {b.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={b.avatarUrl} alt={b.fullname} loading="lazy" className="h-full w-full object-cover" />
            ) : (
              brokerInitials(b.fullname)
            )}
          </span>
          <div className="min-w-0 flex-1 pt-2">
            <h3
              className={`truncate text-base font-bold text-slate-900 ${
                home ? 'group-hover:text-[var(--home-blue)]' : 'group-hover:text-teal-700'
              }`}
            >
              {b.fullname}
            </h3>
            <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-slate-500">
              {b.headline || 'Môi giới bất động sản'}
            </p>
          </div>
        </div>

        {/* Số liệu: chia đều chiều ngang thẻ */}
        <dl className={`mt-4 grid gap-2 ${b.yearsExperience ? 'grid-cols-2' : 'grid-cols-1'}`}>
          <div className="rounded-xl bg-slate-50 px-3 py-2.5 text-center">
            <dt className="sr-only">Tổng tin đăng</dt>
            <dd className="text-xl font-extrabold text-slate-900 tabular-nums">{b.listingCount}</dd>
            <p className="text-[11px] font-medium text-slate-500">Tin đăng</p>
          </div>
          {b.yearsExperience ? (
            <div className="rounded-xl bg-slate-50 px-3 py-2.5 text-center">
              <dt className="sr-only">Kinh nghiệm</dt>
              <dd className="text-xl font-extrabold text-slate-900 tabular-nums">
                {b.yearsExperience}
                <span className="ml-0.5 text-xs font-semibold text-slate-500">năm</span>
              </dd>
              <p className="text-[11px] font-medium text-slate-500">Kinh nghiệm</p>
            </div>
          ) : null}
        </dl>

        <ul className="mt-3 mb-4">
          <LocationRow title={address}>{address}</LocationRow>
        </ul>

        <span
          className={`mt-auto inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition ${
            home
              ? 'bg-sky-50 text-[var(--home-blue)] group-hover:bg-[var(--home-blue)] group-hover:text-white'
              : 'bg-teal-50 text-teal-800 group-hover:bg-[#115E59] group-hover:text-white'
          }`}
        >
          Xem hồ sơ
          <span aria-hidden className="transition group-hover:translate-x-0.5">
            →
          </span>
        </span>
      </div>
    </Link>
  );
}
