'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { useFormStatus } from 'react-dom';
import {
  deleteUserListingAction,
  renewUserListingAction,
} from '@/app/actions/user-listings.actions';
import { ListingRentedButton } from '@/components/dashboard/listings/ListingRentedButton';

const btnBase =
  'inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[13px] font-medium whitespace-nowrap transition disabled:cursor-wait disabled:opacity-60 sm:flex-none';
const neutralCls = `${btnBase} border-slate-300 bg-white text-slate-700 hover:bg-slate-50`;
const tealCls = `${btnBase} border-teal-200 bg-[#F0FDFA] text-[#115E59] hover:bg-[#CCFBF1]`;
const primaryCls = `${btnBase} border-teal-700 bg-teal-700 text-white hover:bg-teal-800`;
const dangerCls = `${btnBase} border-rose-200 bg-white text-rose-600 hover:bg-rose-50`;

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
      className="hidden h-3.5 w-3.5 shrink-0 sm:block"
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
  pendingLabel,
  children,
}: {
  className: string;
  title?: string;
  pendingLabel: string;
  children: ReactNode;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={className} title={title}>
      {pending ? pendingLabel : children}
    </button>
  );
}

/** Mọi thao tác của 1 tin hiện sẵn. Tin hết hạn đưa "Gia hạn" lên đầu. */
export function ListingRowActions({
  id,
  title,
  isMultiZone,
  canRenew,
  renewalDays,
  renewFirst = false,
  isRented = false,
  canToggleRented = false,
}: {
  id: string;
  title: string;
  isMultiZone: boolean;
  canRenew: boolean;
  renewalDays: number;
  renewFirst?: boolean;
  isRented?: boolean;
  canToggleRented?: boolean;
}) {
  const renew = canRenew ? (
    <form action={renewUserListingAction} className="flex flex-1 sm:flex-none">
      <input type="hidden" name="id" value={id} />
      <SubmitButton
        className={renewFirst ? primaryCls : neutralCls}
        title={`Cộng thêm ${renewalDays} ngày hiệu lực (cấu hình hệ thống)`}
        pendingLabel="Đang gia hạn…"
      >
        <Icon name="renew" />
        Gia hạn<span className="hidden sm:inline"> +{renewalDays} ngày</span>
      </SubmitButton>
    </form>
  ) : null;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {renewFirst ? renew : null}
      <Link href={`/dashboard/tin-dang/${id}/edit`} className={neutralCls}>
        <Icon name="edit" />
        Sửa
      </Link>
      {isMultiZone ? (
        <Link
          href={`/dashboard/tin-dang/${id}#khu-phong`}
          className={tealCls}
          title="Quản lý khu và tình trạng phòng"
        >
          <Icon name="rooms" />
          Phòng
        </Link>
      ) : null}
      {renewFirst ? null : renew}
      {canToggleRented ? (
        <ListingRentedButton
          id={id}
          title={title}
          isRented={isRented}
          className={isRented ? primaryCls : tealCls}
        />
      ) : null}
      <Link href={`/dashboard/tin-dang/${id}`} className={neutralCls}>
        <Icon name="view" />
        Xem
      </Link>
      <form
        action={deleteUserListingAction}
        className="flex flex-1 sm:ml-auto sm:flex-none"
        onSubmit={(e) => {
          if (!window.confirm(`Xóa tin "${title}"? Không thể hoàn tác.`)) e.preventDefault();
        }}
      >
        <input type="hidden" name="id" value={id} />
        <SubmitButton className={dangerCls} pendingLabel="Đang xóa…">
          <Icon name="trash" />
          Xóa
        </SubmitButton>
      </form>
    </div>
  );
}
