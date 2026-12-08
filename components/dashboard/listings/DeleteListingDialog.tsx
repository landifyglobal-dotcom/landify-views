'use client';

import { useRef, type ReactNode } from 'react';
import { useFormStatus } from 'react-dom';

function ConfirmButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:cursor-wait disabled:opacity-60"
    >
      {pending ? 'Đang xoá…' : 'Xoá tin'}
    </button>
  );
}

/** Nút xoá tin + hộp thoại xác nhận: xoá là gỡ hẳn khỏi phía chủ tin (xoá mềm, chỉ quản trị viên khôi phục) */
export function DeleteListingDialog({
  id,
  title,
  action,
  triggerClassName,
  triggerTitle,
  children,
}: {
  id: string;
  title: string;
  action: (formData: FormData) => void | Promise<void>;
  triggerClassName: string;
  triggerTitle?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  return (
    <>
      <button
        type="button"
        className={triggerClassName}
        title={triggerTitle}
        aria-label={triggerTitle ?? `Xoá tin ${title}`}
        onClick={() => ref.current?.showModal()}
      >
        {children}
      </button>
      <dialog
        ref={ref}
        onClick={(e) => {
          if (e.target === ref.current) ref.current?.close();
        }}
        className="w-[min(92vw,30rem)] rounded-2xl border border-slate-200 bg-white p-0 text-left text-slate-900 shadow-xl [color-scheme:light] backdrop:bg-slate-900/50"
      >
        <div className="space-y-3 p-5">
          <h2 className="text-base font-semibold text-slate-900">Xoá tin “{title}”?</h2>
          <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[13px] leading-5 text-rose-800">
            Tin bị gỡ khỏi trang và khỏi danh sách của bạn ngay. <strong>Không thể xem lại hay khôi phục</strong> tin
            đã xoá.
          </p>
        </div>
        <form action={action} className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50 px-5 py-3">
          <input type="hidden" name="id" value={id} />
          <button
            type="button"
            onClick={() => ref.current?.close()}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            Giữ lại
          </button>
          <ConfirmButton />
        </form>
      </dialog>
    </>
  );
}
