"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  deletePlanningMapFileAction,
  listPlanningMapFilesAction,
} from "@/app/actions/admin-planning.actions";
import { PlanningModal } from "@/components/admin/PlanningModal";
import {
  ActionIcon,
  FileRowActions,
  type RowAction,
} from "@/components/admin/planning-files/FileRowActions";
import { MapFileDetailModal } from "@/components/admin/planning-files/MapFileDetailModal";
import { MapFileEditModal } from "@/components/admin/planning-files/MapFileEditModal";
import { LandGroupsModal } from "@/components/admin/planning-files/LandGroupsModal";
import { MapFileFiltersBar } from "@/components/admin/planning-files/MapFileFilters";
import { MapFileUploadModal } from "@/components/admin/planning-files/MapFileUploadModal";
import {
  LocationCell,
  StatusBadge,
  TypeBadge,
  card,
  ghostBtn,
  input,
  primaryBtn,
} from "@/components/admin/planning-files/parts";
import { formatBytes, formatTime } from "@/lib/planning-format";
import {
  EMPTY_MAP_FILE_FILTERS,
  hasMapFileFilters,
  isPlanningDataType,
  toMapFileQuery,
  type MapFileFilters,
  mapFileName,
  type PlanningMapFile,
  type PlanningMapFileList,
} from "@/lib/planning-files";

const PAGE_SIZE = 20;
type ListState =
  | { s: "loading" }
  | { s: "error"; error: string; status: number }
  | { s: "ok"; list: PlanningMapFileList };
type Dialog =
  | { kind: "upload" }
  | { kind: "detail"; file: PlanningMapFile }
  | { kind: "edit"; file: PlanningMapFile }
  | { kind: "land"; file: PlanningMapFile }
  | { kind: "delete"; file: PlanningMapFile }
  | null;

