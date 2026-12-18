"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { PlanningModal } from "@/components/admin/PlanningModal";
import {
  ArticleAddressFields,
  type AddressValue,
} from "@/components/admin/planning-articles/ArticleAddressFields";
import { CoordinatePickerModal } from "@/components/admin/planning-articles/CoordinatePickerModal";
import { FilePlanningPickerModal } from "@/components/admin/planning-articles/FilePlanningPickerModal";
import {
  Field,
  SwitchPill,
  fieldCls,
} from "@/components/admin/planning-articles/form-ui";
import { RASTER_FILE_TYPES, mapFileName } from "@/lib/planning-files";
import {
  ARTICLE_IMAGE_MAX_BYTES,
  ARTICLE_IMAGE_TYPES,
  ARTICLE_NEW_PROVINCE_ID,
  ARTICLE_STATUS_OPTIONS,
  articleImageUrl,
  articleLocationFromMapFile,
  formatCoordinates,
  layerZoomLabel,
  rasterZoomLabel,
  parseCoordinates,
  type ArticleOptions,
  type PlanningArticle,
} from "@/lib/planning-articles";
import { CAN_THO_MAP_CENTER } from "@/lib/sample-room-listings";

const LAT = [6, 24] as const;
const LNG = [100, 112] as const;

const inVietnam = (p: { lat: number; lng: number }) =>
  p.lat >= LAT[0] && p.lat <= LAT[1] && p.lng >= LNG[0] && p.lng <= LNG[1];
const digits = (v: string) => v.replace(/\D/g, "");

