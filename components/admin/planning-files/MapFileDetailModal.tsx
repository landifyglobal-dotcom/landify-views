"use client";

import { PlanningModal } from "@/components/admin/PlanningModal";
import {
  LocationCell,
  StatusBadge,
  TypeBadge,
  ghostBtn,
  primaryBtn,
} from "@/components/admin/planning-files/parts";
import { formatBytes, formatTime } from "@/lib/planning-format";
import {
  contentSummary,
  mapFileName,
  type PlanningMapFile,
} from "@/lib/planning-files";

const ids = (v: string[] | null) => (v?.length ? v.join(", ") : "—");
const bboxText = (b: PlanningMapFile["bbox"]) =>
  b ? b.map((n) => n.toFixed(5)).join(", ") : "—";

function Row({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <dt className="text-slate-500">{label}</dt>
      <dd className="min-w-0 font-medium break-words text-slate-800">
        {children}
      </dd>
    </>
  );
}

/** Chi tiết 1 file: nội dung (zoom, khung bao, metadata), vị trí, người tải. */
export function MapFileDetailModal({
  file,
  onClose,
  onEdit,
}: {
  file: PlanningMapFile;
  onClose: () => void;
  onEdit: () => void;
}) {
  const hasMeta = Object.keys(file.metadata ?? {}).length > 0;
  return (
    <PlanningModal title="CHI TIẾT FILE" onClose={onClose}>
      <div className="flex flex-wrap items-center gap-2">
        <TypeBadge type={file.fileType} />
        <StatusBadge status={file.status} />
        <p className="min-w-0 flex-1 font-semibold break-words text-slate-900">
          {mapFileName(file)}
        </p>
      </div>

      <dl className="mt-3 grid gap-x-4 gap-y-1.5 rounded-xl bg-slate-50 px-3 py-3 text-sm sm:grid-cols-[9rem_1fr]">
        <Row label="Mã">{file.code ?? "—"}</Row>
        <Row label="Tên đã lưu">{file.originalFilename}</Row>
        <Row label="Dung lượng">{formatBytes(file.sizeBytes)}</Row>
        <Row label="Nội dung">{contentSummary(file)}</Row>
        {file.planningId ? (
          <Row label="Bản quy hoạch">planningId {file.planningId}</Row>
        ) : null}
        <Row label="Năm">{file.year ?? "—"}</Row>
        <Row label="Vị trí">
          {file.provinceId ||
          file.provinceNewId ||
          file.wardId?.length ||
          file.wardNewId?.length ? (
            <span className="block space-y-1">
              <LocationCell file={file} wide />
              <span className="block text-xs font-normal text-slate-500">
                {file.ssn
                  ? `Tỉnh ${file.provinceNewId ?? "—"} · Xã/phường ${ids(file.wardNewId)}`
                  : `Tỉnh ${file.provinceId ?? "—"} · Quận/huyện ${file.districtId ?? "—"} · Xã/phường ${ids(file.wardId)}`}
              </span>
            </span>
          ) : (
            "—"
          )}
        </Row>
        <Row label="Khung bao">
          <span className="text-xs font-normal">{bboxText(file.bbox)}</span>
          <span className="block text-xs font-normal text-slate-400">
            tây, nam, đông, bắc (WGS84)
          </span>
        </Row>
        <Row label="Tâm">
          {file.latlng
            ? `${file.latlng.lat.toFixed(6)}, ${file.latlng.lng.toFixed(6)}`
            : "—"}
        </Row>
        <Row label="Ghi chú">{file.note || "—"}</Row>
        <Row label="Người tải">
          {file.uploadedBy || "—"}
          {file.accountId ? (
            <span className="text-xs font-normal text-slate-400">
              {" "}
              · TK #{file.accountId}
            </span>
          ) : null}
        </Row>
        <Row label="Tải lúc">{formatTime(file.createdAt)}</Row>
        <Row label="Cập nhật">{formatTime(file.updatedAt)}</Row>
        <Row label="SHA-256">
          <span className="font-mono text-[11px] font-normal break-all">
            {file.sha256 ?? "—"}
          </span>
        </Row>
        {!file.hasFile && !file.planningId ? (
          <Row label="File">Không còn trên máy chủ</Row>
        ) : null}
      </dl>

      {hasMeta ? (
        <details className="mt-3 rounded-xl border border-slate-200 px-3 py-2 text-sm">
          <summary className="cursor-pointer font-semibold text-slate-700">
            Metadata của file
          </summary>
          <pre className="mt-2 max-h-64 overflow-auto rounded-lg bg-slate-900 p-3 text-xs text-slate-100">
            {JSON.stringify(file.metadata, null, 2)}
          </pre>
        </details>
      ) : null}

      <div className="mt-4 flex justify-end gap-2">
        <button type="button" onClick={onClose} className={ghostBtn}>
          Đóng
        </button>
        <button type="button" onClick={onEdit} className={primaryBtn}>
          Sửa
        </button>
      </div>
    </PlanningModal>
  );
}
