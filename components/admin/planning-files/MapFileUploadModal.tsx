"use client";

import { useEffect, useRef, useState } from "react";
import { getPlanningServiceStatusAction } from "@/app/actions/admin-planning.actions";
import { PlanningModal } from "@/components/admin/PlanningModal";
import {
  DgnLevelPicker,
  parseLevelList,
  type DgnLevelOrder,
} from "@/components/admin/planning-files/DgnLevelPicker";
import {
  LocationPickerFields,
  useLocationPicker,
} from "@/components/admin/CadastralLocationPicker";
import {
  FieldLabel,
  ghostBtn,
  input,
  primaryBtn,
} from "@/components/admin/planning-files/parts";
import { formatBytes } from "@/lib/planning-format";
import { postMapFile } from "@/lib/planning-files.client";
import {
  MAP_FILE_ACCEPT,
  MAP_FILE_DATA_MAX_BYTES,
  MAP_FILE_MAX_BYTES,
  MAP_FILE_NOTE_MAX,
  MAP_FILE_TITLE_MAX,
  centralToKtt,
  contentSummary,
  isPlanningDataType,
  mapFileTypeOf,
  type MapFileLocation,
  type PlanningMapFile,
} from "@/lib/planning-files";

const stem = (name: string) => name.replace(/\.[^.]+$/, "");

/**
 * Modal tải file. .mbtiles / .kmz: lưu nguyên file (tiêu đề, năm, vị trí đều tuỳ chọn).
 * .geojson / .dgn: xử lý rồi lưu vào dữ liệu quy hoạch → BẮT BUỘC tiêu đề, năm, tỉnh; chọn loại QHSDD / QHXD.
 */
