'use client';

import Link from 'next/link';
import { useCallback, useState } from 'react';
import { CadastralUploadForm } from '@/components/admin/CadastralUploadForm';
import { PlanningModal } from '@/components/admin/PlanningModal';
import {
  PlanningUploadsTable,
  usePlanningUploads,
  type PlanningUploadsListResult,
} from '@/components/admin/PlanningUploadsTable';

/** Trang "Upload dữ liệu địa chính": danh sách các lần tải lên + modal tải lên mới. */
export function AdminCadastralUploadsPanel({
  uploads: initialUploads,
  maxBytes,
  page,
  pageSize,
  openId,
}: {
  uploads: PlanningUploadsListResult;
  maxBytes: number | null;
  page: number;
  pageSize: number;
  /** mở sẵn chi tiết lần upload này (từ ?upload=ID) */
  openId?: number | null;
}) {
  const { uploads, reload, reloading } = usePlanningUploads(initialUploads, page, pageSize);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(() => void reload(), [reload]);
  const close = useCallback(() => setOpen(false), []);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Upload dữ liệu địa chính</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Các lần tải lên file .zip / .geojson. Bấm “Upload dữ liệu” để tải file mới và chọn xã/phường cần build lại
            ranh thửa.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex h-10 items-center rounded-xl bg-[#115E59] px-5 text-sm font-semibold text-white transition hover:brightness-110"
          >
            ＋ Upload dữ liệu
          </button>
          <Link
            href="/admin/cadastral"
            className="inline-flex h-10 items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            ← Tổng quan
          </Link>
          <button
            type="button"
            onClick={refresh}
            disabled={reloading}
            className="inline-flex h-10 items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
          >
            {reloading ? 'Đang tải…' : '↻ Làm mới'}
          </button>
        </div>
      </header>

      <PlanningUploadsTable uploads={uploads} page={page} basePath="/admin/cadastral/upload" openId={openId} onChanged={refresh} />

      {open ? (
        <PlanningModal title="Upload dữ liệu địa chính" locked={busy} onClose={close}>
          <CadastralUploadForm maxBytes={maxBytes} onUploaded={refresh} onBusyChange={setBusy} onClose={close} />
        </PlanningModal>
      ) : null}
    </div>
  );
}
