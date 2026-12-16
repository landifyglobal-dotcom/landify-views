'use client';

import { useState, useTransition } from 'react';
import { setListingRentedAction } from '@/app/actions/user-listings.actions';

/** Chuyển tin phòng lẻ giữa "đã cho thuê" và "còn trống". */
export function ListingRentedButton({
  id,
  title,
  isRented,
  className,
}: {
  id: string;
  title: string;
  isRented: boolean;
  className: string;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const toggle = () => {
    const next = !isRented;
    if (
      next &&
      !window.confirm(
        `Đánh dấu "${title}" đã cho thuê? Tin vẫn hiển thị nhưng xếp cuối danh sách và không nhận đặt lịch xem phòng.`,
      )
    ) {
      return;
    }
    setError(null);
    startTransition(async () => {
      try {
        const result = await setListingRentedAction(id, next);
        setError(result.error);
      } catch {
        setError('Không đổi được trạng thái — thử lại.');
      }
    });
  };

  return (
    <>
      <button
        type="button"
        onClick={toggle}
        disabled={pending}
        className={className}
        title={isRented ? 'Phòng trống lại — mở nhận khách' : 'Đã có người thuê / hết phòng'}
      >
        {pending ? 'Đang lưu…' : isRented ? 'Còn trống lại' : 'Đã cho thuê'}
      </button>
      {error ? (
        <span role="alert" className="w-full text-xs text-rose-600">
          {error}
        </span>
      ) : null}
    </>
  );
}
