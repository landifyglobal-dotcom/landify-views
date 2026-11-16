'use client';

import { downloadMyFileUploadBlob } from './api';
import type { UseImportWizardStateResult, DgnFileItem } from './state';
import { LEVELS, csvLevels } from './state';
import styles from './ImportWizard.module.css';
import { FullScreenLoading } from '@/components/ui/FullScreenLoading';
import {
  buildImportConfigPreview,
  canChooseDcType,
  DC_TYPE,
  DC_TYPE_BADGE_CLASS,
  DC_TYPE_DESCRIPTIONS,
  DC_TYPE_LABELS,
  fileExtension,
  getSelectableDcTypes,
  type DcType,
} from '@/lib/dc-type';
import { useMemo, useState, type ReactNode } from 'react';

const filterFieldClass =
  'w-full rounded-lg border-0 bg-white px-3 py-2.5 text-sm text-slate-800 shadow-sm ring-1 ring-slate-200/80 transition placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/30 disabled:cursor-not-allowed disabled:opacity-50';
const filterLabelClass = 'mb-1.5 block text-[11px] font-medium uppercase tracking-wide text-slate-400';

function RequiredMark() {
  return (
    <span className="ml-0.5 font-semibold text-red-600" aria-hidden="true">
      *
    </span>
  );
}

function statusLabel(status: DgnFileItem['status']) {
  return status === 'active' ? 'Hoạt động' : 'Ngừng';
}

function formatUploadAt(iso: string) {
  if (!iso?.trim()) return '—';
  try {
    return new Date(iso).toLocaleString('vi-VN', {
      dateStyle: 'short',
      timeStyle: 'short',
    });
  } catch {
    return iso;
  }
}

function MetadataCell({ text }: { text: string }) {
  const raw = text?.trim() ?? '';
  const [show, setShow] = useState(false);
  if (!raw) {
    return <span className="text-slate-400">—</span>;
  }
  return (
    <div
      className="relative min-w-0"
      onMouseEnter={() => setShow(true)}
      onMouseLeave={() => setShow(false)}
    >
      <p className="truncate font-mono text-[11px] leading-snug text-slate-600">{raw}</p>
      {show ? (
        <div className="absolute left-0 top-full z-20 mt-1 max-h-48 max-w-sm overflow-auto rounded-md border border-slate-700 bg-slate-900 px-2 py-1.5 font-mono text-[11px] leading-relaxed text-white shadow-lg">
          {raw}
        </div>
      ) : null}
    </div>
  );
}

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 border-b border-slate-100 py-2.5 sm:grid-cols-[9.5rem_1fr] sm:gap-3">
      <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="min-w-0 text-sm text-slate-900">{children}</dd>
    </div>
  );
}

function formatMetadataBlock(note: string) {
  const raw = note?.trim() ?? '';
  if (!raw) return '—';
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return raw;
  }
}

