'use client';

import { deleteUserListingAndRedirectAction } from '@/app/actions/user-listings.actions';
import { DeleteListingDialog } from '@/components/dashboard/listings/DeleteListingDialog';

/** Nút xoá ở trang chi tiết tin của tôi — hộp thoại xác nhận (xoá mềm, chủ tin không khôi phục được) */
export function DeleteListingDetailForm({ id, title }: { id: string; title: string }) {
  return (
    <DeleteListingDialog
      id={id}
      title={title}
      action={deleteUserListingAndRedirectAction}
      triggerClassName="w-full rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-100"
      triggerTitle="Xóa tin đăng"
    >
      Xóa tin đăng
    </DeleteListingDialog>
  );
}
