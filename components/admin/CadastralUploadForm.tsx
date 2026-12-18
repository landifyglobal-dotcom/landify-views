'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { scheduleCadastralBuildAction } from '@/app/actions/admin-planning.actions';
import { LocationPickerFields, useLocationPicker } from '@/components/admin/CadastralLocationPicker';
import Link from 'next/link';
import { uploadBuildHref } from '@/components/admin/PlanningUploadsTable';
import { toCadastralLocation } from '@/lib/planning-build';
import { formatBytes } from '@/lib/planning-format';
import { postPlanningFile } from '@/lib/planning-upload.client';
import { UploadParamsFields } from '@/components/admin/UploadParamsFields';
import { isZipFileName, validateUploadParams } from '@/lib/planning-upload-params';
import type { CadastralLocation, CadastralScheduleResult, PlanningFileUploadResult } from '@/lib/planning-types';

type RunState = { phase: 'idle' } | { phase: 'uploading'; pct: number } | { phase: 'scheduling' };

/**
 * Form upload dữ liệu địa chính (hiển thị trong modal, bố cục gọn): công tắc trước / sau sáp nhập, tỉnh,
 * nhiều xã/phường, file + thuộc tính, tải lên rồi hẹn lịch build ranh thửa. `onBusyChange` để modal không cho đóng giữa lúc đang tải lên.
 */
