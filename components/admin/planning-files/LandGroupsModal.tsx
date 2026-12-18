"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  listPlanningLandGroupsAction,
  renamePlanningLandGroupAction,
} from "@/app/actions/admin-planning.actions";
import { LandGroupsMap } from "@/components/admin/planning-files/LandGroupsMap";
import { PlanningModal } from "@/components/admin/PlanningModal";
import { fieldCls } from "@/components/admin/planning-articles/form-ui";
import { mapFileName, type PlanningMapFile } from "@/lib/planning-files";
import {
  LAND_CODE_MAX,
  LAND_NAME_MAX,
  type LandGroup,
  type LandGroupKey,
  type LandGroupList,
} from "@/lib/planning-land";

const PAGE_SIZE = 9;

const keyOf = (g: LandGroup) =>
  JSON.stringify([g.level, g.landCode, g.landName]);

const iconBtn =
  "inline-flex h-7 w-7 items-center justify-center rounded-lg align-middle transition";

/**
 * Quản lý land_code / land_name của các vùng đã lưu (posts_data_planning) của 1 file DGN / GeoJSON.
 * Mỗi dòng là một nhóm (level + mã + tên); sửa một dòng = đổi mã / tên cho mọi vùng trong nhóm đó
 * (đổi sang mã đã có thì các nhóm được gộp lại).
 */
