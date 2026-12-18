'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import type { CadastralServiceStatus } from '@/lib/planning-types';

const card =
  'rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_2px_12px_rgba(15,23,42,0.04)] sm:p-5';

function formatBytes(n: number) {
  if (!Number.isFinite(n) || n <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let v = n;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i += 1;
  }
  return `${v >= 100 || i === 0 ? Math.round(v) : v.toFixed(1)} ${units[i]}`;
}

function formatTime(iso: string | null | undefined) {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
}

function Stat({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: 'warn';
}) {
  return (
    <div
      className={`rounded-xl border px-3 py-2.5 ${
        tone === 'warn' ? 'border-amber-200 bg-amber-50' : 'border-slate-100 bg-slate-50/70'
      }`}
    >
      <p className="text-[11px] font-semibold tracking-wide text-slate-400 uppercase">{label}</p>
      <p className="mt-0.5 text-lg font-semibold text-slate-900 tabular-nums">{value}</p>
      {hint ? <p className="text-xs text-slate-500">{hint}</p> : null}
    </div>
  );
}

function Missing() {
  return <p className="text-sm text-slate-400">Không lấy được dữ liệu phần này.</p>;
}

export function AdminCadastralPanel({ status }: { status: CadastralServiceStatus }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const { tile, build, schedule, issues, files } = status;
  const years = tile ? Object.entries(tile.catalog.byYear) : [];

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Dữ liệu địa chính</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Ranh thửa (MBTiles): tile đang phục vụ, hàng đợi và lịch build, vấn đề dữ liệu, dung lượng file.
          </p>
        </div>
        <button
          type="button"
          disabled={pending}
          onClick={() => startTransition(() => router.refresh())}
          className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
        >
          {pending ? 'Đang tải…' : '↻ Làm mới'}
        </button>
      </header>

      {!status.online ? (
        <section className={card}>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
            <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
            Không kết nối được
          </span>
          <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800">
            {status.error ?? 'Không kết nối được dịch vụ dữ liệu.'}
          </p>
        </section>
      ) : (
        <>
          <section className={card}>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold text-slate-900">Tile ranh thửa</h2>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Đang hoạt động
              </span>
            </div>
            {tile ? (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <Stat
                  label="File đang dùng"
                  value={tile.catalog.files.toLocaleString('vi-VN')}
                  hint={tile.catalog.lastSync ? `Đồng bộ ${formatTime(tile.catalog.lastSync)}` : 'Chưa đồng bộ'}
                />
                <Stat
                  label="Ô lưới đã lập chỉ mục"
                  value={tile.catalog.gridCells.toLocaleString('vi-VN')}
                  hint={`Zoom chỉ mục ${tile.catalog.indexZoom}`}
                />
                <Stat
                  label="Phiên bản"
                  value={tile.version ? tile.version.slice(0, 8) : '—'}
                  hint={years.length ? years.map(([y, n]) => `${y}: ${n}`).join(' · ') : 'Chưa có dữ liệu theo năm'}
                />
                <Stat
                  label="Kết nối đọc file"
                  value={tile.reader ? `${tile.reader.openConnections} / ${tile.reader.maxOpen}` : '—'}
                  hint={tile.reader ? `File lỗi: ${tile.reader.badFiles}` : undefined}
                  tone={tile.reader && tile.reader.badFiles > 0 ? 'warn' : undefined}
                />
              </div>
            ) : (
              <Missing />
            )}
          </section>

          <section className={card}>
            <h2 className="mb-3 text-lg font-semibold text-slate-900">Build ranh thửa</h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {build ? (
                <Stat
                  label="Hàng đợi build"
                  value={`${build.running} chạy · ${build.queued} chờ`}
                  hint={`Song song tối đa ${build.concurrency}`}
                />
              ) : null}
              {schedule ? (
                <>
                  <Stat
                    label="Lịch tự động"
                    value={schedule.state.enabled ? 'Bật' : 'Tắt'}
                    hint={`Khung giờ ${schedule.state.windows.join(', ')} (${schedule.state.timeZone})`}
                  />
                  <Stat
                    label="Lần chạy kế tiếp"
                    value={schedule.state.inWindow ? 'Đang trong khung' : formatTime(schedule.state.nextStartAt)}
                    hint={`Giờ hệ thống ${schedule.state.localTime}${schedule.state.busy ? ' · đang bận' : ''}`}
                  />
                  <Stat
                    label="Lịch hẹn"
                    value={Object.values(schedule.counts).reduce((a, b) => a + (Number(b) || 0), 0).toLocaleString('vi-VN')}
                    hint={
                      Object.entries(schedule.counts)
                        .map(([k, v]) => `${k}: ${v}`)
                        .join(' · ') || 'Chưa có lịch hẹn'
                    }
                  />
                </>
              ) : null}
            </div>
            {!build && !schedule ? <Missing /> : null}
          </section>

          <section className="grid gap-5 lg:grid-cols-2">
            <div className={card}>
              <h2 className="mb-3 text-lg font-semibold text-slate-900">Vấn đề dữ liệu</h2>
              {issues ? (
                <Stat
                  label="Vị trí có vấn đề"
                  value={issues.total.toLocaleString('vi-VN')}
                  hint={
                    issues.total > 0
                      ? `Trùng bản ghi, bbox rộng hơn ${issues.wideBboxDeg}° hoặc thiếu bbox`
                      : 'Không có vị trí nào cần xử lý'
                  }
                  tone={issues.total > 0 ? 'warn' : undefined}
                />
              ) : (
                <Missing />
              )}
            </div>

            <div className={card}>
              <h2 className="mb-3 text-lg font-semibold text-slate-900">File trên máy chủ</h2>
              {files ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Stat
                    label="Đang dùng"
                    value={`${files.active.files.toLocaleString('vi-VN')} file`}
                    hint={`${formatBytes(files.active.bytes)} · ${files.active.records.toLocaleString('vi-VN')} bản ghi`}
                  />
                  <Stat
                    label="Trên đĩa"
                    value={`${files.disk.files.toLocaleString('vi-VN')} file`}
                    hint={formatBytes(files.disk.bytes)}
                  />
                  <Stat
                    label="File mồ côi"
                    value={`${files.orphans.files.toLocaleString('vi-VN')} file`}
                    hint={formatBytes(files.orphans.bytes)}
                    tone={files.orphans.files > 0 ? 'warn' : undefined}
                  />
                  <Stat
                    label="Bản ghi mất file"
                    value={files.missing.length.toLocaleString('vi-VN')}
                    hint={`File trung gian: ${files.intermediate.files.toLocaleString('vi-VN')} (${formatBytes(files.intermediate.bytes)})`}
                    tone={files.missing.length > 0 ? 'warn' : undefined}
                  />
                </div>
              ) : (
                <Missing />
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
