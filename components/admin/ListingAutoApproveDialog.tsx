'use client';

import { useState } from 'react';

/** Trạng thái duyệt tin tự động của người đăng (API /account/admin/users) */
export type ListingAutoApproveInfo = {
  enabled: boolean;
  grantedAt: string | null;
  note: string | null;
};

export type ListingAutoApproveSubject = {
  id: number;
  fullname: string;
  email?: string | null;
  phone?: string | null;
  listingAutoApprove?: ListingAutoApproveInfo | null;
};

function formatDt(iso: string) {
  try {
    return new Date(iso).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
  } catch {
    return iso;
  }
}

/** Cấp / thu hồi duyệt tin tự động: bật cần xác nhận đã ký cam kết; ghi chú số / ngày ký để tra cứu */
export function ListingAutoApproveDialog({
  user,
  action,
  state,
  onClose,
}: {
  user: ListingAutoApproveSubject;
  action: (formData: FormData) => void;
  state: { ok: boolean; error: string | null; message: string | null };
  onClose: () => void;
}) {
  const current = user.listingAutoApprove;
  const enabled = current?.enabled === true;
  const [committed, setCommitted] = useState(false);
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-md rounded-xl bg-white shadow-xl" role="dialog" aria-modal="true">
        <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
            <p className="text-lg font-semibold text-slate-900">Duyệt tin tự động</p>
            <p className="truncate text-sm text-slate-600">
              {user.fullname || '—'}
              {user.email || user.phone ? ` · ${user.email || user.phone}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md px-2 py-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          >
            Đóng
          </button>
        </div>

        <form action={action} className="space-y-4 px-5 py-4 text-sm">
          <input type="hidden" name="accountId" value={String(user.id)} />
          <input type="hidden" name="enabled" value={enabled ? '0' : '1'} />

          <div
            className={`rounded-lg border px-3 py-2.5 ${
              enabled
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-slate-200 bg-slate-50 text-slate-700'
            }`}
          >
            <p className="font-semibold">{enabled ? '✓ Đang duyệt tin tự động' : 'Đang kiểm duyệt thường'}</p>
            <p className="mt-0.5 text-xs leading-relaxed">
              {enabled
                ? `Tin tạo mới / cập nhật của người này được duyệt ngay${
                    current?.grantedAt ? ` (cấp lúc ${formatDt(current.grantedAt)})` : ''
                  }. Tắt → tin gửi sau đó lại chờ admin duyệt.`
                : 'Tin tạo mới / cập nhật phải chờ admin duyệt. Bật → duyệt ngay khi gửi, không vào hàng chờ.'}
            </p>
          </div>

          <label className="block space-y-1.5">
            <span className="font-medium text-slate-700">Ghi chú cam kết</span>
            <textarea
              name="note"
              rows={3}
              maxLength={500}
              defaultValue={current?.note ?? ''}
              placeholder="VD: Cam kết số 12/2026, ký ngày 03/12/2026 — chịu trách nhiệm nội dung tin đăng"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </label>

          {!enabled ? (
            <label className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-amber-900">
              <input
                type="checkbox"
                name="committed"
                value="1"
                checked={committed}
                onChange={(e) => setCommitted(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-amber-400"
              />
              <span className="text-xs leading-relaxed">
                Người đăng đã ký cam kết với admin về nội dung tin đăng. Tin vẫn phải đủ hạn mức gói và xác thực môi
                giới (nếu là môi giới); có thể bị báo cáo / ẩn như tin thường.
              </span>
            </label>
          ) : null}

          {state.error ? <p className="text-sm text-red-600">{state.error}</p> : null}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={!enabled && !committed}
              className={`rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 ${
                enabled ? 'bg-rose-600 hover:bg-rose-700' : 'bg-brand-600 hover:bg-teal-900'
              }`}
            >
              {enabled ? 'Tắt duyệt tự động' : 'Bật duyệt tự động'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
