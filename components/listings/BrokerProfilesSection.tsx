import Link from 'next/link';

import type { PublicBrokerCard } from '@/app/actions/personal-profile.actions';
import { BrokerCard } from '@/components/listings/BrokerCard';
import { BROKER_DIRECTORY_PATH } from '@/lib/broker-profile';

const PREVIEW_COUNT = 6;

/**
 * Mục "Hồ sơ môi giới" ở cuối trang tin đăng: tên, cấp xác thực, chức danh, khu vực và kinh nghiệm
 * của các môi giới đã công khai hồ sơ; bấm vào thẻ để mở hồ sơ, "Xem tất cả" mở danh bạ /moi-gioi.
 */
export function BrokerProfilesSection({ brokers }: { brokers: PublicBrokerCard[] }) {
  if (brokers.length === 0) return null;
  const shown = brokers.slice(0, PREVIEW_COUNT);

  return (
    <section
      aria-labelledby="broker-profiles-heading"
      className="mt-10 rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_2px_14px_rgba(15,23,42,0.04)] sm:p-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id="broker-profiles-heading" className="font-display text-xl font-bold text-slate-900">
            Hồ sơ môi giới
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            {brokers.length} môi giới đã xác thực danh tính và công khai hồ sơ trên LANDIFI.
          </p>
        </div>
        <Link href={BROKER_DIRECTORY_PATH} className="text-sm font-semibold text-[#115E59] hover:underline">
          Xem tất cả {brokers.length > shown.length ? `${brokers.length} ` : ''}môi giới ›
        </Link>
      </div>

      <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((b) => (
          <li key={b.publicCode}>
            <BrokerCard broker={b} />
          </li>
        ))}
      </ul>
    </section>
  );
}
