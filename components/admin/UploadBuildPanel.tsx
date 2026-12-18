'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildUploadNowAction,
  getUploadBuildStatusAction,
  scheduleUploadBuildAction,
} from '@/app/actions/admin-planning.actions';
import { BUILD_NOW_MAX, countBuildStates, isBuildActive } from '@/lib/planning-build';
import { formatTime } from '@/lib/planning-format';
import type { UploadBuildRow, UploadBuildState, UploadBuildStatus } from '@/lib/planning-types';

const STATE_UI: Record<UploadBuildState, { label: string; cls: string }> = {
  none: { label: 'Chưa build', cls: 'bg-slate-100 text-slate-600' },
  scheduled: { label: 'Đã hẹn lịch', cls: 'bg-amber-100 text-amber-800' },
  queued: { label: 'Chờ trong hàng đợi', cls: 'bg-sky-100 text-sky-800' },
  running: { label: 'Đang build', cls: 'bg-indigo-100 text-indigo-800' },
  done: { label: 'Đã build', cls: 'bg-emerald-100 text-emerald-800' },
  failed: { label: 'Lỗi', cls: 'bg-rose-100 text-rose-800' },
  cancelled: { label: 'Đã huỷ lịch', cls: 'bg-slate-100 text-slate-600' },
};

const STEP_LABEL: Record<string, string> = {
  export: 'xuất dữ liệu',
  clean: 'làm sạch',
  tippecanoe: 'tạo tile',
  register: 'ghi danh mục',
};

/** Tự làm mới mỗi 4 giây khi còn vị trí đang chạy / chờ */
const POLL_MS = 4000;

/**
 * Trạng thái build ranh thửa của các vị trí gắn với 1 lần upload + nút "Build ngay" / "Hẹn lịch build".
 * Hiển thị trong modal chi tiết lần upload.
 */
