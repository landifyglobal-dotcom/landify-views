'use client';

import { useState } from 'react';
import { buildUploadNowAction, setUploadBuildLocationsAction } from '@/app/actions/admin-planning.actions';
import { LocationPickerFields, useLocationPicker } from '@/components/admin/CadastralLocationPicker';
import { BUILD_NOW_MAX } from '@/lib/planning-build';
import type { PlanningBuildLocation } from '@/lib/planning-types';

/**
 * Lần upload chưa gắn vị trí build (tải lên trước khi có tính năng này, hoặc chưa chọn lúc tải lên):
 * chọn trước / sau sáp nhập + tỉnh + xã/phường rồi lưu vào lần upload, có thể build ngay.
 */
export function UploadBuildSetup({
  uploadId,
  onSaved,
}: {
  uploadId: number;
  /** đã lưu vị trí: modal đổi sang bảng trạng thái build */
  onSaved: (locations: PlanningBuildLocation[]) => void;
}) {
  const picker = useLocationPicker();
  const { buildLocs, mode, selected, provinceId, oldWardIds } = picker;
  const [acting, setActing] = useState<null | 'save' | 'now'>(null);
  const [error, setError] = useState<string | null>(null);

  const count = buildLocs.length;
  const unit = mode === 'new' ? 'xã/phường' : 'quận/huyện';
  const tooMany = count > BUILD_NOW_MAX;
  const busy = acting !== null;

  const save = async (andBuild: boolean) => {
    setActing(andBuild ? 'now' : 'save');
    setError(null);
    const saved = await setUploadBuildLocationsAction(uploadId, buildLocs, oldWardIds);
    if (!saved.success) {
      setActing(null);
      setError(saved.error);
      return;
    }
    if (andBuild) {
      const built = await buildUploadNowAction(uploadId);
      if (!built.success) {
        // vị trí đã lưu: chuyển sang bảng trạng thái để thử lại ở đó
        setActing(null);
        onSaved(saved.data.buildLocations);
        return;
      }
    }
    setActing(null);
    onSaved(saved.data.buildLocations);
  };

  return (
    <section className="mt-5 border-t border-slate-100 pt-4" aria-label="Chọn vị trí build">
      <h4 className="text-sm font-semibold text-slate-900">Build ranh thửa</h4>
      <p className="mt-0.5 mb-3 text-xs text-slate-500">
        Lần tải lên này chưa có vị trí (tải lên trước khi form lưu vị trí). Chọn xã/phường của file để build ngay;
        lần tải lên mới từ “Upload dữ liệu” tự lưu vị trí.
      </p>

      <LocationPickerFields picker={picker} disabled={busy} />

      {error ? <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p> : null}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void save(true)}
          disabled={busy || count === 0 || tooMany}
          title={
            tooMany
              ? `Build ngay tối đa ${BUILD_NOW_MAX} vị trí mỗi lần — lưu rồi dùng “Hẹn lịch build”`
              : 'Lưu vị trí rồi đưa vào hàng đợi build ngay'
          }
          className="inline-flex h-8 items-center rounded-lg bg-[#115E59] px-3 text-xs font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {acting === 'now' ? 'Đang lưu & xếp hàng…' : 'Lưu & build ngay'}
        </button>
        <button
          type="button"
          onClick={() => void save(false)}
          disabled={busy || count === 0}
          className="inline-flex h-8 items-center rounded-lg bg-slate-100 px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {acting === 'save' ? 'Đang lưu…' : 'Chỉ lưu vị trí'}
        </button>
        <span className="text-[11px] text-slate-400">
          {provinceId && selected.size > 0
            ? `${count.toLocaleString('vi-VN')} ${unit} sẽ được build${tooMany ? ` · quá ${BUILD_NOW_MAX}: chỉ hẹn lịch được` : ''}`
            : 'Chọn tỉnh và ít nhất 1 xã/phường.'}
        </span>
      </div>
    </section>
  );
}
