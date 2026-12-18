"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  deletePlanningArticleAction,
  getPlanningArticleOptionsAction,
  listPlanningArticlesAction,
} from "@/app/actions/admin-planning.actions";
import { PlanningModal } from "@/components/admin/PlanningModal";
import { PlanningArticleModal } from "@/components/admin/planning-articles/PlanningArticleModal";
import { fieldCls } from "@/components/admin/planning-articles/form-ui";
import { formatTime } from "@/lib/planning-format";
import {
  ARTICLE_STATUS_OPTIONS,
  articleImageUrl,
  labelOf,
  type ArticleOptions,
  type PlanningArticle,
  type PlanningArticleList,
} from "@/lib/planning-articles";

const PAGE_SIZE = 20;
const card =
  "rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_2px_12px_rgba(15,23,42,0.04)] sm:p-5";
const iconBtn =
  "inline-flex h-7 w-7 items-center justify-center rounded-lg align-middle transition";

type ListState =
  | { s: "loading" }
  | { s: "error"; error: string }
  | { s: "ok"; list: PlanningArticleList };

function DeleteModal({
  article,
  onClose,
  onDeleted,
}: {
  article: PlanningArticle;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async () => {
    setBusy(true);
    setError(null);
    const res = await deletePlanningArticleAction(article.id);
    setBusy(false);
    if (res.success) onDeleted();
    else setError(res.error);
  };
  return (
    <PlanningModal
      title={`Xoá bài viết “${article.title}”`}
      onClose={onClose}
      locked={busy}
    >
      <p className="text-sm font-semibold break-words text-slate-900">
        {article.title}
      </p>
      <p className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900">
        Sẽ xoá bài viết và hình ảnh. Không hoàn tác được. Tập tin lớp đã gắn
        (nếu có) không bị xoá.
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

/** Trang Dữ liệu quy hoạch → Bài viết quy hoạch: danh sách + modal thêm / sửa + xoá. */
export function AdminPlanningArticlesPanel() {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [state, setState] = useState<ListState>({ s: "loading" });
  const [options, setOptions] = useState<ArticleOptions | null>(null);
  const [optionsError, setOptionsError] = useState<string | null>(null);
  const [form, setForm] = useState<{ article: PlanningArticle | null } | null>(
    null,
  );
  const [toDelete, setToDelete] = useState<PlanningArticle | null>(null);
  const seq = useRef(0);

  const load = useCallback(async () => {
    const id = ++seq.current;
    setState((s) => (s.s === "ok" ? s : { s: "loading" }));
    const res = await listPlanningArticlesAction({
      page,
      pageSize: PAGE_SIZE,
      q: query,
      status,
    });
    if (id !== seq.current) return;
    setState(
      res.success
        ? { s: "ok", list: res.data }
        : { s: "error", error: res.error },
    );
  }, [page, query, status]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void getPlanningArticleOptionsAction().then((res) =>
      res.success ? setOptions(res.data) : setOptionsError(res.error),
    );
  }, []);

  // tìm kiếm có độ trễ, về trang 1
  useEffect(() => {
    const t = window.setTimeout(() => {
      setQuery(q.trim());
      setPage(1);
    }, 350);
    return () => window.clearTimeout(t);
  }, [q]);

  const list = state.s === "ok" ? state.list : null;
  const totalPages = list
    ? Math.max(1, Math.ceil(list.total / list.pageSize))
    : 1;
  const mapTypeLabel = (v: string) =>
    options ? labelOf(options.mapTypes, v) : v;
  const conditionLabel = (v: string) =>
    options ? labelOf(options.conditions, v) : v;

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Bài viết quy hoạch
          </h1>
          <p className="text-sm text-slate-500">
            Khởi tạo và quản lý bài viết bản đồ quy hoạch
          </p>
        </div>
        <button
          type="button"
          onClick={() => setForm({ article: null })}
          disabled={!options}
          title={optionsError ?? undefined}
          className="inline-flex h-10 items-center rounded-lg bg-[#115E59] px-4 text-sm font-semibold text-white hover:bg-[#0f4f4b] disabled:opacity-50"
        >
          + Thêm bài viết
        </button>
      </header>

      <section className={card}>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Tìm theo tiêu đề"
            className={`${fieldCls} max-w-xs`}
          />
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className={`${fieldCls} w-44`}
            aria-label="Lọc trạng thái"
          >
            <option value="">Mọi trạng thái</option>
            {ARTICLE_STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          {list ? (
            <span className="ml-auto text-xs text-slate-500">
              {list.total.toLocaleString("vi-VN")} bài viết
            </span>
          ) : null}
        </div>

        {optionsError ? (
          <p className="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
            {optionsError}
          </p>
        ) : null}

        {state.s === "loading" ? (
          <p className="py-10 text-center text-sm text-slate-500">Đang tải…</p>
        ) : state.s === "error" ? (
          <div className="rounded-xl bg-amber-50 px-3 py-3 text-sm text-amber-900">
            <p className="font-semibold">Chưa lấy được danh sách</p>
            <p className="mt-0.5">{state.error}</p>
          </div>
        ) : list && list.data.length === 0 ? (
          <p className="rounded-xl bg-slate-50 px-3 py-8 text-center text-sm text-slate-500">
            {query || status
              ? "Không có bài viết phù hợp."
              : "Chưa có bài viết nào."}
          </p>
        ) : list ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-semibold tracking-wide text-slate-400 uppercase">
                    <th className="py-2 pr-3">Bài viết</th>
                    <th className="py-2 pr-3">Loại bản đồ</th>
                    <th className="py-2 pr-3">Địa chỉ</th>
                    <th className="py-2 pr-3 text-right">Năm</th>
                    <th className="py-2 pr-3">Tình trạng</th>
                    <th className="py-2 pr-3">Trạng thái</th>
                    <th className="py-2 pr-3">Tạo lúc</th>
                    <th className="py-2" />
                  </tr>
                </thead>
                <tbody>
                  {list.data.map((a) => (
                    <tr
                      key={a.id}
                      className="border-b border-slate-50 last:border-0"
                    >
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-3">
                          <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                            {a.hasImage ? (
                              // eslint-disable-next-line @next/next/no-img-element -- route proxy admin, không qua tối ưu ảnh
                              <img
                                src={articleImageUrl(a)}
                                alt=""
                                loading="lazy"
                                className="h-full w-full object-cover"
                              />
                            ) : null}
                          </div>
                          <div className="min-w-0">
                            <p
                              className="max-w-[260px] truncate font-medium text-slate-900"
                              title={a.title}
                            >
                              {a.pinned ? (
                                <span title="Đã ghim">📌 </span>
                              ) : null}
                              {a.title}
                            </p>
                            <p className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
                              {a.smartGis ? (
                                <span
                                  className="rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold text-blue-700"
                                  title={
                                    [
                                      a.filePlanning &&
                                        `Tầng 1 · raster: ${a.filePlanning.title || a.filePlanning.originalFilename}`,
                                      a.fileVector &&
                                        `Tầng 2 · vector: ${a.fileVector.title || a.fileVector.originalFilename}`,
                                    ]
                                      .filter(Boolean)
                                      .join("\n") || "SmartGIS"
                                  }
                                >
                                  SmartGIS{a.filePlanning ? " · T1" : ""}
                                  {a.fileVector ? " · T2" : ""}
                                </span>
                              ) : null}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 text-slate-700">
                        {mapTypeLabel(a.mapType)}
                      </td>
                      <td className="py-2.5 pr-3">
                        <div
                          className="flex max-w-[240px] items-center gap-1.5"
                          title={a.addressText ?? ""}
                        >
                          <span
                            className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${a.ssn ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"}`}
                          >
                            {a.ssn ? "SSN" : "TSN"}
                          </span>
                          <span className="truncate text-slate-700">
                            {a.addressText || "—"}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 text-right tabular-nums text-slate-600">
                        {a.year}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-700">
                        {conditionLabel(a.condition)}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-semibold ${a.status === "active" ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-600"}`}
                        >
                          {a.status === "active" ? "Hoạt động" : "Ngưng"}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 whitespace-nowrap text-slate-600">
                        {formatTime(a.createdAt)}
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap">
                        {a.filePlanningId ? (
                          <Link
                            href={`/admin/maps?file=${[a.fileVectorId, a.filePlanningId].filter(Boolean).join(",")}`}
                            className={`${iconBtn} mr-1.5 text-[#115E59] hover:bg-teal-50`}
                            title="Xem 2 tầng dữ liệu trên bản đồ nội bộ"
                            aria-label={`Xem bài viết ${a.title} trên bản đồ nội bộ`}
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
                              <path d="M9 4 3 6.5v13L9 17l6 3 6-2.5v-13L15 7 9 4Z" />
                              <path d="M9 4v13M15 7v13" />
                            </svg>
                          </Link>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => options && setForm({ article: a })}
                          disabled={!options}
                          className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-200 disabled:opacity-50"
                        >
                          Sửa
                        </button>
                        <button
                          type="button"
                          onClick={() => setToDelete(a)}
                          className={`${iconBtn} ml-1.5 text-rose-600 hover:bg-rose-50`}
                          title={`Xoá bài viết “${a.title}”`}
                          aria-label={`Xoá bài viết ${a.title}`}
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

      {form && options ? (
        <PlanningArticleModal
          key={form.article?.id ?? "new"}
          article={form.article}
          options={options}
          onClose={() => setForm(null)}
          onSaved={() => {
            setForm(null);
            void load();
          }}
        />
      ) : null}
      {toDelete ? (
        <DeleteModal
          article={toDelete}
          onClose={() => setToDelete(null)}
          onDeleted={() => {
            setToDelete(null);
            void load();
          }}
        />
      ) : null}
    </div>
  );
}
