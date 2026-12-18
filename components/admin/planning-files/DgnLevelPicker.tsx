"use client";

import { useState } from "react";

export type DgnLevelOrder = "level" | "priority";

export const DGN_LEVEL_MIN = 1;
export const DGN_LEVEL_MAX = 63;
const ALL_LEVELS = Array.from(
  { length: DGN_LEVEL_MAX - DGN_LEVEL_MIN + 1 },
  (_, i) => DGN_LEVEL_MIN + i,
);

/** "30, 31 32" → ["30","31","32"] (bỏ trùng, giữ thứ tự) */
export function parseLevelList(raw: string): string[] {
  const out: string[] = [];
  for (const s of raw.split(/[,;\s]+/).filter(Boolean)) {
    if (!out.includes(s)) out.push(s);
  }
  return out;
}

const iconBtn =
  "inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-xs text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-30";

/**
 * Chọn level DGN cần lấy + sắp xếp thứ tự ưu tiên (TRÊN → DƯỚI) để cắt chồng lấn và phân tầng dữ liệu:
 * mỗi vùng bị trừ đi phần giao với các vùng ở level nằm TRÊN nó. Có thể kéo thả hoặc dùng ▲ ▼.
 * levelOrder = priority: bỏ qua thứ tự danh sách, theo display priority của MicroStation.
 */