function DeleteModal({
  file,
  onClose,
  onDeleted,
}: {
  file: PlanningMapFile;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async () => {
    setBusy(true);
    setError(null);
    const res = await deletePlanningMapFileAction(file.id);
    setBusy(false);
    if (res.success) onDeleted();
    else setError(res.error);
  };
  return (
    <PlanningModal
      title={`Xoá file “${mapFileName(file)}”`}
      onClose={onClose}
      locked={busy}
    >
      <p className="text-sm font-semibold break-words text-slate-900">
        {mapFileName(file)}
      </p>
      <p className="mt-1 text-xs text-slate-500">
        {file.fileType.toUpperCase()} · {formatBytes(file.sizeBytes)}
        {file.code ? ` · mã ${file.code}` : ""}
      </p>
      <p className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900">
        {isPlanningDataType(file.fileType)
          ? "Sẽ xoá dòng ghi nhận và toàn bộ dữ liệu quy hoạch đã lưu của file này (bản quy hoạch + các vùng). Không hoàn tác được."
          : "Sẽ xoá dòng ghi nhận và file trên máy chủ. Không hoàn tác được."}
      </p>
      {error ? (
        <p className="mt-2 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">
          {error}
        </p>
      ) : null}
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
          {busy ? "Đang xoá…" : "Xác nhận xoá"}
        </button>
      </div>
    </PlanningModal>
  );
}

/** Trang Dữ liệu quy hoạch → Quản lý file uploads: file .mbtiles / .kmz và .geojson / .dgn (tải lên, xem, sửa, xoá). */
export function AdminPlanningMapFilesPanel() {
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<MapFileFilters>(
    EMPTY_MAP_FILE_FILTERS,
  );
  const [state, setState] = useState<ListState>({ s: "loading" });
  const [reloading, setReloading] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);
  /** thu gọn các icon thao tác của dòng vào nút ⋯ (nhớ lựa chọn trên trình duyệt) */
  const [collapsedActions, setCollapsedActions] = useState(false);
  useEffect(() => {
    try {
      if (
        window.localStorage.getItem("adminPlanningFileActions") === "collapsed"
      )
        setCollapsedActions(true);
    } catch {
      /* không đọc được localStorage: giữ mặc định */
    }
  }, []);
  const toggleActions = () =>
    setCollapsedActions((c) => {
      try {
        window.localStorage.setItem(
          "adminPlanningFileActions",
          c ? "expanded" : "collapsed",
        );
      } catch {
        /* bỏ qua */
      }
      return !c;
    });

  /** các thao tác của 1 dòng file (DGN chưa xử lý xong thì chưa xem bản đồ / quản lý mã đất được) */
  const fileActions = (f: PlanningMapFile): RowAction[] => {
    const name = mapFileName(f);
    const ready = !(f.fileType === "dgn" && f.job?.status !== "done");
    const list: RowAction[] = [
      {
        key: "detail",
        label: "Chi tiết",
        tone: "slate",
        onClick: () => setDialog({ kind: "detail", file: f }),
        icon: (
          <ActionIcon>
            <circle cx="12" cy="12" r="9" />
            <path d="M12 11v5" />
            <path d="M12 7.5h.01" />
          </ActionIcon>
        ),
      },
    ];
    if (ready)
      list.push({
        key: "map",
        label: "Xem trên bản đồ nội bộ",
        href: `/admin/maps?file=${f.id}`,
        icon: (
          <ActionIcon>
            <path d="M9 4 3 6.5v13L9 17l6 3 6-2.5v-13L15 7 9 4Z" />
            <path d="M9 4v13M15 7v13" />
          </ActionIcon>
        ),
      });
    if ((f.fileType === "dgn" || f.fileType === "geojson") && ready)
      list.push({
        key: "land",
        label: "Mã đất & tên đất",
        onClick: () => setDialog({ kind: "land", file: f }),
        icon: (
          <ActionIcon>
            <path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z" />
            <path d="M7.5 7.5h.01" />
          </ActionIcon>
        ),
      });
    list.push(
      {
        key: "edit",
        label: "Sửa",
        onClick: () => setDialog({ kind: "edit", file: f }),
        icon: (
          <ActionIcon>
            <path d="M12 20h9" />
            <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
          </ActionIcon>
        ),
      },
      {
        key: "delete",
        label: "Xoá",
        tone: "rose",
        onClick: () => setDialog({ kind: "delete", file: f }),
        icon: (
          <ActionIcon>
            <path d="M3 6h18" />
            <path d="M8 6V4h8v2" />
            <path d="M19 6l-1 14H6L5 6" />
            <path d="M10 11v6M14 11v6" />
          </ActionIcon>
        ),
      },
    );
    // tooltip / nhãn đọc màn hình có kèm tên file; menu thu gọn dùng nhãn ngắn
    return list.map((a) => ({
      ...a,
      title: ["detail", "edit", "delete"].includes(a.key)
        ? `${a.label} file “${name}”`
        : `${a.label} — ${name}`,
    }));
  };
  const seq = useRef(0);

  const load = useCallback(async () => {
    const id = ++seq.current;
    setReloading(true);
    const res = await listPlanningMapFilesAction(
      toMapFileQuery(filters, page, PAGE_SIZE),
    );
    if (id !== seq.current) return;
    setReloading(false);
    setState(
      res.success
        ? { s: "ok", list: res.data }
        : { s: "error", error: res.error, status: res.status },
    );
  }, [page, filters]);

  useEffect(() => {
    void load();
  }, [load]);

  const changeFilters = (v: MapFileFilters) => {
    setFilters(v);
    setPage(1);
  };

  const list = state.s === "ok" ? state.list : null;
  const totalPages = list
    ? Math.max(1, Math.ceil(list.total / list.pageSize))
    : 1;
  const filtered = hasMapFileFilters(filters);

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Quản lý file uploads
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Bản đồ quy hoạch dạng MBTiles (raster tile) và KMZ (Google Earth);
            GeoJSON / DGN được xử lý và lưu vào dữ liệu quy hoạch.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={reloading}
            onClick={() => void load()}
            className={ghostBtn}
          >
            {reloading ? "Đang tải…" : "↻ Làm mới"}
          </button>
          <button
            type="button"
            onClick={() => setDialog({ kind: "upload" })}
            className={primaryBtn}
          >
            + Tải file lên
          </button>
        </div>
      </header>

      <section className={card}>
        <MapFileFiltersBar
          value={filters}
          onChange={changeFilters}
          total={list ? list.total : null}
        />

        {state.s === "loading" ? (
          <p className="py-10 text-center text-sm text-slate-500">Đang tải…</p>
        ) : state.s === "error" ? (
          <div className="rounded-xl bg-amber-50 px-3 py-3 text-sm text-amber-900">
            <p className="font-semibold">Chưa lấy được danh sách</p>
            <p className="mt-0.5">{state.error}</p>
            {state.status === 401 ? (
              <p className="mt-1 text-xs text-amber-800">
                Dịch vụ quy hoạch đang yêu cầu xác thực. Landify gọi dịch vụ này
                như dịch vụ ngoài, không gửi token — cần đặt
                UPLOAD_AUTH_MODE=off ở dịch vụ rồi khởi động lại.
              </p>
            ) : null}
          </div>
        ) : list && list.data.length === 0 ? (
          <p className="rounded-xl bg-slate-50 px-3 py-8 text-center text-sm text-slate-500">
            {filtered
              ? "Không có file phù hợp."
              : "Chưa có file nào được tải lên."}
          </p>
        ) : list ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-semibold tracking-wide text-slate-400 uppercase">
                    <th className="py-2 pr-3">File</th>
                    <th className="py-2 pr-3">Loại</th>
                    <th className="py-2 pr-3 text-right">Năm</th>
                    <th className="py-2 pr-3">Địa chỉ</th>
                    <th className="py-2 pr-3">Trạng thái</th>
                    <th className="py-2 pr-3">Tải lúc</th>
                    <th className="py-2 text-right">
                      <button
                        type="button"
                        onClick={toggleActions}
                        className="rounded-md px-1.5 py-0.5 text-[11px] font-semibold tracking-normal text-slate-500 normal-case hover:bg-slate-100"
                        title={
                          collapsedActions
                            ? "Mở rộng: hiện từng icon thao tác"
                            : "Thu gọn: gom các thao tác vào nút ⋯"
                        }
                        aria-pressed={collapsedActions}
                      >
                        {collapsedActions ? "Mở rộng ⟷" : "Thu gọn ⟷"}
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {list.data.map((f) => (
                    <tr
                      key={f.id}
                      className="border-b border-slate-50 last:border-0"
                    >
                      <td className="py-2.5 pr-3">
                        <p
                          className="max-w-[240px] truncate font-medium text-slate-900"
                          title={mapFileName(f)}
                        >
                          {mapFileName(f)}
                        </p>
                        <p className="text-xs text-slate-400">
                          {[
                            f.code ? `${f.code}` : "",
                            !f.hasFile ? "mất file" : "",
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </td>
                      <td className="py-2.5 pr-3">
                        <TypeBadge type={f.fileType} />
                      </td>
                      <td className="py-2.5 pr-3 text-right tabular-nums text-slate-600">
                        {f.year ?? "—"}
                      </td>
                      <td className="py-2.5 pr-3">
                        <LocationCell file={f} />
                      </td>
                      <td className="py-2.5 pr-3">
                        <StatusBadge status={f.status} />
                      </td>
                      <td className="py-2.5 pr-3 whitespace-nowrap text-slate-600">
                        {formatTime(f.createdAt)}
                        {f.uploadedBy ? (
                          <p
                            className="max-w-[140px] truncate text-xs text-slate-400"
                            title={f.uploadedBy}
                          >
                            {f.uploadedBy}
                          </p>
                        ) : null}
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap">
                        <FileRowActions
                          collapsed={collapsedActions}
                          actions={fileActions(f)}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {totalPages > 1 ? (
              <nav
                className="mt-4 flex items-center justify-between text-sm"
                aria-label="Phân trang"
              >
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage(page - 1)}
                  className="rounded-lg bg-slate-100 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-200 disabled:opacity-40"
                >
                  ← Trước
                </button>
                <span className="text-slate-500">
                  Trang {page} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage(page + 1)}
                  className="rounded-lg bg-slate-100 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-200 disabled:opacity-40"
                >
                  Sau →
                </button>
              </nav>
            ) : null}
          </>
        ) : null}
      </section>

      {dialog?.kind === "upload" ? (
        <MapFileUploadModal
          onClose={() => setDialog(null)}
          onUploaded={() => void load()}
        />
      ) : null}
      {dialog?.kind === "detail" ? (
        <MapFileDetailModal
          file={dialog.file}
          onClose={() => setDialog(null)}
          onEdit={() => setDialog({ kind: "edit", file: dialog.file })}
        />
      ) : null}
      {dialog?.kind === "land" ? (
        <LandGroupsModal
          key={dialog.file.id}
          file={dialog.file}
          onClose={() => setDialog(null)}
        />
      ) : null}
      {dialog?.kind === "edit" ? (
        <MapFileEditModal
          key={dialog.file.id}
          file={dialog.file}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            void load();
          }}
        />
      ) : null}
      {dialog?.kind === "delete" ? (
        <DeleteModal
          file={dialog.file}
          onClose={() => setDialog(null)}
          onDeleted={() => {
            setDialog(null);
            void load();
          }}
        />
      ) : null}
    </div>
  );
}
