'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { useFormStatus } from 'react-dom';
import {
  deleteUserListingAction,
  renewUserListingAction,
} from '@/app/actions/user-listings.actions';
import { DeleteListingDialog } from '@/components/dashboard/listings/DeleteListingDialog';

const btnBase =
  'inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[13px] font-medium whitespace-nowrap transition disabled:cursor-wait disabled:opacity-60 sm:flex-none';
const neutralCls = `${btnBase} border-slate-300 bg-white text-slate-700 hover:bg-slate-50`;
const tealCls = `${btnBase} border-teal-200 bg-[#F0FDFA] text-[#115E59] hover:bg-[#CCFBF1]`;
/** Gia hạn khi tin sắp hết hạn — tông hổ phách, khớp cảnh báo "còn N ngày" */
const warnCls = `${btnBase} border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100`;
const primaryCls = `${btnBase} border-teal-700 bg-teal-700 text-white hover:bg-teal-800`;
/** Xóa: nút icon vuông, nhỏ gọn ở cuối hàng — tránh bấm nhầm (vẫn hỏi xác nhận) */
const dangerIconCls =
  'inline-flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:cursor-wait disabled:opacity-60';
/** Gia hạn: mobile chiếm trọn 1 hàng phía trên; từ sm nằm bên phải cạnh nút Xóa */
const renewSlotCls = 'order-first w-full sm:order-none sm:w-auto';

const ICONS = {
  edit: 'M4 20h4L19 9l-4-4L4 16v4ZM13.5 6.5l4 4',
  rooms: 'M4 20V6l8-3 8 3v14M4 20h16M9 20v-5h6v5M9 10h.01M15 10h.01',
  renew: 'M20 11a8 8 0 0 0-14.3-4.3L4 8.5M4 4v4.5h4.5M4 13a8 8 0 0 0 14.3 4.3l1.7-1.8M20 20v-4.5h-4.5',
  view: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12ZM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  trash: 'M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5',
};

function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-3.5 w-3.5 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={ICONS[name]} />
    </svg>
  );
}

/** Khoá nút trong lúc gửi: bấm đúp "Gia hạn" không bị cộng hạn hai lần */
function SubmitButton({
  className,
  title,
  ariaLabel,
  pendingLabel,
  children,
}: {
  className: string;
  title?: string;
  ariaLabel?: string;
  pendingLabel: string;
  children: ReactNode;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={className} title={title} aria-label={ariaLabel}>
      {pending ? pendingLabel : children}
    </button>
  );
}

/**
 * Gia hạn tính phí: cộng `days` ngày, trừ `priceLand` LAND trong ví (`balance` = số dư hiện tại, null = chưa rõ).
 * Nút chỉ hiện trong `windowDays` ngày cuối trước khi tin hết hạn (hoặc khi đã hết hạn).
 */
export type ListingRenewalOffer = { days: number; priceLand: number; windowDays: number; balance: number | null };

const fmtLand = (n: number) => `${n.toLocaleString('vi-VN')} LAND`;

/**
 * Mọi thao tác của 1 tin hiện sẵn, thứ tự cố định:
 * trái = Sửa · Phòng · Xem; phải = Gia hạn (khi tới hạn) + Xóa (icon).
 * `renewFirst` (tin đã hết hạn) → Gia hạn tô nổi bật.
 */
export function ListingRowActions({
  id,
  code,
  title,
  isMultiZone,
  canRenew,
  renewal,
  renewFirst = false,
}: {
  id: string;
  code?: string;
  title: string;
  isMultiZone: boolean;
  canRenew: boolean;
  renewal: ListingRenewalOffer;
  renewFirst?: boolean;
}) {
  const { days, priceLand, balance } = renewal;
  const paid = priceLand > 0;
  const short = paid && balance !== null && balance < priceLand;
  const priceLabel = paid ? fmtLand(priceLand) : 'miễn phí';

  const renewCls = renewFirst ? primaryCls : warnCls;
  const renew = !canRenew ? null : short ? (
    // Không đủ LAND → dẫn sang nạp LAND thay vì gửi rồi báo lỗi
    <Link
      href="/dashboard/billing/nap"
      className={`${renewCls} ${renewSlotCls}`}
      title={`Gia hạn ${days} ngày cần ${fmtLand(priceLand)} — số dư ${fmtLand(balance ?? 0)}. Bấm để nạp thêm.`}
    >
      <Icon name="renew" />
      Gia hạn · cần {fmtLand(priceLand)}
    </Link>
  ) : (
    <form
      action={renewUserListingAction}
      className={`flex ${renewSlotCls}`}
      onSubmit={(e) => {
        const wallet =
          balance !== null ? `\nSố dư ví: ${fmtLand(balance)} → còn ${fmtLand(balance - priceLand)}.` : '';
        const fee = paid ? `\n\nPhí ${fmtLand(priceLand)}, trừ thẳng vào ví LAND.${wallet}` : '';
        if (!window.confirm(`Gia hạn tin "${title}" thêm ${days} ngày?${fee}`)) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      {code ? <input type="hidden" name="code" value={code} /> : null}
      <SubmitButton
        className={renewCls}
        title={`Gia hạn thêm ${days} ngày · ${priceLabel}${paid ? ' (trừ ví LAND)' : ''}`}
        pendingLabel="Đang gia hạn…"
      >
        <Icon name="renew" />
        Gia hạn {days} ngày · {priceLabel}
      </SubmitButton>
    </form>
  );

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Link href={`/dashboard/tin-dang/${id}/edit`} className={neutralCls}>
        <Icon name="edit" />
        Sửa
      </Link>
      {isMultiZone ? (
        <Link href={`/dashboard/tin-dang/${id}#khu-phong`} className={tealCls} title="Quản lý khu và tình trạng phòng">
          <Icon name="rooms" />
          Phòng
        </Link>
      ) : null}
      <Link href={`/dashboard/tin-dang/${id}`} className={neutralCls}>
        <Icon name="view" />
        Xem
      </Link>
      <span className="hidden flex-1 sm:block" aria-hidden />
      {renew}
      <DeleteListingDialog
        id={id}
        title={title}
        action={deleteUserListingAction}
        triggerClassName={dangerIconCls}
        triggerTitle="Xóa tin"
      >
        <Icon name="trash" />
      </DeleteListingDialog>
    </div>
  );
}