/** Modal "Thêm bài viết mới" / "Sửa bài viết" của bài viết quy hoạch. */
export function PlanningArticleModal({
  article,
  options,
  onClose,
  onSaved,
}: {
  article: PlanningArticle | null;
  options: ArticleOptions;
  onClose: () => void;
  onSaved: () => void;
}) {
  const editing = !!article;
  const fileRef = useRef<HTMLInputElement>(null);

  const [image, setImage] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [title, setTitle] = useState(article?.title ?? "");
  const [status, setStatus] = useState<string>(article?.status ?? "active");
  const [mapType, setMapType] = useState(article?.mapType ?? "");
  const [address, setAddress] = useState<AddressValue>({
    ssn: article?.ssn ?? false,
    provinceId:
      (article?.ssn ? article?.provinceNewId : article?.provinceId) ?? "",
    districtId: article?.districtId ?? "",
    wardIds: (article?.ssn ? article?.wardNewId : article?.wardId) ?? [],
  });
  const [addressText, setAddressText] = useState(article?.addressText ?? "");
  const [coords, setCoords] = useState(
    article ? formatCoordinates(article.latlng) : "",
  );
  const [condition, setCondition] = useState(article?.condition ?? "");
  const [year, setYear] = useState(article ? String(article.year) : "");
  const [pinned, setPinned] = useState(article?.pinned ?? false);
  // Tầng 1 (raster mbtiles/kmz) & tầng 2 (vector dgn/geojson)
  const [layer, setLayer] = useState<{ id: number; label: string } | null>(
    article?.filePlanningId
      ? {
          id: article.filePlanningId,
          label:
            article.filePlanning?.title ||
            article.filePlanning?.originalFilename ||
            "File quy hoạch",
        }
      : null,
  );
  const [vector, setVector] = useState<{ id: number; label: string } | null>(
    article?.fileVectorId
      ? {
          id: article.fileVectorId,
          label:
            article.fileVector?.title ||
            article.fileVector?.originalFilename ||
            "File vector",
        }
      : null,
  );
  const [decisionUrl, setDecisionUrl] = useState(article?.decisionUrl ?? "");

  const [locationNote, setLocationNote] = useState<string | null>(null);
  const [picker, setPicker] = useState<"coords" | "layer" | "vector" | null>(
    null,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!image) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(image);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);

  const point = useMemo(() => parseCoordinates(coords), [coords]);

  const pickImage = (f: File | null) => {
    setError(null);
    if (!f) return;
    if (!ARTICLE_IMAGE_TYPES.includes(f.type))
      return setError("Ảnh phải là PNG, JPEG hoặc WebP.");
    if (f.size > ARTICLE_IMAGE_MAX_BYTES) return setError("Ảnh tối đa 5 MB.");
    setImage(f);
  };

  const validate = (): string | null => {
    if (!editing && !image) return "Chưa chọn hình ảnh.";
    if (!title.trim()) return "Nhập tiêu đề bài viết.";
    if (!mapType) return "Chọn loại bản đồ.";
    if (!layer) return "Chọn tập tin Tầng 1 · Raster (MBTILES / KMZ).";
    if (!address.provinceId) return "Chọn tỉnh/thành phố.";
    if (!point)
      return 'Toạ độ chưa hợp lệ — nhập dạng "vĩ độ, kinh độ", vd 9.723420, 105.620517.';
    if (!inVietnam(point)) {
      return "Toạ độ nằm ngoài Việt Nam (vĩ độ 6–24, kinh độ 100–112) — kiểm tra có bị đảo vĩ độ / kinh độ không.";
    }
    if (!condition) return "Chọn tình trạng.";
    const y = Number(year);
    if (!Number.isInteger(y) || y < 1900 || y > 2100)
      return "Năm phải từ 1900 đến 2100.";
    if (decisionUrl.trim() && !/^https?:\/\//i.test(decisionUrl.trim()))
      return "Link tập tin quyết định phải bắt đầu bằng http:// hoặc https://.";
    return null;
  };

  const submit = async () => {
    if (busy) return;
    const invalid = validate();
    if (invalid || !point) {
      setError(invalid);
      return;
    }
    setError(null);
    setBusy(true);
    const fd = new FormData();
    if (image) fd.append("image", image, image.name);
    const set = (k: string, v: string | number | boolean) =>
      fd.append(k, String(v));
    set("title", title.trim());
    set("status", status);
    set("mapType", mapType);
    set("ssn", address.ssn);
    if (address.ssn) {
      set("provinceNewId", address.provinceId);
      if (address.wardIds.length) set("wardNewId", address.wardIds.join(","));
    } else {
      set("provinceId", address.provinceId);
      if (address.districtId) set("districtId", address.districtId);
      if (address.wardIds.length) set("wardId", address.wardIds.join(","));
    }
    if (addressText) set("addressText", addressText);
    set("lat", point.lat);
    set("lng", point.lng);
    set("condition", condition);
    set("year", Number(year));
    set("pinned", pinned);
    if (layer) set("filePlanningId", layer.id);
    if (vector) set("fileVectorId", vector.id);
    if (decisionUrl.trim()) set("decisionUrl", decisionUrl.trim());

    try {
      const res = await fetch(
        editing
          ? `/api/admin/planning/articles/${article!.id}`
          : "/api/admin/planning/articles",
        {
          method: editing ? "PATCH" : "POST",
          body: fd,
        },
      );
      const json = (await res.json().catch(() => null)) as {
        error?: string | null;
      } | null;
      if (!res.ok || json?.error) {
        setError(json?.error ?? `Lưu thất bại (${res.status}).`);
        return;
      }
      onSaved();
    } catch {
      setError("Không kết nối được máy chủ.");
    } finally {
      setBusy(false);
    }
  };

  const imgSrc =
    preview ?? (article?.hasImage ? articleImageUrl(article) : null);

  return (
    <>
      <PlanningModal
        title={editing ? "SỬA BÀI VIẾT" : "THÊM BÀI VIẾT MỚI"}
        size="lg"
        onClose={onClose}
        locked={busy || picker !== null}
      >
        <div className="space-y-4">
          <Field label="Hình ảnh" required>
            <div>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={busy}
                className="flex h-28 w-28 items-center justify-center overflow-hidden rounded-lg border border-dashed border-slate-300 bg-slate-50 text-sm text-slate-600 transition hover:border-[#115E59]"
                title="PNG, JPEG hoặc WebP, tối đa 5 MB"
              >
                {imgSrc ? (
                  // eslint-disable-next-line @next/next/no-img-element -- ảnh blob / route proxy admin, không qua tối ưu ảnh
                  <img
                    src={imgSrc}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="text-center">
                    <span className="block text-xl leading-none">+</span>Upload
                  </span>
                )}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept={ARTICLE_IMAGE_TYPES.join(",")}
                className="hidden"
                onChange={(e) => {
                  pickImage(e.target.files?.[0] ?? null);
                  e.target.value = "";
                }}
              />
            </div>
          </Field>

          <Field label="Tiêu đề" required>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={200}
              placeholder="Nhập tiêu đề bài viết"
              className={fieldCls}
              disabled={busy}
            />
          </Field>

          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Trạng thái" required>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                disabled={busy}
                className={fieldCls}
              >
                {ARTICLE_STATUS_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Loại bản đồ" required>
              <select
                value={mapType}
                onChange={(e) => setMapType(e.target.value)}
                disabled={busy}
                className={fieldCls}
              >
                <option value="">Loại bản đồ</option>
                {options.mapTypes.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Tình trạng" required>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value)}
                disabled={busy}
                className={fieldCls}
              >
                <option value="">Tình trạng</option>
                {options.conditions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <LayerField
              label="Tầng 1 · Raster (MBTILES / KMZ)"
              required
              hint={rasterZoomLabel(!!vector)}
              empty="Chọn tập tin raster"
              value={layer}
              busy={busy}
              onOpen={() => setPicker("layer")}
              onClear={() => setLayer(null)}
            />
            <LayerField
              label="Tầng 2 · Vector (DGN / GeoJSON)"
              hint={layerZoomLabel("vector")}
              empty="Chọn tập tin vector"
              value={vector}
              busy={busy}
              onOpen={() => setPicker("vector")}
              onClear={() => setVector(null)}
            />
          </div>
          {locationNote ? (
            <p className="-mt-2 rounded-lg bg-teal-50 px-3 py-1.5 text-xs text-teal-800">
              {locationNote}
            </p>
          ) : null}
          <ArticleAddressFields
            value={address}
            onChange={setAddress}
            onText={setAddressText}
            disabled={busy}
          />

          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Toạ độ" required>
              <div className="relative">
                <input
                  value={coords}
                  onChange={(e) => setCoords(e.target.value)}
                  placeholder="00, 00"
                  inputMode="decimal"
                  disabled={busy}
                  className={`${fieldCls} pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setPicker("coords")}
                  disabled={busy}
                  className="absolute right-1 top-1 inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-[#115E59]"
                  title="Chọn toạ độ trên bản đồ"
                  aria-label="Chọn toạ độ trên bản đồ"
                >
                  <svg
                    viewBox="0 0 24 24"
                    width="18"
                    height="18"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z" />
                    <circle cx="12" cy="9.5" r="2.5" />
                  </svg>
                </button>
              </div>
            </Field>
            <Field label="Năm" required>
              <input
                value={year}
                onChange={(e) => setYear(digits(e.target.value).slice(0, 4))}
                inputMode="numeric"
                placeholder="Năm"
                disabled={busy}
                className={fieldCls}
              />
            </Field>
            <Field label="Ghim bài viết">
              <div className="pt-1">
                <SwitchPill
                  checked={pinned}
                  onChange={setPinned}
                  offLabel="Bình thường"
                  onLabel="Đã ghim"
                  disabled={busy}
                />
              </div>
            </Field>
          </div>

          <div>
            <Field label="Tập tin quyết định">
              <input
                value={decisionUrl}
                onChange={(e) => setDecisionUrl(e.target.value)}
                maxLength={500}
                placeholder="Link drive preview"
                disabled={busy}
                className={fieldCls}
              />
            </Field>
          </div>

          {error ? (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">
              {error}
            </p>
          ) : null}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="inline-flex h-10 items-center rounded-lg border border-slate-300 px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={() => void submit()}
              disabled={busy}
              className="inline-flex h-10 items-center rounded-lg bg-[#115E59] px-5 text-sm font-semibold text-white hover:bg-[#0f4f4b] disabled:opacity-60"
            >
              {busy ? "Đang lưu…" : editing ? "Lưu" : "Tạo mới"}
            </button>
          </div>
        </div>
      </PlanningModal>

      {picker === "coords" ? (
        <CoordinatePickerModal
          initial={point && inVietnam(point) ? point : null}
          center={CAN_THO_MAP_CENTER}
          onClose={() => setPicker(null)}
          onPick={(p) => {
            setCoords(formatCoordinates(p));
            setPicker(null);
          }}
        />
      ) : null}
      {picker === "layer" ? (
        <FilePlanningPickerModal
          title="Chọn tầng 1 · raster (MBTILES / KMZ)"
          types={RASTER_FILE_TYPES}
          selectedId={layer?.id ?? null}
          onClose={() => setPicker(null)}
          onPick={(u) => {
            setLayer({ id: u.id, label: mapFileName(u) });
            // Vị trí mặc định của bài = vị trí của tập tin tầng 1 (vẫn sửa tay được)
            const loc = articleLocationFromMapFile(u);
            if (loc.point) setCoords(formatCoordinates(loc.point));
            // loại địa chỉ (cũ / mới) theo tập tin; thiếu địa chỉ hợp lệ thì vẫn đổi loại, để trống phần còn lại
            setAddress(
              loc.address ?? {
                ssn: u.ssn,
                provinceId: u.ssn ? ARTICLE_NEW_PROVINCE_ID : "",
                districtId: "",
                wardIds: [],
              },
            );
            const got = [
              loc.point && "toạ độ",
              loc.address
                ? "tỉnh/thành phố, địa chỉ"
                : `loại địa chỉ (${u.ssn ? "mới" : "cũ"})`,
            ]
              .filter(Boolean)
              .join(" và ");
            setLocationNote(
              got
                ? `Đã lấy ${got} từ tập tin “${mapFileName(u)}”; có thể sửa lại.`
                : null,
            );
            setPicker(null);
          }}
        />
      ) : null}
      {picker === "vector" ? (
        <FilePlanningPickerModal
          title="Chọn tầng 2 · vector (DGN / GeoJSON)"
          types="dgn,geojson"
          selectedId={vector?.id ?? null}
          onClose={() => setPicker(null)}
          onPick={(u) => {
            setVector({ id: u.id, label: mapFileName(u) });
            setPicker(null);
          }}
        />
      ) : null}
    </>
  );
}

/** 1 tầng dữ liệu bản đồ: nút chọn tập tin + ✕ bỏ chọn, kèm khoảng zoom hiển thị */
function LayerField({
  label,
  required,
  hint,
  empty,
  value,
  busy,
  onOpen,
  onClear,
}: {
  label: string;
  required?: boolean;
  hint: string;
  empty: string;
  value: { id: number; label: string } | null;
  busy: boolean;
  onOpen: () => void;
  onClear: () => void;
}) {
  return (
    <div className="space-y-1.5">
      <span className="block text-xs font-semibold text-slate-600">
        {required ? <span className="mr-0.5 text-rose-600">*</span> : null}
        {label}
        <span className="ml-1 font-normal text-slate-400">· {hint}</span>
      </span>
      <div className="flex gap-1.5">
        <button
          type="button"
          onClick={onOpen}
          disabled={busy}
          title={value ? value.label : `${empty} để xem trên bản đồ (SmartGIS)`}
          className="flex h-10 min-w-0 flex-1 items-center justify-center rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800 transition hover:border-[#115E59] disabled:bg-slate-50 disabled:text-slate-400"
        >
          <span className="truncate">{value ? value.label : empty}</span>
        </button>
        {value && !required ? (
          <button
            type="button"
            onClick={onClear}
            disabled={busy}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-rose-600"
            title="Bỏ tập tin đã chọn"
            aria-label="Bỏ tập tin đã chọn"
          >
            ✕
          </button>
        ) : null}
      </div>
    </div>
  );
}
