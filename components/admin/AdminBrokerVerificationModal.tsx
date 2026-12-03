'use client';

import { getAdminBrokerVerificationAction } from '@/app/actions/broker-verification.actions';
import { AdminBrokerVerificationDetail } from '@/components/admin/AdminBrokerVerificationDetail';
import { NotificationBanner, ToastNotification } from '@/components/ui/NotificationToast';
import {
  BROKER_STATUS_LABEL,
  BROKER_STATUS_TONE,
  brokerLevelLabel,
  type AdminBrokerDetail,
} from '@/lib/broker-verification';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

/**
 * Nút "Duyệt / Xem" ở danh sách hồ sơ → mở modal kiểm tra chi tiết (đối chiếu, ảnh, duyệt / từ chối có lý do).
 * Xử lý xong: đóng modal, báo kết quả và làm mới danh sách.
 */
export function AdminBrokerVerificationModal({ id, status }: { id: number; status: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [item, setItem] = useState<AdminBrokerDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const r = await getAdminBrokerVerificationAction(id);
    setItem(r.item);
    setError(r.item ? null : r.error || 'Không tải được hồ sơ.');
    setLoading(false);
  }, [id]);

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    void load();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, load, close]);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="font-semibold text-teal-700 hover:underline">
        {status === 'PENDING' ? 'Duyệt →' : 'Xem →'}
      </button>
      <ToastNotification message={toast} tone="success" title="Xác thực chủ nhà / môi giới" />

      {open ? (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-2 text-left sm:p-4">
          <button type="button" aria-label="Đóng" className="absolute inset-0 bg-slate-900/60" onClick={close} />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={`bv-modal-${id}`}
            className="relative z-10 flex max-h-[calc(100dvh-1rem)] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-slate-50 shadow-2xl sm:max-h-[calc(100dvh-2rem)]"
          >
            <div className="flex items-center gap-3 border-b border-slate-200 bg-white px-5 py-3">
              <div className="min-w-0 flex-1">
                <h2 id={`bv-modal-${id}`} className="truncate text-base font-bold text-slate-900">
                  Kiểm tra hồ sơ #{id}
                  {item ? ` — ${brokerLevelLabel(item.requestedLevel)}` : ''}
                </h2>
                <p className="text-xs text-slate-500">
                  Đối chiếu thông tin khai với ảnh giấy tờ trước khi duyệt / từ chối.
                </p>
              </div>
              {item ? (
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${BROKER_STATUS_TONE[item.status]}`}>
                  {BROKER_STATUS_LABEL[item.status]}
                </span>
              ) : null}
              <a
                href={`/admin/broker-verifications/${id}`}
                className="hidden text-xs font-semibold text-slate-500 hover:text-teal-700 hover:underline sm:inline"
              >
                Trang riêng ↗
              </a>
              <button
                type="button"
                onClick={close}
                aria-label="Đóng"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
              {loading && !item ? (
                <p className="py-16 text-center text-sm text-slate-500">Đang tải hồ sơ…</p>
              ) : item ? (
                <AdminBrokerVerificationDetail
                  key={item.id}
                  item={item}
                  variant="modal"
                  onDone={(msg) => {
                    setToast(msg);
                    setOpen(false);
                    setItem(null);
                    router.refresh();
                  }}
                />
              ) : (
                <NotificationBanner tone="error" message={error} />
              )}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
