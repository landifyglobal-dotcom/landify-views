'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  deletePlanningFileUploadAction,
  getPlanningFileUploadAction,
  listPlanningFileUploadsAction,
} from '@/app/actions/admin-planning.actions';
import { PlanningModal } from '@/components/admin/PlanningModal';
import { UploadBuildPanel } from '@/components/admin/UploadBuildPanel';
import { UploadBuildSetup } from '@/components/admin/UploadBuildSetup';
import { UploadDeleteSection } from '@/components/admin/UploadDeleteSection';
import { formatBytes, formatTime } from '@/lib/planning-format';
import type { PlanningFileUpload, PlanningFileUploadDetail, PlanningFileUploadList } from '@/lib/planning-types';

export type PlanningUploadsListResult =
  { success: true; data: PlanningFileUploadList } | { success: false; error: string; status: number };

const hasLocationIds = (u: PlanningFileUpload) => !!(u.provinceId || u.districtId || u.wardId || u.provinceNewId || u.wardNewId);

type UploadAddress = { ssn: boolean; names: string[]; summary: string; full: string };

/**
 * Địa chỉ của lần upload: ưu tiên tên vị trí lưu lúc upload (mới = xã/phường, cũ = quận/huyện);
 * không có tên thì rút gọn từ mã tỉnh / quận-huyện / xã-phường. null = không gắn địa chỉ.
 */
function uploadAddress(u: PlanningFileUpload): UploadAddress | null {
  const locs = u.buildLocations ?? [];
  const ssn = !!(u.provinceNewId || u.wardNewId?.length) || locs.some((l) => l.ssn);
  const names = Array.from(new Set(locs.map((l) => l.label?.trim()).filter((x): x is string => !!x)));
  if (names.length) {
    const unit = ssn ? 'xã/phường' : 'quận/huyện';
    const summary = names.length > 2 ? `${names.slice(0, 2).join(', ')} +${names.length - 2}` : names.join(', ');
    return { ssn, names, summary, full: `${ssn ? 'Địa chỉ mới' : 'Địa chỉ cũ'} · ${names.length} ${unit}: ${names.join(', ')}` };
  }
  if (!hasLocationIds(u)) return null;
  const wards = (ssn ? u.wardNewId : u.wardId)?.length ?? 0;
  const parts = ssn
    ? [u.provinceNewId && `Tỉnh ${u.provinceNewId}`, wards && `${wards} xã/phường`]
    : [u.provinceId && `Tỉnh ${u.provinceId}`, u.districtId && `Huyện ${u.districtId}`, wards && `${wards} xã/phường`];
  const summary = parts.filter(Boolean).join(' · ');
  return { ssn, names: [], summary: summary || '—', full: `${ssn ? 'Địa chỉ mới' : 'Địa chỉ cũ'} · ${summary}` };
}

function AddressCell({ u }: { u: PlanningFileUpload }) {
  const a = uploadAddress(u);
  if (!a) return <span className="text-xs text-slate-300">—</span>;
  return (
    <div className="flex max-w-[220px] items-center gap-1.5" title={a.full}>
      <span
        className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${
          a.ssn ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
        }`}
      >
        {a.ssn ? 'SSN' : 'TSN'}
      </span>
      <span className="truncate text-slate-700">{a.summary}</span>
    </div>
  );
}

const card = 'rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_2px_12px_rgba(15,23,42,0.04)] sm:p-5';

function TypeBadge({ type }: { type: PlanningFileUpload['uploadType'] }) {
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
        type === 'zip' ? 'bg-violet-100 text-violet-800' : 'bg-sky-100 text-sky-800'
      }`}
    >
      {type === 'zip' ? 'ZIP · DGN' : 'GeoJSON'}
    </span>
  );
}

/**
 * Danh sách upload giữ ở state phía trình duyệt: làm mới bằng server action thay vì router.refresh().
 * router.refresh() dựng lại cả trang (có loading.tsx) làm mất state của modal / form đang mở.
 * `initial` đổi (chuyển trang bằng link) thì đồng bộ lại.
 */