export function UploadBuildPanel({ uploadId, total }: { uploadId: number; total: number }) {
  const [status, setStatus] = useState<UploadBuildStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState<null | 'now' | 'schedule'>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmNow, setConfirmNow] = useState(false);
  const alive = useRef(true);
  const reqId = useRef(0);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const load = useCallback(
    async (silent: boolean) => {
      const id = ++reqId.current;
      if (!silent) setLoading(true);
      const res = await getUploadBuildStatusAction(uploadId);
      if (!alive.current || id !== reqId.current) return;
      if (res.success) {
        setStatus(res.data);
        setError(null);
      } else {
        setError(res.error);
      }
      setLoading(false);
    },
    [uploadId],
  );

  useEffect(() => {
    void load(false);
  }, [load]);

  const rows = useMemo(() => status?.rows ?? [], [status]);
  const counts = countBuildStates(rows);
  const active = rows.some(isBuildActive);

  // đang chạy / chờ → tự làm mới đến khi xong
  useEffect(() => {
    if (!active) return;
    const t = setTimeout(() => void load(true), POLL_MS);
    return () => clearTimeout(t);
  }, [active, rows, load]);

  const run = async (kind: 'now' | 'schedule') => {
    setActing(kind);
    setNotice(null);
    setConfirmNow(false);
    const res = await (kind === 'now' ? buildUploadNowAction(uploadId) : scheduleUploadBuildAction(uploadId));
    if (!alive.current) return;
    setActing(null);
    if (res.success) {
      const { started, skipped } = res.data;
      setNotice(
        kind === 'now'
          ? started > 0
            ? `Đã đưa ${started} vị trí vào hàng đợi build${skipped ? `, bỏ qua ${skipped} vị trí đang build / chờ` : ''}.`
            : 'Không có vị trí nào cần build: tất cả đang build hoặc đang chờ trong hàng đợi.'
          : started > 0
            ? `Đã hẹn lịch ${started} vị trí${skipped ? `, bỏ qua ${skipped} vị trí đã có lịch / đã build` : ''}.`
            : 'Không có vị trí nào cần hẹn lịch: tất cả đã có lịch, đang build hoặc đã build.',
      );
      setError(null);
      await load(true);
    } else {
      setError(res.error);
    }
  };

  const canNow = rows.length > 0 && rows.length <= BUILD_NOW_MAX && rows.some((r) => !isBuildActive(r));
  const canSchedule = rows.some((r) => r.state === 'none' || r.state === 'failed' || r.state === 'cancelled');
  const busy = acting !== null;

  return (
    <section className="mt-5 border-t border-slate-100 pt-4" aria-label="Trạng thái build">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-semibold text-slate-900">
          Build ranh thửa <span className="font-normal text-slate-500">· {total} vị trí</span>
        </h4>
        <div className="flex items-center gap-1.5">
          <Link
            href="/admin/cadastral"
            className="rounded-md px-1.5 py-0.5 text-xs font-semibold text-[#115E59] hover:bg-teal-50"
            title="Mở trang tổng quan: hàng đợi và lịch build"
          >
            Hàng đợi build ↗
          </Link>
          <button
            type="button"
            onClick={() => void load(false)}
            disabled={loading || busy}
            className="rounded-md px-1.5 py-0.5 text-xs font-semibold text-[#115E59] hover:bg-teal-50 disabled:text-slate-400"
          >
            {loading ? 'Đang tải…' : '↻ Làm mới'}
          </button>
        </div>
      </div>

      {error ? <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{error}</p> : null}
      {notice ? <p className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{notice}</p> : null}

      {!status && loading ? (
        <p className="py-4 text-center text-sm text-slate-500">Đang tải trạng thái build…</p>
      ) : status ? (
        <>
          <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
            {(Object.keys(STATE_UI) as UploadBuildState[])
              .filter((k) => counts[k] > 0)
              .map((k) => (
                <span key={k}>
                  <span className={`mr-1 rounded-full px-1.5 py-0.5 font-semibold ${STATE_UI[k].cls}`}>
                    {counts[k]}
                  </span>
                  {STATE_UI[k].label.toLowerCase()}
                </span>
              ))}
            {active ? <span className="text-indigo-600">· tự làm mới…</span> : null}
          </p>

          {status.scheduler && (counts.scheduled > 0 || counts.none > 0) ? (
            <p className="mt-1 text-[11px] text-slate-400">
              {status.scheduler.enabled
                ? status.scheduler.inWindow
                  ? 'Đang trong khung giờ build theo lịch.'
                  : `Lịch hẹn chạy trong khung giờ thấp tải${
                      status.scheduler.windows.length ? ` (${status.scheduler.windows.join(', ')})` : ''
                    }${status.scheduler.nextStartAt ? `, kế tiếp ${formatTime(status.scheduler.nextStartAt)}` : ''}.`
                : 'Bộ hẹn lịch build của dịch vụ đang tắt — lịch hẹn sẽ không tự chạy.'}
            </p>
          ) : null}

          <ul className="mt-2 max-h-56 divide-y divide-slate-50 overflow-y-auto rounded-lg border border-slate-200">
            {rows.map((r) => (
              <BuildRowItem key={r.key} row={r} />
            ))}
          </ul>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {confirmNow ? (
              <>
                <span className="text-xs text-slate-600">
                  Build ngay {rows.filter((r) => !isBuildActive(r)).length} vị trí? Chạy nền theo hàng đợi, tốn tài nguyên máy chủ.
                </span>
                <button
                  type="button"
                  onClick={() => void run('now')}
                  disabled={busy}
                  className="inline-flex h-8 items-center rounded-lg bg-[#115E59] px-3 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50"
                >
                  {acting === 'now' ? 'Đang xếp hàng…' : 'Xác nhận build'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmNow(false)}
                  disabled={busy}
                  className="inline-flex h-8 items-center rounded-lg px-3 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Hủy
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => (rows.length > 3 ? setConfirmNow(true) : void run('now'))}
                  disabled={busy || !canNow}
                  title={
                    rows.length > BUILD_NOW_MAX
                      ? `Build ngay tối đa ${BUILD_NOW_MAX} vị trí mỗi lần — dùng “Hẹn lịch build”`
                      : 'Đưa vào hàng đợi build ngay, không chờ khung giờ thấp tải'
                  }
                  className="inline-flex h-8 items-center rounded-lg bg-[#115E59] px-3 text-xs font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {acting === 'now' ? 'Đang xếp hàng…' : 'Build ngay'}
                </button>
                <button
                  type="button"
                  onClick={() => void run('schedule')}
                  disabled={busy || !canSchedule}
                  title="Hẹn lịch các vị trí chưa có lịch — chạy trong khung giờ thấp tải"
                  className="inline-flex h-8 items-center rounded-lg bg-slate-100 px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {acting === 'schedule' ? 'Đang hẹn lịch…' : 'Hẹn lịch build'}
                </button>
                {rows.length > BUILD_NOW_MAX ? (
                  <span className="text-[11px] text-slate-400">Quá {BUILD_NOW_MAX} vị trí: chỉ hẹn lịch được.</span>
                ) : null}
              </>
            )}
          </div>
        </>
      ) : null}
    </section>
  );
}

function BuildRowItem({ row }: { row: UploadBuildRow }) {
  const ui = STATE_UI[row.state];
  return (
    <li className="flex items-start justify-between gap-3 px-3 py-2 text-sm">
      <div className="min-w-0">
        <p className="truncate font-medium text-slate-900" title={row.label}>
          {row.label}
        </p>
        <p className="text-[11px] text-slate-400">
          {row.ssn ? 'Xã/phường (mới)' : 'Quận/huyện (cũ)'}
          {row.state === 'running' && row.step ? ` · ${STEP_LABEL[row.step] ?? row.step}` : ''}
          {row.at && row.state !== 'running' && row.state !== 'none' ? ` · ${formatTime(row.at)}` : ''}
        </p>
        {row.error ? (
          <p className="mt-0.5 text-xs break-words text-rose-700" title={row.error}>
            {row.error.length > 160 ? `${row.error.slice(0, 160)}…` : row.error}
          </p>
        ) : null}
      </div>
      <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${ui.cls}`}>{ui.label}</span>
    </li>
  );
}