export function MapFileUploadModal({
  onClose,
  onUploaded,
}: {
  onClose: () => void;
  onUploaded: () => void;
}) {
  const picker = useLocationPicker();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [year, setYear] = useState("");
  const [note, setNote] = useState("");
  const [qhType, setQhType] = useState<"1" | "2">("1");
  // DGN: level cần lấy theo thứ tự TRÊN → DƯỚI + cách xếp chồng lớp khi cắt chồng lấn
  const [levels, setLevels] = useState<string[]>([]);
  const [levelOrder, setLevelOrder] = useState<DgnLevelOrder>("level");
  const [ktt, setKtt] = useState("");
  const kttTouched = useRef(false);
  const [serviceKtt, setServiceKtt] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<PlanningMapFile | null>(null);
  const uploading = progress !== null;
  const fileType = file ? mapFileTypeOf(file.name) : null;
  const dataFile = isPlanningDataType(fileType);

  // Lần đầu chọn file DGN: lấy level / kinh tuyến trục mặc định của dịch vụ để điền sẵn
  const defaultsLoaded = useRef(false);
  useEffect(() => {
    if (fileType !== "dgn" || defaultsLoaded.current) return;
    defaultsLoaded.current = true;
    void getPlanningServiceStatusAction().then((st) => {
      if (!st.dgn) return;
      setLevels((cur) => (cur.length ? cur : parseLevelList(st.dgn!.levels)));
      setServiceKtt(st.dgn.ktt || "");
    });
  }, [fileType]);

  // Kinh tuyến trục mặc định theo tỉnh/thành đã chọn (địa chỉ cũ hoặc mới); chưa chọn tỉnh → mặc định của dịch vụ.
  // Người dùng đã sửa tay thì giữ nguyên (nút "Đặt lại" quay về mặc định).
  const provinceCentral = picker.provinces.find(
    (p) => p.id === picker.provinceId,
  )?.central;
  const provinceKtt = centralToKtt(provinceCentral);
  const defaultKtt = provinceKtt ?? (serviceKtt || null);
  useEffect(() => {
    if (!kttTouched.current) setKtt(defaultKtt ?? "");
  }, [defaultKtt]);

  const pick = (f: File | null) => {
    setError(null);
    setDone(null);
    if (!f) return setFile(null);
    if (!mapFileTypeOf(f.name)) {
      setFile(null);
      return setError(
        "Chỉ nhận file .mbtiles, .kmz, .geojson (.json) hoặc .dgn.",
      );
    }
    const max = isPlanningDataType(mapFileTypeOf(f.name))
      ? MAP_FILE_DATA_MAX_BYTES
      : MAP_FILE_MAX_BYTES;
    if (f.size > max) {
      setFile(null);
      return setError(
        `File ${formatBytes(f.size)} vượt giới hạn ${formatBytes(max)}.`,
      );
    }
    setFile(f);
    setTitle((t) => (t.trim() ? t : stem(f.name).slice(0, MAP_FILE_TITLE_MAX)));
  };

  const location = (): MapFileLocation => {
    const { mode, provinceId, selected, districtIds, oldWardIds } = picker;
    if (mode === "new")
      return {
        ssn: true,
        provinceNewId: provinceId || null,
        wardNewId: Array.from(selected),
      };
    // quận/huyện chỉ ghi khi xác định duy nhất (các xã/phường đã chọn cùng 1 quận/huyện)
    return {
      ssn: false,
      provinceId: provinceId || null,
      districtId: districtIds.length === 1 ? districtIds[0] : null,
      wardId: oldWardIds,
    };
  };

  const yearOk =
    !year.trim() ||
    (Number.isInteger(Number(year)) &&
      Number(year) >= 1900 &&
      Number(year) <= 2100);
  // geojson / dgn: bản quy hoạch cần tiêu đề, năm và tỉnh
  const dataOk =
    !dataFile || (!!title.trim() && !!year.trim() && !!picker.provinceId);

  const submit = async () => {
    if (!file || uploading) return;
    if (!yearOk) return setError("Năm phải là số nguyên từ 1900 đến 2100.");
    if (!dataOk)
      return setError("File GeoJSON / DGN cần tiêu đề, năm và tỉnh (địa chỉ).");
    if (fileType === "dgn" && levels.length === 0)
      return setError("File DGN cần chọn ít nhất 1 level.");
    setError(null);
    setProgress(0);
    const planning = dataFile
      ? {
          type: qhType,
          ...(fileType === "dgn"
            ? { levels: levels.join(","), levelOrder, ktt }
            : {}),
        }
      : undefined;
    const res = await postMapFile(
      file,
      { title, year, note, location: location(), planning },
      setProgress,
    );
    setProgress(null);
    if (res.error || !res.data)
      return setError(res.error ?? "Tải lên thất bại.");
    setDone(res.data);
    setFile(null);
    if (inputRef.current) inputRef.current.value = "";
    onUploaded();
  };

  return (
    <PlanningModal
      title="TẢI FILE LÊN"
      size="lg"
      onClose={onClose}
      locked={uploading}
    >
      {done ? (
        <div className="space-y-4">
          <div className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
            <p className="font-semibold">
              Đã tải lên “{done.title || done.code}”
            </p>
            <p className="mt-1">
              Mã {done.code} · {done.fileType.toUpperCase()} ·{" "}
              {formatBytes(done.sizeBytes)} · {contentSummary(done)}
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDone(null)}
              className={ghostBtn}
            >
              Tải file khác
            </button>
            <button type="button" onClick={onClose} className={primaryBtn}>
              Xong
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <FieldLabel
            required
            label="File (.mbtiles, .kmz, .geojson hoặc .dgn)"
            hint={`· mbtiles / kmz tối đa ${formatBytes(MAP_FILE_MAX_BYTES)}; geojson / dgn tối đa ${formatBytes(MAP_FILE_DATA_MAX_BYTES)}`}
          >
            <input
              ref={inputRef}
              type="file"
              accept={MAP_FILE_ACCEPT}
              disabled={uploading}
              onChange={(e) => pick(e.target.files?.[0] ?? null)}
              className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-slate-700 hover:file:bg-slate-200"
            />
          </FieldLabel>
          {file ? (
            <p className="-mt-2 text-xs text-slate-500">
              {file.name} · {formatBytes(file.size)}
            </p>
          ) : null}

          <div className="rounded-xl border border-slate-200 p-3">
            <p className="mb-2 text-xs font-semibold text-slate-600">
              {dataFile ? (
                <span className="mr-0.5 text-rose-600">*</span>
              ) : null}
              Vị trí{" "}
              <span className="font-normal text-slate-400">
                {dataFile
                  ? "(chọn tỉnh)"
                  : "(tuỳ chọn — để trống nếu file không gắn với xã/phường cụ thể)"}
              </span>
            </p>
            <LocationPickerFields picker={picker} disabled={uploading} />
          </div>

          <div className="grid gap-3 sm:grid-cols-[1fr_9rem]">
            <FieldLabel
              label="Tiêu đề"
              required={dataFile}
              hint={dataFile ? undefined : "(tuỳ chọn)"}
            >
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={MAP_FILE_TITLE_MAX}
                disabled={uploading}
                placeholder="Tên hiển thị của file"
                className={input}
              />
            </FieldLabel>
            <FieldLabel
              label="Năm"
              required={dataFile}
              hint={dataFile ? undefined : "(tuỳ chọn)"}
            >
              <input
                value={year}
                onChange={(e) =>
                  setYear(e.target.value.replace(/\D/g, "").slice(0, 4))
                }
                inputMode="numeric"
                disabled={uploading}
                placeholder="Năm"
                className={input}
              />
            </FieldLabel>
          </div>

          {dataFile ? (
            <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
              <p className="text-xs text-emerald-900">
                {fileType === "dgn"
                  ? "File DGN được chuyển đổi chạy nền rồi lưu vào dữ liệu quy hoạch. Theo dõi kết quả ở chi tiết file."
                  : "File GeoJSON (toạ độ WGS84) được lưu vào dữ liệu quy hoạch; không giữ lại file gốc."}
              </p>
              <div
                className={`grid gap-3 ${fileType === "dgn" ? "sm:grid-cols-2" : ""}`}
              >
                <FieldLabel label="Loại quy hoạch">
                  <select
                    value={qhType}
                    onChange={(e) =>
                      setQhType(e.target.value === "2" ? "2" : "1")
                    }
                    disabled={uploading}
                    className={input}
                  >
                    <option value="1">QHSDD — sử dụng đất</option>
                    <option value="2">QHXD — xây dựng</option>
                  </select>
                </FieldLabel>
                {fileType === "dgn" ? (
                  <div className="space-y-1.5">
                    <span className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-600">
                      <span>
                        Kinh tuyến trục
                        <span className="ml-1 font-normal text-slate-400">
                          (độ.phút, vd 105.30)
                        </span>
                      </span>
                      {defaultKtt && ktt.trim() !== defaultKtt ? (
                        <button
                          type="button"
                          disabled={uploading}
                          onClick={() => {
                            kttTouched.current = false;
                            setKtt(defaultKtt);
                          }}
                          title="Đặt lại về giá trị mặc định"
                          className="rounded-md px-1.5 py-0.5 font-semibold text-[#115E59] hover:bg-teal-50 disabled:text-slate-400"
                        >
                          Đặt lại {defaultKtt}
                        </button>
                      ) : null}
                    </span>
                    <input
                      value={ktt}
                      onChange={(e) => {
                        kttTouched.current = true;
                        setKtt(e.target.value);
                      }}
                      disabled={uploading}
                      placeholder="Mặc định của dịch vụ"
                      title={
                        provinceKtt
                          ? `Mặc định theo tỉnh/thành đã chọn (${provinceCentral}° = ${provinceKtt}), sửa được`
                          : undefined
                      }
                      className={input}
                    />
                    {provinceKtt ? (
                      <p className="text-xs text-slate-500">
                        Theo tỉnh/thành đã chọn: {provinceCentral}° ={" "}
                        {provinceKtt} (độ.phút)
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </div>
              {fileType === "dgn" ? (
                <DgnLevelPicker
                  levels={levels}
                  onChange={setLevels}
                  order={levelOrder}
                  onOrderChange={setLevelOrder}
                  disabled={uploading}
                />
              ) : null}
            </div>
          ) : null}

          <FieldLabel label="Ghi chú" hint="(tuỳ chọn)">
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={MAP_FILE_NOTE_MAX}
              disabled={uploading}
              rows={2}
              className={`${input} h-auto py-2`}
            />
          </FieldLabel>

          {uploading ? (
            <div>
              <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full bg-[#115E59] transition-[width]"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {progress! >= 100
                  ? "Đang kiểm tra và lưu file…"
                  : `Đang tải lên… ${progress}%`}
              </p>
            </div>
          ) : null}
          {error ? (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">
              {error}
            </p>
          ) : null}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={uploading}
              className={ghostBtn}
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={() => void submit()}
              disabled={!file || uploading || !yearOk || !dataOk}
              className={primaryBtn}
            >
              {uploading ? `Đang tải… ${progress}%` : "Tải lên"}
            </button>
          </div>
        </div>
      )}
    </PlanningModal>
  );
}
