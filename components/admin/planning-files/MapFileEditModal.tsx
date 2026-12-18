"use client";

import { useState } from "react";
import { updatePlanningMapFileAction } from "@/app/actions/admin-planning.actions";
import { PlanningModal } from "@/components/admin/PlanningModal";
import {
  LocationPickerFields,
  useLocationPicker,
} from "@/components/admin/CadastralLocationPicker";
import {
  FieldLabel,
  LocationCell,
  TypeBadge,
  ghostBtn,
  input,
  primaryBtn,
} from "@/components/admin/planning-files/parts";
import {
  MAP_FILE_NOTE_MAX,
  MAP_FILE_STATUS_OPTIONS,
  MAP_FILE_TITLE_MAX,
  NO_LOCATION,
  mapFileName,
  type MapFileLocation,
  type MapFilePatch,
  type PlanningMapFile,
  type PlanningMapFileStatus,
} from "@/lib/planning-files";

type LocChoice = "keep" | "change" | "clear";

/** Sửa tiêu đề, năm, ghi chú, trạng thái và vị trí (không đổi nội dung file). */
export function MapFileEditModal({
  file,
  onClose,
  onSaved,
}: {
  file: PlanningMapFile;
  onClose: () => void;
  onSaved: (f: PlanningMapFile) => void;
}) {
  const picker = useLocationPicker();
  const [title, setTitle] = useState(file.title ?? "");
  const [year, setYear] = useState(file.year != null ? String(file.year) : "");
  const [note, setNote] = useState(file.note ?? "");
  const [status, setStatus] = useState<PlanningMapFileStatus>(file.status);
  const [loc, setLoc] = useState<LocChoice>("keep");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const yearOk =
    !year.trim() ||
    (Number.isInteger(Number(year)) &&
      Number(year) >= 1900 &&
      Number(year) <= 2100);

  const location = (): MapFileLocation => {
    const { mode, provinceId, selected, districtIds, oldWardIds } = picker;
    if (mode === "new")
      return {
        ssn: true,
        provinceNewId: provinceId || null,
        wardNewId: Array.from(selected),
      };
    return {
      ssn: false,
      provinceId: provinceId || null,
      districtId: districtIds.length === 1 ? districtIds[0] : null,
      wardId: oldWardIds,
    };
  };

  const save = async () => {
    if (busy) return;
    if (!yearOk) return setError("Năm phải là số nguyên từ 1900 đến 2100.");
    const patch: MapFilePatch = {
      title: title.trim() || null,
      year: year.trim() ? Number(year) : null,
      note: note.trim() || null,
      status,
    };
    if (loc === "clear") patch.location = NO_LOCATION;
    if (loc === "change") {
      if (!picker.provinceId)
        return setError("Chọn tỉnh/thành phố, hoặc chọn “Xoá vị trí”.");
      patch.location = location();
    }
    setError(null);
    setBusy(true);
    const res = await updatePlanningMapFileAction(file.id, patch);
    setBusy(false);
    if (res.success) onSaved(res.data);
    else setError(res.error);
  };

  const radio = "h-4 w-4 accent-[#115E59]";

  return (
    <PlanningModal title="SỬA FILE" size="lg" onClose={onClose} locked={busy}>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
          <TypeBadge type={file.fileType} />
          <span className="font-medium text-slate-900">
            {mapFileName(file)}
          </span>
          {file.code ? (
            <span className="text-xs text-slate-400">mã {file.code}</span>
          ) : null}
          <span className="text-xs text-slate-400">
            · nội dung file không đổi được, muốn thay hãy tải file mới
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-[1fr_9rem_11rem]">
          <FieldLabel label="Tiêu đề">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={MAP_FILE_TITLE_MAX}
              disabled={busy}
              className={input}
            />
          </FieldLabel>
          <FieldLabel label="Năm">
            <input
              value={year}
              onChange={(e) =>
                setYear(e.target.value.replace(/\D/g, "").slice(0, 4))
              }
              inputMode="numeric"
              disabled={busy}
              placeholder="Năm"
              className={input}
            />
          </FieldLabel>
          <FieldLabel label="Trạng thái">
            <select
              value={status}
              onChange={(e) =>
                setStatus(e.target.value as PlanningMapFileStatus)
              }
              disabled={busy}
              className={input}
            >
              {MAP_FILE_STATUS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </FieldLabel>
        </div>

        <FieldLabel label="Ghi chú">
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={MAP_FILE_NOTE_MAX}
            disabled={busy}
            rows={2}
            className={`${input} h-auto py-2`}
          />
        </FieldLabel>

        <div className="rounded-xl border border-slate-200 p-3">
          <p className="mb-2 text-xs font-semibold text-slate-600">Vị trí</p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-700">
            <label className="flex items-center gap-2">
              <input
                type="radio"
                name="loc"
                className={radio}
                checked={loc === "keep"}
                onChange={() => setLoc("keep")}
                disabled={busy}
              />
              Giữ nguyên
              <LocationCell file={file} wide />
            </label>
            <label className="flex items-center gap-2">
              <input
                type="radio"
                name="loc"
                className={radio}
                checked={loc === "change"}
                onChange={() => setLoc("change")}
                disabled={busy}
              />
              Đổi vị trí
            </label>
            <label className="flex items-center gap-2">
              <input
                type="radio"
                name="loc"
                className={radio}
                checked={loc === "clear"}
                onChange={() => setLoc("clear")}
                disabled={busy}
              />
              Xoá vị trí
            </label>
          </div>
          {loc === "change" ? (
            <div className="mt-3">
              <LocationPickerFields picker={picker} disabled={busy} />
            </div>
          ) : null}
        </div>

        {error ? (
          <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">
            {error}
          </p>
        ) : null}
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className={ghostBtn}
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={() => void save()}
            disabled={busy || !yearOk}
            className={primaryBtn}
          >
            {busy ? "Đang lưu…" : "Lưu"}
          </button>
        </div>
      </div>
    </PlanningModal>
  );
}
