'use client';

import { useState } from 'react';
import { deletePlanningFileUploadAction } from '@/app/actions/admin-planning.actions';
import type { PlanningFileUploadDetail, PlanningUploadDeleteResult } from '@/lib/planning-types';

/**
 * Xoá toàn bộ dữ liệu liên quan tới 1 lần upload (file, mọi vùng, thư mục giải nén). Không hoàn tác nên cần xác nhận 2 bước.
 * Kết quả build (ranh thửa đã build) không bị xoá vì build đọc từ dữ liệu khác, không từ lần upload này.
 */
export function UploadDeleteSection({
  upload,
  onDeleted,
}: {
  upload: PlanningFileUploadDetail;
  onDeleted: (r: PlanningUploadDeleteResult) => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const polygons = upload.items.reduce((n, i) => n + (i.polygonCount ?? 0), 0);
  const what =
    upload.uploadType === 'zip'
      ? `${upload.items.length.toLocaleString('vi-VN')} file .dgn đã giải nén`
      : `${polygons.toLocaleString('vi-VN')} vùng đã lưu`;

  const run = async () => {
    setBusy(true);
    setError(null);
    const res = await deletePlanningFileUploadAction(upload.id);
    setBusy(false);
    if (res.success) onDeleted(res.data);
    else setError(res.error);
  };

  return (
    <section className="mt-5 border-t border-slate-100 pt-4" aria-label="Xoá dữ liệu">
      {error ? <p className="mb-2 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p> : null}
      {confirming ? (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-3 text-sm text-rose-900">
          <p className="font-semibold">Xoá toàn bộ dữ liệu của “{upload.originalFilename}”?</p>
          <p className="mt-1 text-xs">
            Sẽ xoá lần tải lên #{upload.id}, {what}
            {upload.uploadType === 'zip' ? ' và thư mục giải nén' : ''}. Không hoàn tác được. Ranh thửa đã build
            không bị xoá.
          </p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={() => void run()}
              disabled={busy}
              className="inline-flex h-8 items-center rounded-lg bg-rose-700 px-3 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-60"
            >
              {busy ? 'Đang xoá…' : 'Xác nhận xoá'}
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              disabled={busy}
              className="inline-flex h-8 items-center rounded-lg px-3 text-xs font-semibold text-rose-900 hover:bg-rose-100 disabled:opacity-60"
            >
              Hủy
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="inline-flex h-8 items-center rounded-lg border border-rose-200 px-3 text-xs font-semibold text-rose-700 transition hover:bg-rose-50"
        >
          Xoá toàn bộ dữ liệu của lần tải lên này
        </button>
      )}
    </section>
  );
}