function FileUploadDetailModal({ item, onClose }: { item: DgnFileItem; onClose: () => void }) {
  const [downloadBusy, setDownloadBusy] = useState(false);
  const [downloadErr, setDownloadErr] = useState<string | null>(null);
  const u = formatUploaderCell(item);
  const uploaderTitle = u.secondary ? `${u.primary} — ${u.secondary}` : u.primary;
  const meta = formatMetadataBlock(item.note);

  const fallbackDownloadName =
    item.fileType && item.fileName && !item.fileName.toLowerCase().endsWith(`.${item.fileType.toLowerCase()}`)
      ? `${item.fileName}.${item.fileType}`
      : item.fileName || `upload-${item.id}`;

  const handleDownload = async () => {
    setDownloadErr(null);
    setDownloadBusy(true);
    try {
      const { blob, filename } = await downloadMyFileUploadBlob(item.id, fallbackDownloadName);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      setDownloadErr(e instanceof Error ? e.message : 'Không tải được file.');
    } finally {
      setDownloadBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/40 px-3 py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="file-upload-detail-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-3">
          <h3 id="file-upload-detail-title" className="text-base font-semibold text-slate-900">
            Chi tiết file upload
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-500 hover:bg-slate-100"
            aria-label="Đóng"
          >
            ✕
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-2">
          <p className="mb-2 text-xs text-slate-500">
            Xem thông tin cơ bản từ bản ghi đã tải. Cập nhật trên máy chủ sẽ bổ sung sau.
          </p>
          <dl>
            <DetailRow label="Mã upload">#{item.id}</DetailRow>
            <DetailRow label="Tên file">{item.fileName || '—'}</DetailRow>
            <DetailRow label="Loại file">{item.fileType ? `.${item.fileType}` : '—'}</DetailRow>
            <DetailRow label="Loại DC">
              <DcTypeBadge dcType={item.dcType} />
            </DetailRow>
            <DetailRow label="Năm dữ liệu">{item.year ? String(item.year) : '—'}</DetailRow>
            <DetailRow label="Ngày upload">{formatUploadAt(item.uploadedAt)}</DetailRow>
            <DetailRow label="Chế độ địa bàn">
              {item.ssn ? 'SSN (trước sáp nhập)' : 'DCC (sau sáp nhập)'}
            </DetailRow>
            <DetailRow label="Người upload">
              <div className="min-w-0" title={uploaderTitle !== '—' ? uploaderTitle : undefined}>
                <p className="font-medium">{u.primary}</p>
                {u.secondary ? <p className="text-xs text-slate-500">{u.secondary}</p> : null}
                {item.uploadedByAccountId != null ? (
                  <p className="mt-0.5 text-xs text-slate-400">Tài khoản #{item.uploadedByAccountId}</p>
                ) : null}
              </div>
            </DetailRow>
            <DetailRow label="Trạng thái">
              <StatusBadge status={item.status} />
            </DetailRow>
            <DetailRow label="Mã tỉnh / huyện / xã">
              <p className="break-all font-mono text-xs text-slate-700">
                {[item.provinceId, item.districtId, item.wardId].filter(Boolean).join(' · ') || '—'}
              </p>
            </DetailRow>
            {item.provinceNewId || item.wardNewId ? (
              <DetailRow label="Địa bàn mới (DCC)">
                <p className="break-all font-mono text-xs text-slate-700">
                  {[item.provinceNewId, item.wardNewId].filter(Boolean).join(' · ') || '—'}
                </p>
              </DetailRow>
            ) : null}
            <DetailRow label="Địa chỉ (SSN)">
              <p className="whitespace-pre-wrap text-slate-700">{item.address?.trim() || '—'}</p>
            </DetailRow>
            <DetailRow label="Địa chỉ (DCC)">
              <p className="whitespace-pre-wrap text-slate-700">{item.address_new?.trim() || '—'}</p>
            </DetailRow>
            <DetailRow label="Metadata">
              <pre className="max-h-52 overflow-auto rounded-lg border border-slate-200 bg-slate-50 p-2 font-mono text-[11px] leading-relaxed text-slate-800">
                {meta}
              </pre>
            </DetailRow>
          </dl>
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-slate-200 px-4 py-3">
          {downloadErr ? (
            <p className="mr-auto max-w-full text-xs text-red-600">{downloadErr}</p>
          ) : null}
          <button
            type="button"
            disabled={downloadBusy || item.status !== 'active'}
            onClick={() => void handleDownload()}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {downloadBusy ? 'Đang tải…' : 'Tải file gốc'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}

function formatUploaderCell(item: DgnFileItem) {
  const name = item.uploadedByName?.trim();
  const email = item.uploadedByEmail?.trim();
  if (name && email) return { primary: name, secondary: email };
  if (name) return { primary: name, secondary: null };
  if (email) return { primary: email, secondary: null };
  if (item.uploadedByAccountId != null) {
    return { primary: `Tài khoản #${item.uploadedByAccountId}`, secondary: null };
  }
  return { primary: '—', secondary: null };
}

function UploaderCell({ item }: { item: DgnFileItem }) {
  const u = formatUploaderCell(item);
  const title = u.secondary ? `${u.primary} — ${u.secondary}` : u.primary;
  return (
    <div className="min-w-0" title={title !== '—' ? title : undefined}>
      <p className="truncate font-medium text-slate-800">{u.primary}</p>
      {u.secondary ? <p className="truncate text-xs text-slate-500">{u.secondary}</p> : null}
    </div>
  );
}

function StatusBadge({ status }: { status: DgnFileItem['status'] }) {
  return (
    <span
      className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
        status === 'active'
          ? 'bg-emerald-100 text-emerald-700'
          : 'bg-slate-200 text-slate-700'
      }`}
    >
      {statusLabel(status)}
    </span>
  );
}

function DcTypeBadge({ dcType, compact }: { dcType: DcType | null | undefined; compact?: boolean }) {
  if (!dcType) {
    return <span className="text-slate-400">—</span>;
  }
  const label = DC_TYPE_LABELS[dcType] ?? dcType;
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${DC_TYPE_BADGE_CLASS[dcType]} ${
        compact ? '' : 'whitespace-nowrap'
      }`}
      title={DC_TYPE_DESCRIPTIONS[dcType]}
    >
      {label}
    </span>
  );
}

function DcTypeSelector({
  file,
  value,
  onChange,
}: {
  file: File | null;
  value: DcType;
  onChange: (next: DcType) => void;
}) {
  const ext = file ? fileExtension(file.name) : '';
  const options = file ? getSelectableDcTypes(ext) : [DC_TYPE.LE];
  const choosable = file ? canChooseDcType(ext) : false;

  return (
    <div className="space-y-2">
      <label className="text-xs font-semibold text-slate-700">
        Loại dữ liệu DC
        <RequiredMark />
      </label>
      {choosable ? (
        <div className={`grid grid-cols-2 gap-2 ${styles.dcTypeGrid}`}>
          {options.map((opt) => {
            const active = value === opt;
            return (
              <button
                key={opt}
                type="button"
                onClick={() => onChange(opt)}
                className={`rounded-lg border px-3 py-2.5 text-left transition ${
                  active
                    ? styles.dcTypeOptionActive
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-2">
                  <DcTypeBadge dcType={opt} />
                </span>
                <p className="mt-1 text-[11px] leading-snug text-slate-500">
                  {DC_TYPE_DESCRIPTIONS[opt]}
                </p>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="flex min-h-10 items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
          <DcTypeBadge dcType={value} />
          <span className="text-xs text-slate-500">
            {file
              ? ext === 'zip'
                ? 'File .zip — tự nhận dạng ZIP'
                : 'File .dxf — mặc định DC lẻ'
              : 'Chọn file để xác định loại DC'}
          </span>
        </div>
      )}
    </div>
  );
}

function ImportConfigPreviewBox({
  dcType,
  year,
  central,
  levelBorder,
  levelLabel,
  levelUpload,
}: {
  dcType: DcType;
  year: string;
  central: string;
  levelBorder: number[];
  levelLabel: number[];
  levelUpload: number[];
}) {
  const preview = useMemo(() => {
    const parsedYear = Number(year.trim());
    const parsedCentral = Number(central.trim());
    if (!Number.isFinite(parsedYear) || !Number.isFinite(parsedCentral)) return null;
    return buildImportConfigPreview({
      dcType,
      year: parsedYear,
      central: parsedCentral,
      levelBorder,
      levelLabel,
      levelUpload,
    });
  }, [central, dcType, levelBorder, levelLabel, levelUpload, year]);

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/90 p-3">
      <p className="text-xs font-semibold text-slate-700">Tham số import (xem trước)</p>
      <pre className="mt-2 max-h-36 overflow-auto rounded-md border border-slate-200 bg-white p-2 font-mono text-[11px] leading-relaxed text-slate-800">
        {preview ? JSON.stringify(preview, null, 2) : 'Nhập năm và central để xem JSON gửi lên API'}
      </pre>
    </div>
  );
}

const MAX_SELECTABLE_LEVELS = 10;

function LevelSelector({
  title,
  values,
  onChange,
  maxSelectable,
}: {
  title: string;
  values: number[];
  onChange: (values: number[]) => void;
  maxSelectable?: number;
}) {
  const valueSet = new Set(values);
  const limit = Number.isFinite(maxSelectable) && (maxSelectable as number) > 0 ? (maxSelectable as number) : null;
  const reachedLimit = limit != null ? values.length >= limit : false;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-semibold text-slate-700">
          {title}
          {limit != null ? ` (${Math.min(values.length, limit)}/${limit})` : ''}
        </label>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onChange([])}
            className="text-[10px] font-semibold text-slate-600 hover:underline"
          >
            Xóa
          </button>
        </div>
      </div>

      <div className="max-h-28 overflow-auto rounded-md border border-slate-200 p-1.5">
        <div className="grid grid-cols-8 gap-1">
          {LEVELS.map((lv) => {
            const active = valueSet.has(lv);
            return (
              <button
                key={lv}
                type="button"
                onClick={() => {
                  if (active) {
                    onChange(values.filter((v) => v !== lv));
                  } else {
                    if (reachedLimit) {
                      return;
                    }
                    onChange([...values, lv]);
                  }
                }}
                className={`rounded border px-0 py-0.5 text-[10px] font-medium leading-5 transition ${
                  active
                    ? 'border-teal-600 bg-teal-50 text-teal-700'
                    : reachedLimit
                      ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
                aria-disabled={!active && reachedLimit}
              >
                {lv}
              </button>
            );
          })}
        </div>
      </div>

      <div className="min-h-8 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-600">
        {values.length ? csvLevels(values) : 'Chưa chọn level'}
      </div>
      {reachedLimit ? (
        <p className="text-[11px] font-medium text-amber-700">
          Đã đạt giới hạn tối đa {limit} level.
        </p>
      ) : null}
    </div>
  );
}

export function ImportWizardView({ state }: { state: UseImportWizardStateResult }) {
  const {
    showUploadModal,
    isUploading,
    submitError,
    submitSuccess,
    locationMode,
    locationOptionsBusy,
    locationError,
    provinceOptions,
    searchDistrictOptions,
    searchWardOptions,
    uploadDistrictOptions,
    uploadWardOptions,
    searchName,
    searchProvince,
    searchDistrict,
    searchWard,
    searchYear,
    searchFileExt,
    searchUploadedFrom,
    searchUploadedTo,
    searchLimit,
    searchUploadedByAccountId,
    uploadListPagination,
    listLoading,
    listError,
    deletingUploadId,
    deleteMyFileUploadRow,
    enableOrgMemberUploadFilter,
    organizationMembers,
    orgMembersLoading,
    organizationOwnerAccountId,
    pickedFile,
    dcType,
    provinceId,
    districtId,
    wardId,
    year,
    central,
    zoneWide,
    levelUpload,
    levelLabel,
    levelBorder,
    metadata,
    filteredFiles,
    fileCount,
    setShowUploadModal,
    setSubmitError,
    setSubmitSuccess,
    setLocationMode,
    setSearchName,
    setSearchProvince,
    setSearchDistrict,
    setSearchWard,
    setSearchYear,
    setSearchFileExt,
    setSearchUploadedFrom,
    setSearchUploadedTo,
    setSearchLimit,
    setSearchUploadedByAccountId,
    loadMyUploads,
    setPickedFile,
    setDcType,
    setProvinceId,
    setDistrictId,
    setWardId,
    setWard,
    setYear,
    setCentral,
    setZoneWide,
    setLevelUpload,
    setLevelLabel,
    setLevelBorder,
    setMetadata,
    resetSearch,
    resetUploadForm,
    submitImport,
  } = state;

  const [extraFiltersOpen, setExtraFiltersOpen] = useState(false);
  const [fileDetailItem, setFileDetailItem] = useState<DgnFileItem | null>(null);

  const canPrev = uploadListPagination.page > 1;
  const canNext =
    uploadListPagination.totalPages > 0 &&
    uploadListPagination.page < uploadListPagination.totalPages;

  const loadingMessage = isUploading
    ? 'Đang tải lên và xử lý file...'
    : locationOptionsBusy
      ? 'Đang tải danh mục địa bàn...'
      : '';

  return (
    <div className="space-y-5">
      <FullScreenLoading open={isUploading || locationOptionsBusy} message={loadingMessage} />
      <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm ring-1 ring-slate-900/[0.04] sm:p-6">
        <div className="flex flex-col gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-slate-900">Quản lý dữ liệu tải lên</h2>
            <p className="mt-0.5 text-sm text-slate-500">Dữ liệu quản lý — tra cứu bản ghi đã tải</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setLocationMode((prev) => (prev === 'old' ? 'new' : 'old'))}
              className={`${styles.modeSwitch} ${
                locationMode === 'new'
                  ? styles.modeSwitchActive
                  : styles.modeSwitchInactive
              }`}
              aria-label="Chuyển chế độ dữ liệu địa bàn"
              title="Chọn dữ liệu trước/sau sáp nhập"
            >
              <span className="px-2">{locationMode === 'new' ? 'DCC' : 'SSN'}</span>
              <span
                className={`${styles.modeThumb} ${
                  locationMode === 'new' ? '' : styles.modeThumbInactive
                }`}
              />
            </button>
            <p className="text-sm text-slate-600">
              <span className="text-slate-400">Địa bàn:</span>{' '}
              <span className="font-medium text-slate-800">
                {locationMode === 'new' ? 'Sau sáp nhập' : 'Trước sáp nhập'}
              </span>
            </p>
            {locationOptionsBusy ? (
              <span className="text-xs text-slate-400">Đang tải…</span>
            ) : null}
          </div>
        </div>

        {locationError ? (
          <p className="mt-4 rounded-lg border border-amber-200/80 bg-amber-50/90 px-3 py-2.5 text-sm text-amber-900">
            {locationError}
          </p>
        ) : null}

        {listError ? (
          <p className="mt-4 rounded-lg border border-red-200/80 bg-red-50/90 px-3 py-2.5 text-sm text-red-800">
            {listError}
          </p>
        ) : null}

        <div className="mt-5 rounded-xl bg-slate-50/80 p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="min-w-0 flex-1">
              <label htmlFor="import-search-name" className={filterLabelClass}>
                Tìm theo tên file
              </label>
              <input
                id="import-search-name"
                value={searchName}
                onChange={(event) => setSearchName(event.target.value)}
                placeholder="Ví dụ: bản đồ khu vực…"
                className={filterFieldClass}
              />
            </div>
            <button
              type="button"
              onClick={() => setExtraFiltersOpen((v) => !v)}
              className="shrink-0 rounded-lg px-4 py-2.5 text-sm font-medium text-slate-600 ring-1 ring-slate-200/90 transition hover:bg-white hover:text-slate-900"
              aria-expanded={extraFiltersOpen}
            >
              {extraFiltersOpen ? 'Thu gọn bộ lọc' : 'Thêm bộ lọc'}
            </button>
          </div>

          <div
            className={`mt-4 grid gap-4 ${locationMode === 'old' ? 'sm:grid-cols-2 lg:grid-cols-3' : 'sm:grid-cols-2'}`}
          >
            <div>
              <label className={filterLabelClass}>Tỉnh / Thành phố</label>
              <select
                value={searchProvince}
                onChange={(event) => {
                  setSearchProvince(event.target.value);
                  setSearchDistrict('');
                  setSearchWard('');
                }}
                className={filterFieldClass}
                disabled={locationOptionsBusy || !provinceOptions.length}
              >
                <option value="">Chọn tỉnh, thành</option>
                {provinceOptions.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </div>
            {locationMode === 'old' ? (
              <div>
                <label className={filterLabelClass}>Quận / Huyện</label>
                <select
                  value={searchDistrict}
                  onChange={(event) => {
                    setSearchDistrict(event.target.value);
                    setSearchWard('');
                  }}
                  className={filterFieldClass}
                  disabled={!searchProvince}
                >
                  <option value="">Chọn quận, huyện</option>
                  {searchDistrictOptions.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
            <div>
              <label className={filterLabelClass}>Xã / Phường</label>
              <select
                value={searchWard}
                onChange={(event) => setSearchWard(event.target.value)}
                className={filterFieldClass}
                disabled={!searchProvince || (locationMode === 'old' && !searchDistrict)}
              >
                <option value="">Chọn phường, xã</option>
                {searchWardOptions.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {extraFiltersOpen ? (
            <div className="mt-5 grid gap-4 border-t border-slate-200/80 pt-5 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className={filterLabelClass}>Năm</label>
                <input
                  value={searchYear}
                  onChange={(event) => setSearchYear(event.target.value)}
                  placeholder="Ví dụ: 2026"
                  inputMode="numeric"
                  className={filterFieldClass}
                />
              </div>
              <div>
                <label className={filterLabelClass}>Loại file</label>
                <input
                  value={searchFileExt}
                  onChange={(event) => setSearchFileExt(event.target.value)}
                  placeholder="zip, dgn, dxf…"
                  className={filterFieldClass}
                />
              </div>
              <div>
                <label className={filterLabelClass}>Ngày tải từ</label>
                <input
                  type="date"
                  value={searchUploadedFrom}
                  onChange={(event) => setSearchUploadedFrom(event.target.value)}
                  className={filterFieldClass}
                />
              </div>
              <div>
                <label className={filterLabelClass}>Ngày tải đến</label>
                <input
                  type="date"
                  value={searchUploadedTo}
                  onChange={(event) => setSearchUploadedTo(event.target.value)}
                  className={filterFieldClass}
                />
              </div>
              <div>
                <label className={filterLabelClass}>Số dòng / trang</label>
                <select
                  value={searchLimit}
                  onChange={(event) => setSearchLimit(event.target.value)}
                  className={filterFieldClass}
                >
                  <option value="10">10</option>
                  <option value="20">20</option>
                  <option value="50">50</option>
                  <option value="100">100</option>
                </select>
              </div>
              {enableOrgMemberUploadFilter ? (
                <div className="sm:col-span-2 lg:col-span-2">
                  <label className={filterLabelClass}>Người upload</label>
                  <select
                    value={searchUploadedByAccountId}
                    onChange={(event) => setSearchUploadedByAccountId(event.target.value)}
                    disabled={orgMembersLoading}
                    className={filterFieldClass}
                  >
                    <option value="">Tất cả thành viên</option>
                    {organizationMembers.map((m) => {
                      const isOrgOwner =
                        organizationOwnerAccountId != null &&
                        m.memberAccountId === organizationOwnerAccountId;
                      return (
                        <option key={m.memberAccountId} value={String(m.memberAccountId)}>
                          {(m.fullname || '—').trim()} · {m.email || '—'}
                          {isOrgOwner ? ' — Trưởng nhóm' : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 pt-5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setExtraFiltersOpen(false);
                  resetSearch();
                }}
                className="rounded-lg px-4 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-white hover:ring-1 hover:ring-slate-200/80"
              >
                Đặt lại
              </button>
              <button
                type="button"
                disabled={listLoading}
                onClick={() => void loadMyUploads(1)}
                className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-55"
              >
                {listLoading ? 'Đang tải…' : 'Tìm kiếm'}
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                className="rounded-lg border border-slate-200/90 bg-white px-3 py-2 text-xs font-medium text-slate-500 transition hover:border-slate-300 hover:text-slate-700"
              >
                In
              </button>
              <button
                type="button"
                className="rounded-lg border border-slate-200/90 bg-white px-3 py-2 text-xs font-medium text-slate-500 transition hover:border-slate-300 hover:text-slate-700"
              >
                Excel
              </button>
              <button
                type="button"
                className="rounded-lg border border-slate-200/90 bg-white px-3 py-2 text-xs font-medium text-slate-500 transition hover:border-slate-300 hover:text-slate-700"
              >
                PDF
              </button>
            </div>
          </div>
        </div>

        {submitSuccess ? (
          <p className="mt-3 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
            {submitSuccess}
          </p>
        ) : null}

        <div className="mt-4 rounded-lg border border-slate-200">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-3 py-2">
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
              <p className="text-sm font-semibold text-slate-700">
                Tổng bản ghi:{' '}
                <span className="text-slate-900">{fileCount.toLocaleString('vi-VN')}</span>
                {uploadListPagination.totalPages > 0 ? (
                  <span className="ml-2 font-normal text-slate-500">
                    · Trang {uploadListPagination.page}/{uploadListPagination.totalPages}
                  </span>
                ) : null}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={listLoading || !canPrev}
                  onClick={() => void loadMyUploads(uploadListPagination.page - 1)}
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Trang trước
                </button>
                <button
                  type="button"
                  disabled={listLoading || !canNext}
                  onClick={() => void loadMyUploads(uploadListPagination.page + 1)}
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Trang sau
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setSubmitError(null);
                setSubmitSuccess(null);
                setShowUploadModal(true);
              }}
              className="shrink-0 rounded-md bg-teal-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-teal-800"
            >
              Tải lên
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[60rem] table-fixed border-collapse text-sm">
              <colgroup>
                <col className="w-10" />
                <col className="w-[14%]" />
                <col className="w-[13%]" />
                <col className="w-[5.5rem]" />
                <col className="w-14" />
                <col className="w-11" />
                <col className="w-[7.25rem]" />
                <col className="w-[8.5rem]" />
                <col className="w-[24%]" />
                <col className="w-[6.5rem]" />
                <col className="w-28" />
              </colgroup>
              <thead>
                <tr className="bg-white text-left text-xs uppercase tracking-wide text-slate-500">
                  <th className="px-2 py-2 text-right tabular-nums">#</th>
                  <th className="px-2 py-2">Tên file</th>
                  <th className="px-2 py-2">Người upload</th>
                  <th className="px-2 py-2">Loại DC</th>
                  <th className="px-2 py-2">Loại</th>
                  <th className="px-2 py-2">Năm</th>
                  <th className="px-2 py-2 whitespace-nowrap">Ngày upload</th>
                  <th className="px-2 py-2">Metadata</th>
                  <th className="px-2 py-2">Địa chỉ</th>
                  <th className="px-2 py-2">Trạng thái</th>
                  <th className="px-2 py-2">Hành động</th>
                </tr>
              </thead>
              <tbody className={listLoading ? 'opacity-60' : undefined}>
                {listLoading && filteredFiles.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="px-3 py-8 text-center text-slate-500">
                      Đang tải danh sách upload...
                    </td>
                  </tr>
                ) : null}
                {filteredFiles.map((item, index) => {
                  const addressLine = item.ssn ? item.address_new || '' : item.address || '';
                  const addressTitle = addressLine.trim() || undefined;
                  return (
                  <tr key={item.id} className="border-t border-slate-100">
                    <td className="px-2 py-2 text-right tabular-nums text-slate-600">
                      {(uploadListPagination.page - 1) * uploadListPagination.limit + index + 1}
                    </td>
                    <td className="min-w-0 px-2 py-2 align-top">
                      <p className="truncate font-medium text-slate-800" title={item.fileName}>
                        {item.fileName}
                      </p>
                    </td>
                    <td className="min-w-0 px-2 py-2 align-top">
                      <UploaderCell item={item} />
                    </td>
                    <td className="px-2 py-2 align-top">
                      <DcTypeBadge dcType={item.dcType} compact />
                    </td>
                    <td className="px-2 py-2 text-slate-700">{item.fileType}</td>
                    <td className="px-2 py-2 tabular-nums text-slate-700">{item.year}</td>
                    <td className="px-2 py-2 whitespace-nowrap text-slate-700 tabular-nums">
                      {formatUploadAt(item.uploadedAt)}
                    </td>
                    <td className="min-w-0 px-2 py-2 align-top">
                      <MetadataCell text={item.note} />
                    </td>
                    <td className="min-w-0 px-2 py-2 align-top">
                      {addressTitle ? (
                        <p
                          className="line-clamp-2 cursor-help text-slate-700"
                          title={addressTitle}
                        >
                          {item.ssn ? item.address_new : item.address}
                        </p>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-2 py-2 align-top">
                      <StatusBadge status={item.status} />
                    </td>
                    <td className="px-2 py-2 align-top">
                      <div className="flex flex-wrap items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setFileDetailItem(item)}
                          className="rounded bg-teal-600 px-2 py-1 text-xs text-white hover:bg-teal-700"
                        >
                          Sửa
                        </button>
                        <button
                          type="button"
                          disabled={
                            listLoading ||
                            deletingUploadId != null ||
                            item.status !== 'active'
                          }
                          onClick={() => void deleteMyFileUploadRow(item.id)}
                          className="rounded bg-red-500 px-2 py-1 text-xs text-white hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {deletingUploadId === item.id ? 'Đang xóa…' : 'Xóa'}
                        </button>
                      </div>
                    </td>
                  </tr>
                  );
                })}
                {!listLoading && !filteredFiles.length ? (
                  <tr>
                    <td colSpan={11} className="px-3 py-8 text-center text-slate-500">
                      Không có dữ liệu theo điều kiện tìm kiếm.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {showUploadModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 px-3">
          <div className="w-full max-w-3xl rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <h3 className="text-base font-semibold text-slate-900">UPLOAD DỮ LIỆU</h3>
              <button
                type="button"
                onClick={() => {
                  setShowUploadModal(false);
                  setSubmitError(null);
                }}
                className="rounded p-1 text-slate-500 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>

            <form
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                void submitImport();
              }}
            >
            <div className="max-h-[76vh] overflow-auto px-4 py-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Tập tin DGN/DXF
                    <RequiredMark />
                  </label>
                  <input
                    type="file"
                    accept=".dgn,.dxf,.zip"
                    required
                    onChange={(event) => setPickedFile(event.target.files?.[0] ?? null)}
                    className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
                  />
                  {pickedFile ? (
                    <p className="mt-1 text-xs text-slate-500">
                      Đã chọn: {pickedFile.name}
                      {' · '}
                      <DcTypeBadge dcType={dcType} compact />
                    </p>
                  ) : null}
                </div>

                <div className="sm:col-span-2">
                  <DcTypeSelector file={pickedFile} value={dcType} onChange={setDcType} />
                </div>

                <div
                  className={`sm:col-span-2 grid w-full min-w-0 gap-3 ${
                    locationMode === 'old' ? 'grid-cols-4' : 'grid-cols-3'
                  }`}
                >
                  <div className="min-w-0">
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Chế độ dữ liệu
                    </label>
                    <div className="flex h-10 items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-2">
                      <button
                        type="button"
                        onClick={() =>
                          setLocationMode((prev) => (prev === 'old' ? 'new' : 'old'))
                        }
                        className={`${styles.modeSwitch} ${
                          locationMode === 'new'
                            ? styles.modeSwitchActive
                            : styles.modeSwitchInactive
                        }`}
                        aria-label="Chuyển chế độ dữ liệu địa bàn trong form upload"
                        title="Chọn dữ liệu trước/sau sáp nhập"
                      >
                        <span className="px-2">{locationMode === 'new' ? 'DCC' : 'SSN'}</span>
                        <span
                          className={`${styles.modeThumb} ${
                            locationMode === 'new' ? '' : styles.modeThumbInactive
                          }`}
                        />
                      </button>
                      <span className="truncate text-xs text-slate-700">
                        {locationMode === 'new' ? 'Sau sáp nhập' : 'Trước sáp nhập'}
                      </span>
                    </div>
                  </div>

                  <div className="min-w-0">
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Tỉnh/Thành phố
                      <RequiredMark />
                    </label>
                    <select
                      value={provinceId}
                      onChange={(event) => {
                        setProvinceId(event.target.value);
                        setDistrictId('');
                        setWardId('');
                        setWard('');
                      }}
                      className="w-full min-w-0 rounded-md border border-slate-200 px-2 py-2 text-sm"
                      disabled={locationOptionsBusy || !provinceOptions.length}
                      required
                    >
                      <option value="">Chọn tỉnh/thành phố</option>
                      {provinceOptions.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {locationMode === 'old' ? (
                    <div className="min-w-0">
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Quận/Huyện
                        <RequiredMark />
                      </label>
                      <select
                        value={districtId}
                        onChange={(event) => {
                          setDistrictId(event.target.value);
                          setWardId('');
                          setWard('');
                        }}
                        className="w-full min-w-0 rounded-md border border-slate-200 px-2 py-2 text-sm"
                        disabled={!provinceId}
                        required={locationMode === 'old'}
                      >
                        <option value="">Chọn quận/huyện</option>
                        {uploadDistrictOptions.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : null}

                  <div className="min-w-0">
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Xã/Phường
                      <RequiredMark />
                    </label>
                    <select
                      value={wardId}
                      onChange={(event) => {
                        const nextWardId = event.target.value;
                        setWardId(nextWardId);
                        const pickedWard = uploadWardOptions.find((item) => item.id === nextWardId);
                        setWard(pickedWard?.name ?? '');
                      }}
                      className="w-full min-w-0 rounded-md border border-slate-200 px-2 py-2 text-sm"
                      disabled={!provinceId || (locationMode === 'old' && !districtId)}
                      required
                    >
                      <option value="">Chọn xã/phường</option>
                      {uploadWardOptions.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="sm:col-span-2 grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-start">
                  <div className="min-w-0 sm:col-span-4">
                    <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="upload-year">
                      Năm
                      <RequiredMark />
                    </label>
                    <input
                      id="upload-year"
                      type="number"
                      min={2000}
                      max={3000}
                      value={year}
                      onChange={(event) => setYear(event.target.value)}
                      className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
                      placeholder="Ví dụ: 2026"
                      required
                    />
                  </div>
                  <div className="min-w-0 sm:col-span-4">
                    <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="upload-central">
                      Central
                      <RequiredMark />
                    </label>
                    <input
                      id="upload-central"
                      value={central}
                      onChange={(event) => setCentral(event.target.value)}
                      className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
                      placeholder="Kinh tuyến trục"
                      required
                    />
                  </div>
                  <div className="min-w-0 sm:col-span-4">
                    <span className="mb-1 block text-xs font-semibold text-slate-700">
                      Múi chiếu
                      <RequiredMark />
                    </span>
                    <div className="flex h-10 min-w-0 flex-wrap items-center gap-3 rounded-md border border-slate-200 bg-slate-50 px-3 sm:gap-4">
                      <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-800">
                        <input
                          type="radio"
                          name="upload-zone-wide"
                          checked={zoneWide === 3}
                          onChange={() => setZoneWide(3)}
                          className="h-4 w-4 shrink-0 border-slate-300 text-teal-700 focus:ring-teal-600"
                        />
                        3 độ
                      </label>
                      <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-800">
                        <input
                          type="radio"
                          name="upload-zone-wide"
                          checked={zoneWide === 6}
                          onChange={() => setZoneWide(6)}
                          className="h-4 w-4 shrink-0 border-slate-300 text-teal-700 focus:ring-teal-600"
                        />
                        6 độ
                      </label>
                    </div>
                  </div>
                </div>

                <div>
                  <LevelSelector
                    title="Label level (1-63) *"
                    values={levelLabel}
                    onChange={setLevelLabel}
                  />
                </div>
                <div>
                  <LevelSelector
                    title="Border level (1-63) *"
                    values={levelBorder}
                    onChange={setLevelBorder}
                  />
                </div>

                <div className="sm:col-span-2">
                  <LevelSelector
                    title="Level upload (1-63) *"
                    values={levelUpload}
                    onChange={setLevelUpload}
                    maxSelectable={MAX_SELECTABLE_LEVELS}
                  />
                  {/* <p className="mt-1 text-[11px] text-slate-500">
                    Tự động bổ sung theo level label và border.
                  </p> */}
                </div>

                <div className="sm:col-span-2">
                  <ImportConfigPreviewBox
                    dcType={dcType}
                    year={year}
                    central={central}
                    levelBorder={levelBorder}
                    levelLabel={levelLabel}
                    levelUpload={levelUpload}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="upload-metadata">
                    Ghi chú <span className="font-normal text-slate-500">(tuỳ chọn)</span>
                  </label>
                  <textarea
                    id="upload-metadata"
                    value={metadata}
                    onChange={(event) => setMetadata(event.target.value)}
                    rows={3}
                    className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
                    placeholder="Ghi chú cho đợt upload (có thể bỏ trống)"
                  />
                </div>
              </div>

              {submitError ? (
                <p className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {submitError}
                </p>
              ) : null}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-4 py-3">
              <button
                type="button"
                onClick={() => {
                  resetUploadForm();
                  setShowUploadModal(false);
                }}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={isUploading}
                className="rounded-md bg-teal-700 px-4 py-1.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isUploading ? 'Đang tải lên...' : 'Tải lên'}
              </button>
            </div>
            </form>
          </div>
        </div>
      ) : null}

      {fileDetailItem ? (
        <FileUploadDetailModal item={fileDetailItem} onClose={() => setFileDetailItem(null)} />
      ) : null}
    </div>
  );
}