export function CadastralUploadForm({
  maxBytes,
  onUploaded,
  onBusyChange,
  onClose,
}: {
  maxBytes: number | null;
  /** gọi ngay khi file đã lên máy chủ (để làm mới danh sách) */
  onUploaded: () => void;
  onBusyChange: (busy: boolean) => void;
  onClose: () => void;
}) {
  const picker = useLocationPicker();
  const { mode, provinces, provinceId, selected, districtIds, buildLocs, oldWardIds, meta } = picker;
  const isNew = mode === 'new';

  const [file, setFile] = useState<File | null>(null);
  // Thuộc tính của lần upload: year (tuỳ chọn, mọi file) · levels + central (bắt buộc với .zip)
  const [year, setYear] = useState('');
  const [levels, setLevels] = useState<Set<number>>(new Set());
  const [central, setCentral] = useState('');
  const centralTouched = useRef(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [scheduleAfter, setScheduleAfter] = useState(true);

  const [run, setRun] = useState<RunState>({ phase: 'idle' });
  const [uploaded, setUploaded] = useState<PlanningFileUploadResult | null>(null);
  const [schedule, setSchedule] = useState<CadastralScheduleResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const busy = run.phase !== 'idle';
  useEffect(() => {
    onBusyChange(busy);
  }, [busy, onBusyChange]);
  useEffect(() => () => onBusyChange(false), [onBusyChange]);

  // Kinh tuyến trục mặc định theo tỉnh/thành đã chọn (địa chỉ cũ hoặc mới, tuỳ chế độ đang bật)
  const defaultCentral = useMemo(() => {
    const c = Number(provinces.find((p) => p.id === provinceId)?.central);
    return Number.isFinite(c) && c > 0 ? c.toFixed(2) : null;
  }, [provinceId, provinces]);

  // tự điền khi đổi tỉnh/chế độ; người dùng đã sửa tay thì giữ nguyên (có nút "Đặt lại" để quay về mặc định)
  useEffect(() => {
    if (centralTouched.current) return;
    setCentral(defaultCentral ?? '');
  }, [defaultCentral]);

  const isZip = !!file && isZipFileName(file.name);
  const paramsCheck = useMemo(
    () => (file ? validateUploadParams(file.name, { year, levels: Array.from(levels), central }) : null),
    [file, year, levels, central],
  );

  const pickFile = (f: File | null) => {
    setFileError(null);
    setUploaded(null);
    setSchedule(null);
    setError(null);
    if (!f) {
      setFile(null);
      return;
    }
    const lower = f.name.toLowerCase();
    if (!['.zip', '.geojson', '.json'].some((x) => lower.endsWith(x))) {
      setFile(null);
      setFileError('Chỉ nhận file .zip (chứa .dgn), .geojson hoặc .json.');
      return;
    }
    if (maxBytes && f.size > maxBytes) {
      setFile(null);
      setFileError(`File ${formatBytes(f.size)} vượt giới hạn ${formatBytes(maxBytes)}.`);
      return;
    }
    setFile(f);
  };

  const buildLocations = (): CadastralLocation[] => buildLocs.map(toCadastralLocation);

  const runSchedule = async () => {
    setRun({ phase: 'scheduling' });
    const res = await scheduleCadastralBuildAction(buildLocations());
    setRun({ phase: 'idle' });
    if (res.success) {
      setSchedule(res.data);
      return true;
    }
    setError(`Đã tải file lên nhưng hẹn lịch build thất bại: ${res.error}`);
    return false;
  };

  const canSubmit = !!file && !busy && !!paramsCheck?.ok && (!scheduleAfter || (!!provinceId && selected.size > 0));

  const submit = async () => {
    if (!file || busy) return;
    setError(null);
    setSchedule(null);
    setUploaded(null);
    setRun({ phase: 'uploading', pct: 0 });
    const check = validateUploadParams(file.name, { year, levels: Array.from(levels), central });
    if (!check.ok) {
      setRun({ phase: 'idle' });
      setError(check.error);
      return;
    }
    const up = await postPlanningFile(file, (pct) => setRun({ phase: 'uploading', pct }), {
      ...check.value,
      locations: buildLocs,
      wardIds: oldWardIds,
    });
    if (up.error || !up.data) {
      setRun({ phase: 'idle' });
      setError(up.error ?? 'Tải lên thất bại.');
      return;
    }
    setUploaded(up.data);
    onUploaded();
    setFile(null);
    if (inputRef.current) inputRef.current.value = '';
    if (scheduleAfter) await runSchedule();
    else setRun({ phase: 'idle' });
  };

  const retrySchedule = async () => {
    setError(null);
    await runSchedule();
  };

  const submitLabel =
    run.phase === 'uploading'
      ? `Đang tải… ${run.pct}%`
      : run.phase === 'scheduling'
        ? 'Đang hẹn lịch…'
        : scheduleAfter
          ? 'Tải lên & hẹn lịch build'
          : 'Tải lên';

  const checkbox = 'h-4 w-4 shrink-0 rounded border-slate-300 accent-[#115E59]';

  return (
    <div className="space-y-3">
      <LocationPickerFields picker={picker} disabled={busy} />

      {/* Hàng 3: file + thuộc tính */}
      <div className="space-y-2 border-t border-slate-100 pt-3">
        <label className="block space-y-1.5">
          <span className="text-xs font-semibold text-slate-600">
            File dữ liệu{' '}
            <span className="font-normal text-slate-400">
              .zip (chứa .dgn), .geojson, .json{maxBytes ? ` · tối đa ${formatBytes(maxBytes)}` : ''}
            </span>
          </span>
          <input
            ref={inputRef}
            type="file"
            accept=".zip,.geojson,.json"
            disabled={busy}
            onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
            className="block w-full min-w-0 text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-slate-700 hover:file:bg-slate-200"
          />
        </label>
        {fileError ? <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">{fileError}</p> : null}

        <UploadParamsFields
          isZip={isZip}
          hasFile={!!file}
          year={year}
          onYear={setYear}
          levels={levels}
          onLevels={setLevels}
          central={central}
          onCentral={(v) => {
            centralTouched.current = true;
            setCentral(v);
          }}
          defaultCentral={defaultCentral}
          onResetCentral={() => {
            centralTouched.current = false;
            setCentral(defaultCentral ?? '');
          }}
          disabled={busy}
          error={paramsCheck && !paramsCheck.ok ? paramsCheck.error : null}
        />

        <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={scheduleAfter}
            disabled={busy}
            onChange={(e) => setScheduleAfter(e.target.checked)}
            className={checkbox}
          />
          <span title="Build chạy nền trong khung giờ thấp tải, không chạy ngay.">
            Hẹn lịch build ranh thửa
            {selected.size > 0
              ? ` cho ${(isNew ? selected.size : districtIds.length).toLocaleString('vi-VN')} ${
                  isNew ? 'xã/phường' : 'quận/huyện'
                }`
              : ''}
          </span>
        </label>
      </div>

      {run.phase === 'uploading' ? (
        <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
          <div className="h-full bg-[#115E59] transition-[width]" style={{ width: `${run.pct}%` }} />
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="min-w-0 text-xs text-amber-700">
          {scheduleAfter && file && (!provinceId || selected.size === 0)
            ? `Chọn tỉnh và ít nhất 1 ${meta.unit} để hẹn lịch.`
            : ''}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="inline-flex h-9 items-center justify-center rounded-lg px-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={!canSubmit}
            className="inline-flex h-9 items-center justify-center rounded-lg bg-[#115E59] px-4 text-sm font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitLabel}
          </button>
        </div>
      </div>

      {error ? (
        <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">
          <p>{error}</p>
          {uploaded && !schedule ? (
            <button
              type="button"
              onClick={retrySchedule}
              disabled={busy}
              className="mt-2 rounded-lg bg-white px-3 py-1 text-xs font-semibold text-rose-800 ring-1 ring-rose-200 hover:bg-rose-100 disabled:opacity-60"
            >
              Hẹn lịch lại
            </button>
          ) : null}
        </div>
      ) : null}

      {uploaded ? (
        <div className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
          <p className="font-semibold">
            Đã tải lên “{uploaded.originalFilename}” (#{uploaded.id})
          </p>
          <p className="mt-0.5">
            {uploaded.uploadType === 'zip'
              ? `${uploaded.items.length} file .dgn${
                  uploaded.skippedFiles?.length ? ` · bỏ qua ${uploaded.skippedFiles.length} file khác` : ''
                }`
              : `${(uploaded.polygonCount ?? 0).toLocaleString('vi-VN')} vùng đã lưu${
                  uploaded.skippedFeatures
                    ? ` · bỏ qua ${uploaded.skippedFeatures.toLocaleString('vi-VN')} đối tượng không hợp lệ`
                    : ''
                }`}
            {uploaded.year || uploaded.levels?.length || uploaded.centralMeridian
              ? ` · ${[
                  uploaded.year ? `Năm ${uploaded.year}` : null,
                  uploaded.levels?.length ? `Level ${uploaded.levels.join(', ')}` : null,
                  uploaded.centralMeridian ? `Kinh tuyến trục ${uploaded.centralMeridian}` : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}`
              : ''}
          </p>
          {uploaded.buildLocations?.length ? (
            <p className="mt-0.5">
              <Link
                href={uploadBuildHref('/admin/cadastral/upload', uploaded.id)}
                onClick={onClose}
                className="font-semibold underline underline-offset-2"
              >
                Xem trạng thái build →
              </Link>
            </p>
          ) : null}
          {schedule ? (
            <p className="mt-0.5">
              Hẹn lịch build {schedule.total.toLocaleString('vi-VN')} {mode === 'old' ? 'quận/huyện' : 'xã/phường'}: tạo mới{' '}
              {schedule.created.toLocaleString('vi-VN')}
              {schedule.existing ? `, đã có lịch từ trước ${schedule.existing.toLocaleString('vi-VN')}` : ''}.
            </p>
          ) : null}
          {!busy ? (
            <button
              type="button"
              onClick={onClose}
              className="mt-2 rounded-lg bg-white px-3 py-1 text-xs font-semibold text-emerald-900 ring-1 ring-emerald-200 hover:bg-emerald-100"
            >
              Đóng
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