export function DgnLevelPicker({
  levels,
  onChange,
  order,
  onOrderChange,
  disabled,
}: {
  levels: string[];
  onChange: (levels: string[]) => void;
  order: DgnLevelOrder;
  onOrderChange: (o: DgnLevelOrder) => void;
  disabled?: boolean;
}) {
  const [draft, setDraft] = useState("");
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const ranked = order === "level";

  const add = (raw: string) => {
    const incoming = parseLevelList(raw);
    if (!incoming.length) return;
    const bad = incoming.find(
      (s) =>
        !/^\d+$/.test(s) ||
        Number(s) < DGN_LEVEL_MIN ||
        Number(s) > DGN_LEVEL_MAX,
    );
    if (bad) {
      return setNote(
        `Level phải là số từ ${DGN_LEVEL_MIN} đến ${DGN_LEVEL_MAX} (nhận “${bad}”).`,
      );
    }
    setNote(null);
    const next = [...levels];
    for (const s of incoming) {
      const n = String(Number(s));
      if (!next.includes(n)) next.push(n);
    }
    onChange(next);
    setDraft("");
  };

  const toggle = (n: number) => {
    const s = String(n);
    onChange(
      levels.includes(s) ? levels.filter((x) => x !== s) : [...levels, s],
    );
  };

  const move = (from: number, to: number) => {
    if (to < 0 || to >= levels.length || from === to) return;
    const next = [...levels];
    const [it] = next.splice(from, 1);
    next.splice(to, 0, it);
    onChange(next);
  };

  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <span className="text-xs font-semibold text-slate-600">
          Thứ tự chồng lớp
        </span>
        <div className="grid gap-2 sm:grid-cols-2">
          {(
            [
              [
                "level",
                "Theo thứ tự level đã sắp xếp",
                "Level ở trên được giữ nguyên, level ở dưới bị cắt phần chồng lấn.",
              ],
              [
                "priority",
                "Theo display priority (MicroStation)",
                "Dùng thứ tự hiển thị trong file DGN; thứ tự bên dưới không ảnh hưởng.",
              ],
            ] as const
          ).map(([v, label, hint]) => (
            <label
              key={v}
              className={`flex cursor-pointer gap-2 rounded-lg border px-3 py-2 text-sm ${order === v ? "border-[#115E59] bg-teal-50" : "border-slate-200 bg-white"} ${disabled ? "opacity-60" : ""}`}
            >
              <input
                type="radio"
                name="dgn-level-order"
                checked={order === v}
                disabled={disabled}
                onChange={() => onOrderChange(v)}
                className="mt-0.5 accent-[#115E59]"
              />
              <span>
                <span className="block font-medium text-slate-800">
                  {label}
                </span>
                <span className="block text-xs text-slate-500">{hint}</span>
              </span>
            </label>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <span className="text-xs font-semibold text-slate-600">
          <span className="mr-0.5 text-rose-600">*</span>
          Level cần lấy{" "}
          <span className="font-normal text-slate-400">
            ({DGN_LEVEL_MIN}–{DGN_LEVEL_MAX}
            {levels.length ? ` · đã chọn ${levels.length}` : ""})
          </span>
        </span>
        <div className="flex gap-1.5">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add(draft);
              }
            }}
            disabled={disabled}
            inputMode="numeric"
            placeholder="Nhập level, vd 46 hoặc 46, 40, 42 rồi Enter"
            className="h-9 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none placeholder:text-slate-400 focus:border-[#115E59] focus:ring-2 focus:ring-[#115E59]/15 disabled:bg-slate-50"
          />
          <button
            type="button"
            onClick={() => add(draft)}
            disabled={disabled || !draft.trim()}
            className="h-9 shrink-0 rounded-lg border border-slate-300 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            Thêm
          </button>
        </div>
        {note ? <p className="text-xs text-rose-700">{note}</p> : null}

        <details className="group rounded-lg border border-slate-200 bg-white">
          <summary className="cursor-pointer select-none px-3 py-1.5 text-xs font-semibold text-slate-600">
            Chọn nhanh từ danh sách level 1–{DGN_LEVEL_MAX}
          </summary>
          <div className="grid grid-cols-9 gap-1 border-t border-slate-100 p-2 sm:grid-cols-12">
            {ALL_LEVELS.map((n) => {
              const on = levels.includes(String(n));
              return (
                <button
                  key={n}
                  type="button"
                  disabled={disabled}
                  onClick={() => toggle(n)}
                  aria-pressed={on}
                  className={`h-7 rounded-md text-xs font-semibold tabular-nums transition ${on ? "bg-[#115E59] text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"} disabled:opacity-50`}
                >
                  {n}
                </button>
              );
            })}
          </div>
        </details>
      </div>

      {levels.length === 0 ? (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
          Chưa chọn level nào — cần ít nhất 1 level.
        </p>
      ) : (
        <div className="space-y-1.5">
          <span className="text-xs font-semibold text-slate-600">
            {ranked
              ? "Thứ tự ưu tiên (kéo thả hoặc dùng ▲ ▼)"
              : "Các level đã chọn"}
          </span>
          <ol
            className="space-y-1"
            onDragLeave={() => setOverIdx(null)}
            aria-label="Danh sách level theo thứ tự ưu tiên"
          >
            {levels.map((lv, i) => (
              <li
                key={lv}
                draggable={ranked && !disabled}
                onDragStart={() => setDragFrom(i)}
                onDragOver={(e) => {
                  if (!ranked || dragFrom === null) return;
                  e.preventDefault();
                  setOverIdx(i);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragFrom !== null) move(dragFrom, i);
                  setDragFrom(null);
                  setOverIdx(null);
                }}
                onDragEnd={() => {
                  setDragFrom(null);
                  setOverIdx(null);
                }}
                className={`flex items-center gap-2 rounded-lg border bg-white px-2 py-1 text-sm ${overIdx === i && dragFrom !== i ? "border-[#115E59] bg-teal-50" : "border-slate-200"} ${ranked && !disabled ? "cursor-grab" : ""} ${dragFrom === i ? "opacity-50" : ""}`}
              >
                {ranked ? (
                  <span
                    className="w-6 shrink-0 text-center text-xs font-bold tabular-nums text-slate-400"
                    title="Thứ tự ưu tiên"
                  >
                    {i + 1}
                  </span>
                ) : null}
                <span className="flex-1 font-medium text-slate-800">
                  Level {lv}
                  {ranked && i === 0 ? (
                    <span className="ml-2 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                      Trên cùng
                    </span>
                  ) : null}
                  {ranked && i === levels.length - 1 && levels.length > 1 ? (
                    <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                      Dưới cùng
                    </span>
                  ) : null}
                </span>
                {ranked ? (
                  <>
                    <button
                      type="button"
                      onClick={() => move(i, i - 1)}
                      disabled={disabled || i === 0}
                      className={iconBtn}
                      aria-label={`Đưa level ${lv} lên`}
                    >
                      ▲
                    </button>
                    <button
                      type="button"
                      onClick={() => move(i, i + 1)}
                      disabled={disabled || i === levels.length - 1}
                      className={iconBtn}
                      aria-label={`Đưa level ${lv} xuống`}
                    >
                      ▼
                    </button>
                  </>
                ) : null}
                <button
                  type="button"
                  onClick={() => onChange(levels.filter((x) => x !== lv))}
                  disabled={disabled}
                  className={`${iconBtn} hover:text-rose-600`}
                  aria-label={`Bỏ level ${lv}`}
                >
                  ✕
                </button>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