export function LandGroupsModal({
  file,
  onClose,
}: {
  file: PlanningMapFile;
  onClose: () => void;
}) {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [state, setState] = useState<
    | { s: "loading" }
    | { s: "error"; error: string }
    | { s: "ok"; list: LandGroupList }
  >({ s: "loading" });
  const [editing, setEditing] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  /** nhóm đang chọn (bấm dòng hoặc bấm vùng trên bản đồ): nổi bật trên bản đồ */
  const [selected, setSelected] = useState<LandGroupKey | null>(null);
  /** ô tìm kiếm đang được điền tự động do bấm vùng trên bản đồ (huỷ chọn thì xoá lại) */
  const qFromMap = useRef(false);
  /** huỷ chọn nhóm: bỏ viền nổi bật, và bỏ bộ lọc do bấm bản đồ đặt ra */
  const clearSelection = () => {
    setSelected(null);
    if (qFromMap.current) {
      qFromMap.current = false;
      setQ("");
    }
  };
  /** tăng sau mỗi lần sửa để bản đồ nạp lại tile */
  const [mapVersion, setMapVersion] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQ(q.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  const load = useCallback(
    async (p: number, keyword: string) => {
      setState((cur) => (cur.s === "ok" ? cur : { s: "loading" }));
      const res = await listPlanningLandGroupsAction(file.id, {
        page: p,
        pageSize: PAGE_SIZE,
        q: keyword || undefined,
      });
      setState(
        res.success
          ? { s: "ok", list: res.data }
          : { s: "error", error: res.error },
      );
    },
    [file.id],
  );

  useEffect(() => {
    void load(page, debouncedQ);
  }, [load, page, debouncedQ]);

  const startEdit = (g: LandGroup) => {
    setEditing(keyOf(g));
    setCode(g.landCode ?? "");
    setName(g.landName ?? "");
    setError(null);
    setNotice(null);
  };

  const save = async (g: LandGroup) => {
    const nextCode = code.trim();
    const nextName = name.trim();
    if (!nextCode) return setError("Mã đất (land_code) không được để trống.");
    if (!nextName) return setError("Tên đất (land_name) không được để trống.");
    if (nextCode === (g.landCode ?? "") && nextName === (g.landName ?? "")) {
      setEditing(null);
      return;
    }
    setBusy(true);
    setError(null);
    const res = await renamePlanningLandGroupAction(file.id, {
      from: { level: g.level, landCode: g.landCode, landName: g.landName },
      landCode: nextCode,
      landName: nextName,
    });
    setBusy(false);
    if (!res.success) return setError(res.error);
    setEditing(null);
    setNotice(`Đã cập nhật ${res.data.updated.toLocaleString("vi-VN")} vùng.`);
    setSelected({ level: g.level, landCode: nextCode, landName: nextName });
    setMapVersion((v) => v + 1);
    await load(page, debouncedQ);
  };

  const list = state.s === "ok" ? state.list : null;
  const pages = list ? Math.max(1, Math.ceil(list.total / PAGE_SIZE)) : 1;

  return (
    <PlanningModal
      title="MÃ ĐẤT & TÊN ĐẤT"
      subtitle={
        <>
          <span className="font-semibold text-slate-900">
            {mapFileName(file)}
          </span>
          {list
            ? ` · ${list.total.toLocaleString("vi-VN")} nhóm · ${list.totalRows.toLocaleString("vi-VN")} vùng`
            : ""}
        </>
      }
      size="xl"
      onClose={onClose}
      locked={busy}
    >
      <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="min-w-0">
          <input
            value={q}
            onChange={(e) => {
              qFromMap.current = false;
              setQ(e.target.value);
            }}
            placeholder="Tìm theo mã đất / tên đất"
            className="mb-3 h-9 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-[#115E59] focus:ring-2 focus:ring-[#115E59]/15"
          />
          {selected ? (
            <div className="mb-3 flex items-center justify-between gap-2 rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-700">
              <span className="min-w-0 truncate">
                Đang chọn:{" "}
                <span className="font-semibold text-slate-900">
                  {selected.landCode ?? "—"}
                </span>
                {selected.landName ? ` · ${selected.landName}` : ""}
              </span>
              <button
                type="button"
                onClick={clearSelection}
                disabled={busy}
                className="shrink-0 rounded-md bg-white px-2 py-1 font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50"
                title="Huỷ chọn nhóm này"
              >
                ✕ Huỷ chọn
              </button>
            </div>
          ) : null}
          {notice ? (
            <p className="mb-3 rounded-lg bg-teal-50 px-3 py-2 text-xs text-teal-800">
              {notice}
            </p>
          ) : null}
          {error ? (
            <p className="mb-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-800">
              {error}
            </p>
          ) : null}
          {state.s === "loading" ? (
            <p className="py-8 text-center text-sm text-slate-500">Đang tải…</p>
          ) : state.s === "error" ? (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800">
              {state.error}
            </p>
          ) : list && list.data.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              {debouncedQ ? "Không có nhóm phù hợp." : "File chưa có vùng nào."}
            </p>
          ) : list ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-semibold tracking-wide text-slate-400 uppercase">
                    <th className="py-2 pr-3">Màu</th>
                    <th className="py-2 pr-3">Level</th>
                    <th className="py-2 pr-3">
                      <span className="mr-0.5 text-rose-600">*</span>Mã đất
                    </th>
                    <th className="py-2 pr-3">
                      <span className="mr-0.5 text-rose-600">*</span>Tên đất
                    </th>
                    <th className="py-2 pr-3 text-right">Số vùng</th>
                    <th className="py-2" />
                  </tr>
                </thead>
                <tbody>
                  {list.data.map((g) => {
                    const k = keyOf(g);
                    const isEditing = editing === k;
                    const isSel =
                      !!selected &&
                      keyOf({ ...selected, colorHex: null, count: 0 }) === k;
                    return (
                      <tr
                        key={k}
                        onClick={(e) => {
                          // bấm nút / ô nhập trong dòng không đổi nhóm đang chọn
                          if ((e.target as HTMLElement).closest("input,button"))
                            return;
                          if (isSel) {
                            clearSelection(); // bấm lại dòng đang chọn = huỷ chọn
                            return;
                          }
                          setSelected({
                            level: g.level,
                            landCode: g.landCode,
                            landName: g.landName,
                          });
                        }}
                        className={`cursor-pointer border-b border-slate-50 last:border-0 hover:bg-slate-50 ${isSel ? "bg-teal-50/70" : ""}`}
                      >
                        <td className="py-2 pr-3">
                          <span
                            className="inline-block h-4 w-4 rounded border border-slate-300 align-middle"
                            style={{ background: g.colorHex ?? "transparent" }}
                            title={g.colorHex ?? "Không có màu"}
                          />
                        </td>
                        <td className="py-2 pr-3 text-slate-600">
                          {g.level ?? "—"}
                        </td>
                        <td className="py-2 pr-3">
                          {isEditing ? (
                            <input
                              value={code}
                              onChange={(e) => setCode(e.target.value)}
                              maxLength={LAND_CODE_MAX}
                              disabled={busy}
                              aria-label="Mã đất (land_code)"
                              className={`${fieldCls} h-8 w-28`}
                            />
                          ) : (
                            <span className="font-semibold text-slate-900">
                              {g.landCode ?? "—"}
                            </span>
                          )}
                        </td>
                        <td className="py-2 pr-3">
                          {isEditing ? (
                            <input
                              value={name}
                              onChange={(e) => setName(e.target.value)}
                              maxLength={LAND_NAME_MAX}
                              disabled={busy}
                              aria-label="Tên đất (land_name)"
                              className={`${fieldCls} h-8 min-w-[200px]`}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") void save(g);
                              }}
                            />
                          ) : (
                            <span className="text-slate-800">
                              {g.landName ?? "—"}
                            </span>
                          )}
                        </td>
                        <td className="py-2 pr-3 text-right tabular-nums text-slate-600">
                          {g.count.toLocaleString("vi-VN")}
                        </td>
                        <td className="py-2 text-right whitespace-nowrap">
                          {isEditing ? (
                            <>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void save(g)}
                                className="rounded-lg bg-[#115E59] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#0f4f4a] disabled:opacity-50"
                              >
                                {busy ? "Đang lưu…" : "Lưu"}
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  setEditing(null);
                                  setError(null);
                                }}
                                className="ml-1.5 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200 disabled:opacity-50"
                              >
                                Huỷ
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => startEdit(g)}
                              disabled={busy || editing !== null}
                              className={`${iconBtn} text-[#115E59] hover:bg-teal-50 disabled:opacity-40`}
                              title="Sửa mã / tên của nhóm này"
                              aria-label={`Sửa nhóm ${g.landCode ?? ""}`}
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
                                <path d="M12 20h9" />
                                <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                              </svg>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : null}
          {pages > 1 ? (
            <div className="mt-3 flex items-center justify-between text-sm">
              <button
                type="button"
                disabled={page <= 1 || busy}
                onClick={() => {
                  setEditing(null);
                  setPage(page - 1);
                }}
                className="rounded-lg bg-slate-100 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-200 disabled:opacity-40"
              >
                ← Trước
              </button>
              <span className="text-slate-500">
                Trang {page} / {pages}
              </span>
              <button
                type="button"
                disabled={page >= pages || busy}
                onClick={() => {
                  setEditing(null);
                  setPage(page + 1);
                }}
                className="rounded-lg bg-slate-100 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-200 disabled:opacity-40"
              >
                Sau →
              </button>
            </div>
          ) : null}
        </div>
        <div className="min-h-[380px] lg:sticky lg:top-0 lg:h-[calc(92vh-200px)] lg:min-h-[520px]">
          <LandGroupsMap
            fileId={file.id}
            selected={selected}
            version={mapVersion}
            onPick={(g) => {
              setSelected(g);
              setEditing(null);
              // đưa nhóm vừa bấm lên danh sách
              if (g.landCode) {
                qFromMap.current = true;
                setQ(g.landCode);
              }
            }}
            onClear={clearSelection}
          />
        </div>
      </div>
    </PlanningModal>
  );
}