export function usePlanningUploads(initial: PlanningUploadsListResult, page: number, pageSize: number) {
  const [uploads, setUploads] = useState(initial);
  const [reloading, setReloading] = useState(false);

  useEffect(() => setUploads(initial), [initial]);

  const reload = useCallback(async () => {
    setReloading(true);
    try {
      setUploads(await listPlanningFileUploadsAction({ page, pageSize }));
    } finally {
      setReloading(false);
    }
  }, [page, pageSize]);

  return { uploads, reload, reloading };
}

type DetailState =
  | { state: 'loading'; id: number }
  | { state: 'ok'; data: PlanningFileUploadDetail }
  | { state: 'error'; id: number; error: string }
  | null;

/** Link xem trạng thái build của 1 lần upload: mở modal chi tiết của lần upload đó ngay khi vào trang */
export const uploadBuildHref = (basePath: string, id: number) => `${basePath}?upload=${id}`;

/** Icon mắt: mở bản đồ nội bộ (tab Lines tờ thửa) với line của lần tải lên này, theo mã code. */
function ViewOnMapButton({ code }: { code: string | null }) {
  const cls = 'mr-1.5 inline-flex h-7 w-7 items-center justify-center rounded-lg align-middle';
  const icon = (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
  if (!code) {
    return (
      <span
        className={`${cls} cursor-not-allowed text-slate-300`}
        title="Lần tải lên cũ, chưa có mã code nên chưa xem được trên bản đồ"
        role="img"
        aria-label="Chưa xem được trên bản đồ"
      >
        {icon}
      </span>
    );
  }
  return (
    <a
      href={`/admin/maps?code=${code}`}
      target="_blank"
      rel="noopener noreferrer"
      className={`${cls} bg-teal-50 text-[#115E59] transition hover:bg-teal-100`}
      title={`Xem line trên bản đồ (mã ${code})`}
      aria-label={`Xem line trên bản đồ, mã ${code}`}
    >
      {icon}
    </a>
  );
}

/** Xác nhận xoá 1 lần upload ngay từ danh sách (không cần mở chi tiết). Không hoàn tác được. */
function DeleteUploadModal({
  upload,
  onClose,
  onDeleted,
}: {
  upload: PlanningFileUpload;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setBusy(true);
    setError(null);
    const res = await deletePlanningFileUploadAction(upload.id);
    setBusy(false);
    if (res.success) onDeleted();
    else setError(res.error);
  };

  return (
    <PlanningModal title={`Xoá lần tải lên #${upload.id}`} onClose={onClose} locked={busy}>
      <p className="text-sm font-semibold break-all text-slate-900">{upload.originalFilename}</p>
      <p className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900">
        Sẽ xoá toàn bộ dữ liệu của lần tải lên này (file, mọi vùng đã lưu
        {upload.uploadType === 'zip' ? ', thư mục giải nén' : ''}). Không hoàn tác được. Ranh thửa đã build không bị xoá.
      </p>
      {error ? <p className="mt-2 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p> : null}
      <div className="mt-4 flex justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          className="inline-flex h-8 items-center rounded-lg px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60"
        >
          Hủy
        </button>
        <button
          type="button"
          onClick={() => void run()}
          disabled={busy}
          className="inline-flex h-8 items-center rounded-lg bg-rose-700 px-3 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-60"
        >
          {busy ? 'Đang xoá…' : 'Xác nhận xoá'}
        </button>
      </div>
    </PlanningModal>
  );
}

/** Danh sách các lần tải lên (file_upload_layers) + phân trang + modal chi tiết. Dùng ở trang quy hoạch và địa chính. */
export function PlanningUploadsTable({
  uploads,
  page,
  basePath,
  openId,
  onChanged,
}: {
  uploads: PlanningUploadsListResult;
  page: number;
  /** đường dẫn trang để dựng link phân trang, vd. /admin/cadastral/upload */
  basePath: string;
  /** mở sẵn modal chi tiết của lần upload này (từ ?upload=ID) */
  openId?: number | null;
  /** gọi sau khi xoá 1 lần upload để trang làm mới danh sách */
  onChanged?: () => void;
}) {
  const [detail, setDetail] = useState<DetailState>(null);
  const [toDelete, setToDelete] = useState<PlanningFileUpload | null>(null);

  const openDetail = useCallback(async (id: number) => {
    setDetail({ state: 'loading', id });
    // link `?upload=ID` có thể chia sẻ / mở lại; replaceState không dựng lại trang nên modal không bị mất
    window.history.replaceState(null, '', uploadBuildHref(window.location.pathname, id));
    const res = await getPlanningFileUploadAction(id);
    setDetail(res.success ? { state: 'ok', data: res.data } : { state: 'error', id, error: res.error });
  }, []);

  const closeDetail = useCallback(() => {
    setDetail(null);
    window.history.replaceState(null, '', window.location.pathname + (page > 1 ? `?page=${page}` : ''));
  }, [page]);

  const autoOpened = useRef<number | null>(null);
  useEffect(() => {
    if (openId && autoOpened.current !== openId) {
      autoOpened.current = openId;
      void openDetail(openId);
    }
  }, [openId, openDetail]);

  const list = uploads.success ? uploads.data : null;
  const totalPages = list ? Math.max(1, Math.ceil(list.total / list.pageSize)) : 1;

  return (
    <>
      <section className={card}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-slate-900">Danh sách đã tải lên</h2>
          {list ? <span className="text-xs text-slate-500">{list.total.toLocaleString('vi-VN')} lần tải lên</span> : null}
        </div>

        {!uploads.success ? (
          <div className="rounded-xl bg-amber-50 px-3 py-3 text-sm text-amber-900">
            <p className="font-semibold">Chưa lấy được danh sách</p>
            <p className="mt-0.5">{uploads.error}</p>
            {uploads.status === 401 ? (
              <p className="mt-1 text-xs text-amber-800">
                Dịch vụ quy hoạch đang yêu cầu xác thực. Landify gọi dịch vụ này như dịch vụ ngoài, không gửi token — cần đặt
                UPLOAD_AUTH_MODE=off ở dịch vụ rồi khởi động lại.
              </p>
            ) : null}
          </div>
        ) : list && list.data.length === 0 ? (
          <p className="rounded-xl bg-slate-50 px-3 py-6 text-center text-sm text-slate-500">Chưa có lần tải lên nào.</p>
        ) : list ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1000px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-semibold tracking-wide text-slate-400 uppercase">
                    <th className="py-2 pr-3">#</th>
                    <th className="py-2 pr-3">File</th>
                    <th className="py-2 pr-3">Loại</th>
                    <th className="py-2 pr-3">Địa chỉ</th>
                    <th className="py-2 pr-3 text-right">Dung lượng</th>
                    <th className="py-2 pr-3 text-right">Năm</th>
                    <th className="py-2 pr-3">Người tải</th>
                    <th className="py-2 pr-3">Tải lúc</th>
                    <th className="py-2 pr-3">Build</th>
                    <th className="py-2" />
                  </tr>
                </thead>
                <tbody>
                  {list.data.map((u) => (
                    <tr key={u.id} className="border-b border-slate-50 last:border-0">
                      <td className="py-2.5 pr-3 tabular-nums text-slate-500">{u.id}</td>
                      <td className="py-2.5 pr-3">
                        <p className="max-w-[280px] truncate font-medium text-slate-900" title={u.originalFilename}>
                          {u.originalFilename}
                        </p>
                      </td>
                      <td className="py-2.5 pr-3">
                        <TypeBadge type={u.uploadType} />
                      </td>
                      <td className="py-2.5 pr-3">
                        <AddressCell u={u} />
                      </td>
                      <td className="py-2.5 pr-3 text-right tabular-nums text-slate-600">{formatBytes(u.sizeBytes)}</td>
                      <td className="py-2.5 pr-3 text-right tabular-nums text-slate-600">{u.year ?? '—'}</td>
                      <td className="py-2.5 pr-3 text-slate-600">
                        <p className="max-w-[160px] truncate" title={u.uploadedBy ?? ''}>
                          {u.uploadedBy || '—'}
                        </p>
                        {u.accountId ? <p className="text-xs text-slate-400">TK #{u.accountId}</p> : null}
                      </td>
                      <td className="py-2.5 pr-3 whitespace-nowrap text-slate-600">{formatTime(u.createdAt)}</td>
                      <td className="py-2.5 pr-3 whitespace-nowrap">
                        {u.buildLocations?.length ? (
                          <a
                            href={uploadBuildHref(basePath, u.id)}
                            onClick={(e) => {
                              e.preventDefault();
                              void openDetail(u.id);
                            }}
                            className="text-xs font-semibold text-[#115E59] hover:underline"
                            title="Xem trạng thái build của lần tải lên này"
                          >
                            {u.buildLocations.length.toLocaleString('vi-VN')} vị trí ›
                          </a>
                        ) : (
                          <span className="text-xs text-slate-300">—</span>
                        )}
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap">
                        <ViewOnMapButton code={u.code} />
                        <button
                          type="button"
                          onClick={() => openDetail(u.id)}
                          className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-200"
                        >
                          Chi tiết
                        </button>
                        <button
                          type="button"
                          onClick={() => setToDelete(u)}
                          className="ml-1.5 inline-flex h-7 w-7 items-center justify-center rounded-lg align-middle text-rose-600 transition hover:bg-rose-50"
                          title={`Xoá lần tải lên #${u.id}`}
                          aria-label={`Xoá lần tải lên #${u.id}`}
                        >
                          <svg
                            viewBox="0 0 24 24"
                            width="16"
                            height="16"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d="M3 6h18" />
                            <path d="M8 6V4h8v2" />
                            <path d="M19 6l-1 14H6L5 6" />
                            <path d="M10 11v6M14 11v6" />
                          </svg>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {totalPages > 1 ? (
              <nav className="mt-4 flex items-center justify-between text-sm" aria-label="Phân trang">
                {page > 1 ? (
                  <Link
                    href={`${basePath}?page=${page - 1}`}
                    className="rounded-lg bg-slate-100 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-200"
                  >
                    ← Trước
                  </Link>
                ) : (
                  <span />
                )}
                <span className="text-slate-500">
                  Trang {page} / {totalPages}
                </span>
                {page < totalPages ? (
                  <Link
                    href={`${basePath}?page=${page + 1}`}
                    className="rounded-lg bg-slate-100 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-200"
                  >
                    Sau →
                  </Link>
                ) : (
                  <span />
                )}
              </nav>
            ) : null}
          </>
        ) : null}
      </section>

      {toDelete ? (
        <DeleteUploadModal
          upload={toDelete}
          onClose={() => setToDelete(null)}
          onDeleted={() => {
            setToDelete(null);
            onChanged?.();
          }}
        />
      ) : null}

      {detail ? (
        <PlanningModal title={`Lần tải lên #${detail.state === 'ok' ? detail.data.id : detail.id}`} onClose={closeDetail}>
          {detail.state === 'loading' ? (
            <p className="py-8 text-center text-sm text-slate-500">Đang tải…</p>
          ) : detail.state === 'error' ? (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800">{detail.error}</p>
          ) : (
            <>
              <p className="break-all text-sm font-medium text-slate-900">{detail.data.originalFilename}</p>
              {detail.data.code ? (
                <a
                  href={`/admin/maps?code=${detail.data.code}`}
                  className="mt-1 inline-block text-xs font-semibold text-[#115E59] hover:underline"
                  title={`Mở bản đồ nội bộ với line của mã ${detail.data.code}`}
                >
                  Xem line trên bản đồ (mã {detail.data.code}) →
                </a>
              ) : (
                <p className="mt-1 text-xs text-slate-400">Lần tải lên cũ, chưa có mã code nên chưa xem được trên bản đồ.</p>
              )}
              <p className="mt-0.5 text-xs text-slate-500">
                {detail.data.uploadType === 'zip' ? 'ZIP · DGN' : 'GeoJSON'} · {formatBytes(detail.data.sizeBytes)} ·{' '}
                {formatTime(detail.data.createdAt)}
                {detail.data.uploadedBy ? ` · ${detail.data.uploadedBy}` : ''}
              </p>
              {detail.data.year || detail.data.levels?.length || detail.data.centralMeridian || hasLocationIds(detail.data) ? (
                <dl className="mt-3 grid gap-x-4 gap-y-1 rounded-xl bg-slate-50 px-3 py-2 text-sm sm:grid-cols-[auto_1fr]">
                  {detail.data.year ? (
                    <>
                      <dt className="text-slate-500">Năm dữ liệu</dt>
                      <dd className="font-medium text-slate-800">{detail.data.year}</dd>
                    </>
                  ) : null}
                  {detail.data.centralMeridian ? (
                    <>
                      <dt className="text-slate-500">Kinh tuyến trục</dt>
                      <dd className="font-medium text-slate-800">{detail.data.centralMeridian}</dd>
                    </>
                  ) : null}
                  {detail.data.levels?.length ? (
                    <>
                      <dt className="text-slate-500">Level ({detail.data.levels.length})</dt>
                      <dd className="font-medium break-words text-slate-800">{detail.data.levels.join(', ')}</dd>
                    </>
                  ) : null}
                  {detail.data.provinceNewId || detail.data.wardNewId ? (
                    <>
                      <dt className="text-slate-500">Địa chỉ mới</dt>
                      <dd className="font-medium text-slate-800">
                        {[
                          detail.data.provinceNewId && `Tỉnh ${detail.data.provinceNewId}`,
                          detail.data.wardNewId && `Xã/phường ${detail.data.wardNewId.join(', ')}`,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </dd>
                    </>
                  ) : null}
                  {detail.data.provinceId || detail.data.districtId || detail.data.wardId ? (
                    <>
                      <dt className="text-slate-500">Địa chỉ cũ</dt>
                      <dd className="font-medium text-slate-800">
                        {[
                          detail.data.provinceId && `Tỉnh ${detail.data.provinceId}`,
                          detail.data.districtId && `Quận/huyện ${detail.data.districtId}`,
                          detail.data.wardId && `Xã/phường ${detail.data.wardId.join(', ')}`,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </dd>
                    </>
                  ) : null}
                </dl>
              ) : null}
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[480px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] font-semibold tracking-wide text-slate-400 uppercase">
                      <th className="py-2 pr-3">File</th>
                      <th className="py-2 pr-3 text-right">Dung lượng</th>
                      <th className="py-2 text-right">Số vùng</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.data.items.map((it) => (
                      <tr key={it.id} className="border-b border-slate-50 last:border-0">
                        <td className="py-2 pr-3">
                          <p className="font-medium text-slate-900">{it.filename}</p>
                          {it.relativePath ? <p className="text-xs break-all text-slate-400">{it.relativePath}</p> : null}
                        </td>
                        <td className="py-2 pr-3 text-right tabular-nums text-slate-600">{formatBytes(it.sizeBytes)}</td>
                        <td className="py-2 text-right tabular-nums text-slate-600">
                          {it.extension === 'dgn' && !it.polygonCount ? '—' : (it.polygonCount ?? 0).toLocaleString('vi-VN')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {detail.data.buildLocations?.length ? (
                <UploadBuildPanel key={detail.data.id} uploadId={detail.data.id} total={detail.data.buildLocations.length} />
              ) : (
                <UploadBuildSetup
                  key={detail.data.id}
                  uploadId={detail.data.id}
                  onSaved={(buildLocations) =>
                    setDetail((d) => (d?.state === 'ok' ? { state: 'ok', data: { ...d.data, buildLocations } } : d))
                  }
                />
              )}

              <UploadDeleteSection
                key={`del-${detail.data.id}`}
                upload={detail.data}
                onDeleted={() => {
                  closeDetail();
                  onChanged?.();
                }}
              />
            </>
          )}
        </PlanningModal>
      ) : null}
    </>
  );
}
