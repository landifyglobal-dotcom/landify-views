"use client";

import { useCallback, useEffect, useState } from "react";
import { listPlanningMapFilesAction } from "@/app/actions/admin-planning.actions";
import { PlanningModal } from "@/components/admin/PlanningModal";
import {
  LocationCell,
  TypeBadge,
} from "@/components/admin/planning-files/parts";
import {
  type PlanningMapFile,
  contentSummary,
  mapFileName,
} from "@/lib/planning-files";
import { formatBytes } from "@/lib/planning-format";

const PAGE_SIZE = 15;

/**
 * Chọn tập tin của 1 tầng dữ liệu bài viết từ danh sách file quy hoạch đã tải lên (file_upload_planning):
 * tầng 1 = raster (mbtiles / kmz), tầng 2 = vector (dgn / geojson đã xử lý). `types` = loại file, cách nhau dấu phẩy.
 */
export function FilePlanningPickerModal({
  title,
  types,
  selectedId,
  onClose,
  onPick,
}: {
  title: string;
  types: string;
  selectedId: number | null;
  onClose: () => void;
  onPick: (f: PlanningMapFile) => void;
}) {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [state, setState] = useState<
    | { s: "loading" }
    | { s: "error"; error: string }
    | { s: "ok"; rows: PlanningMapFile[]; total: number }
  >({ s: "loading" });

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQ(q.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  const load = useCallback(
    async (p: number, keyword: string) => {
      setState({ s: "loading" });
      const res = await listPlanningMapFilesAction({
        page: p,
        pageSize: PAGE_SIZE,
        q: keyword || undefined,
        status: "active",
        type: types,
      });
      setState(
        res.success
          ? { s: "ok", rows: res.data.data, total: res.data.total }
          : { s: "error", error: res.error },
      );
    },
    [types],
  );

  useEffect(() => {
    void load(page, debouncedQ);
  }, [load, page, debouncedQ]);

  const pages =
    state.s === "ok" ? Math.max(1, Math.ceil(state.total / PAGE_SIZE)) : 1;

  return (
    <PlanningModal title={title} onClose={onClose}>
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Tìm theo tiêu đề / mã / tên file"
        className="mb-3 h-9 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-[#115E59] focus:ring-2 focus:ring-[#115E59]/15"
      />
      {state.s === "loading" ? (
        <p className="py-8 text-center text-sm text-slate-500">Đang tải…</p>
      ) : state.s === "error" ? (
        <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800">
          {state.error}
        </p>
      ) : state.rows.length === 0 ? (
        <p className="py-8 text-center text-sm text-slate-500">
          Không có tập tin nào.
        </p>
      ) : (
        <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
          {state.rows.map((f) => {
            // DGN chỉ chọn được khi đã chuyển đổi xong (đang chạy / lỗi thì chưa có dữ liệu vector)
            const blocked =
              f.fileType === "dgn" && !!f.job && f.job.status !== "done";
            return (
              <li key={f.id}>
                <button
                  type="button"
                  onClick={() => onPick(f)}
                  disabled={blocked}
                  title={blocked ? contentSummary(f) : undefined}
                  className={`flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent ${f.id === selectedId ? "bg-teal-50" : ""}`}
                >
                  <span className="w-24 shrink-0 truncate text-xs text-slate-400">
                    {f.code ?? ""}
                  </span>
                  <span className="min-w-0 flex-1 space-y-0.5">
                    <span className="flex items-center gap-2">
                      <TypeBadge type={f.fileType} />
                      <span className="truncate font-medium text-slate-900">
                        {mapFileName(f)}
                      </span>
                    </span>
                    <span className="block truncate text-xs text-slate-500">
                      {f.originalFilename} · {formatBytes(f.sizeBytes)}
                      {f.year ? ` · năm ${f.year}` : ""}
                      {f.fileType === "dgn" || f.fileType === "geojson"
                        ? ` · ${contentSummary(f)}`
                        : ""}
                    </span>
                    <span className="block text-xs">
                      <LocationCell file={f} wide />
                    </span>
                  </span>
                  {f.id === selectedId ? (
                    <span className="shrink-0 text-xs font-semibold text-[#115E59]">
                      Đang chọn
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {pages > 1 ? (
        <div className="mt-3 flex items-center justify-between text-sm">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
            className="rounded-lg bg-slate-100 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-200 disabled:opacity-40"
          >
            ← Trước
          </button>
          <span className="text-slate-500">
            Trang {page} / {pages}
            {state.s === "ok" ? ` · ${state.total} tập tin` : ""}
          </span>
          <button
            type="button"
            disabled={page >= pages}
            onClick={() => setPage(page + 1)}
            className="rounded-lg bg-slate-100 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-200 disabled:opacity-40"
          >
            Sau →
          </button>
        </div>
      ) : null}
    </PlanningModal>
  );
}
