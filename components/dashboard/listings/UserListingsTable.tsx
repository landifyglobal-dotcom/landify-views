import {
  USER_LISTING_STATUS_LABEL,
  posterTypeLabel,
  type UserListing,
} from '@/lib/user-listings';
import { formatListingDate, formatVnd } from '@/lib/sample-room-listings';
import { vacancyLabel } from '@/lib/listing-zones';
import { ListingThumb } from '@/components/dashboard/listings/ListingThumb';
import { ListingRowActions } from '@/components/dashboard/listings/ListingRowActions';
import Link from 'next/link';

function StatusBadge({ status }: { status: UserListing['status'] }) {
  const styles: Record<UserListing['status'], string> = {
    pending: 'bg-amber-50 text-amber-800 border-amber-200',
    active: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    expired: 'bg-slate-100 text-slate-600 border-slate-200',
    rejected: 'bg-rose-50 text-rose-800 border-rose-200',
    draft: 'bg-slate-50 text-slate-700 border-slate-200',
  };
  return (
    <span className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${styles[status]}`}>
      {USER_LISTING_STATUS_LABEL[status]}
    </span>
  );
}

function canRenewListing(item: UserListing) {
  return item.status === 'active' || item.status === 'expired';
}

/** Dòng phụ dưới nhãn trạng thái: hạn còn lại / ngày hết hạn / ngày tạo */
function ValidityText({ item }: { item: UserListing }) {
  if (item.status !== 'active' && item.status !== 'expired') {
    return <>Tạo {formatListingDate(item.postedAt)}</>;
  }
  const end = new Date(item.expiresAt).getTime();
  if (!Number.isFinite(end)) return null;
  const daysLeft = Math.ceil((end - Date.now()) / 86_400_000);
  if (daysLeft < 0 || item.isExpired) return <>{formatListingDate(item.expiresAt)}</>;
  return (
    <>
      <span className="hidden sm:inline">Đến {formatListingDate(item.expiresAt)} · c</span>
      <span className="sm:hidden">C</span>òn {daysLeft} ngày
    </>
  );
}

/** Tin đăng | Giá | Trạng thái; hàng thao tác nằm riêng bên dưới */
const ROW_GRID = 'lg:grid-cols-[minmax(0,1fr)_8.5rem_11.5rem]';

export function UserListingsTable({
  listings,
  renewHint = 'theo gói đang dùng',
}: {
  listings: UserListing[];
  /** Hạn mới khi gia hạn — theo gói cước (vd "đến 29/12/2026" / "không thời hạn") */
  renewHint?: string;
}) {

  if (listings.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center shadow-sm">
        <p className="text-base font-semibold text-slate-900">Chưa có tin đăng nào</p>
        <p className="mt-1 text-sm text-slate-600">Tạo tin đầu tiên để bắt đầu cho thuê trên bản đồ Cần Thơ.</p>
        <Link
          href="/dashboard/tin-dang?tab=dang-tin"
          className="mt-5 inline-flex rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
        >
          Đăng tin mới
        </Link>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <div
        className={`hidden gap-4 rounded-t-xl border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-[11px] font-semibold tracking-wide text-slate-500 uppercase lg:grid ${ROW_GRID}`}
      >
        <span>Tin đăng</span>
        <span>Giá</span>
        <span>Trạng thái</span>
      </div>
      <ul className="divide-y divide-slate-100">
        {listings.map((item) => {
          const vacancy = vacancyLabel(item);
          const place = [item.ward, item.district].filter((v) => v && v !== '—').join(', ');
          return (
            <li
              key={item.id}
              className={`grid grid-cols-2 items-center gap-x-4 gap-y-2.5 px-4 py-3 transition hover:bg-slate-50/70 ${ROW_GRID}`}
            >
              <div className="col-span-2 flex min-w-0 items-center gap-3 lg:col-span-1">
                <ListingThumb
                  src={item.coverImage || item.images[0]}
                  alt={item.title}
                  href={`/dashboard/tin-dang/${item.id}`}
                />
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/dashboard/tin-dang/${item.id}`}
                    title={item.title}
                    className="block truncate text-sm font-semibold text-slate-900 hover:text-teal-700"
                  >
                    {item.title}
                  </Link>
                  <p className="mt-0.5 truncate text-xs text-slate-500">
                    {[place, item.roomType, posterTypeLabel(item.posterType)].filter(Boolean).join(' · ')}
                  </p>
                  {item.isMultiZone ? (
                    <p className={`mt-1 text-xs font-medium ${item.isFull ? 'text-slate-500' : 'text-[#0F766E]'}`}>
                      {item.zones?.length ? `${item.zones.length} khu` : 'Nhiều khu'}
                      {vacancy ? ` · ${vacancy}` : ''}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="min-w-0 text-sm font-semibold whitespace-nowrap text-slate-800 tabular-nums">
                {formatVnd(item.price)}
                {item.isMultiZone && item.priceMax != null && item.priceMax > item.price ? (
                  <span className="block text-xs font-medium text-slate-500">đến {formatVnd(item.priceMax)}</span>
                ) : null}
              </div>

              <div className="min-w-0 text-right lg:text-left">
                <StatusBadge status={item.status} />
                <p className="mt-1 text-xs text-slate-500">
                  <ValidityText item={item} />
                </p>
              </div>

              {/* Canh thẳng với tiêu đề: rộng ảnh 5.5rem + khoảng cách 0.75rem */}
              <div className="col-span-full lg:pl-[6.25rem]">
                <ListingRowActions
                  id={item.id}
                  title={item.title}
                  isMultiZone={Boolean(item.isMultiZone)}
                  canRenew={canRenewListing(item)}
                  renewHint={renewHint}
                  renewFirst={item.status === 'expired' || Boolean(item.isExpired)}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
