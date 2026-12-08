'use client';

import { useEffect, useRef, useState } from 'react';
import { useHighAccuracyGPS } from '@/hooks/useHighAccuracyGPS';
import {
  CHECKIN_FLAG_LABEL,
  CHECKIN_LIMITS,
  accuracyHint,
  type VerifyLocationResult,
} from '@/lib/location-checkin';

type Props = {
  open: boolean;
  onClose: () => void;
  listingId: string;
  /** Ghim của tin (chủ tin) — chỉ để ước lượng khoảng cách trên màn hình; server mới là nơi đo */
  target?: { lat: number; lng: number } | null;
  onFinished?: (result: VerifyLocationResult) => void;
};

type Outcome =
  | { kind: 'result'; result: VerifyLocationResult }
  | { kind: 'error'; message: string; locked?: boolean };

function distanceM(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const rad = Math.PI / 180;
  const s =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return 2 * 6_371_008.8 * Math.asin(Math.min(1, Math.sqrt(s)));
}

/** Thu nhỏ ảnh camera (cạnh ngang ≤ 1280 px, JPEG 0.8) — xoay đúng chiều theo EXIF, bỏ EXIF */
async function compressImage(file: File): Promise<Blob> {
  let source: ImageBitmap | HTMLImageElement;
  try {
    source = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    source = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Không đọc được ảnh.'));
      img.src = URL.createObjectURL(file);
    });
  }
  const w = source.width;
  const h = source.height;
  const scale = Math.min(1, CHECKIN_LIMITS.PROOF_MAX_WIDTH / w);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  canvas.getContext('2d')!.drawImage(source, 0, 0, canvas.width, canvas.height);
  if ('close' in source) source.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Không nén được ảnh.'))), 'image/jpeg', CHECKIN_LIMITS.PROOF_JPEG_QUALITY),
  );
}

/**
 * Xác thực có mặt tại phòng: GPS độ chính xác cao + ảnh chụp trực tiếp bằng camera sau
 * (<input capture="environment">). Gửi tới /api/listings/{id}/verify-location (Next tải ảnh lên R2 rồi gọi Nest
 * bằng request đã ký).
 */
export function LocationCheckInModal({ open, onClose, listingId, target, onFinished }: Props) {
  const gps = useHighAccuracyGPS(open);
  const fileRef = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  useEffect(() => {
    if (!open) {
      setPhoto(null);
      setPhotoError(null);
      setOutcome(null);
      setBusy(false);
    }
  }, [open]);

  useEffect(() => {
    if (!photo) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, busy, onClose]);

  if (!open) return null;

  const reading = gps.reading;
  const hint = accuracyHint(reading?.accuracy ?? null);
  const gpsOk = Boolean(reading && reading.accuracy <= CHECKIN_LIMITS.MAX_ACCURACY_M);
  const estimate = reading && target ? Math.round(distanceM(reading, target)) : null;
  const canSubmit = gpsOk && Boolean(photo) && !busy;

  async function onPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setPhotoError(null);
    if (!f.type.startsWith('image/')) {
      setPhotoError('Hãy chụp ảnh (không nhận video / tệp khác).');
      return;
    }
    try {
      const blob = await compressImage(f);
      if (blob.size > CHECKIN_LIMITS.PROOF_MAX_BYTES) throw new Error('Ảnh quá lớn sau khi nén (tối đa 5MB).');
      setPhoto(blob);
    } catch (err) {
      setPhotoError((err as Error).message || 'Không xử lý được ảnh.');
    }
  }

  async function submit() {
    if (!canSubmit || !photo) return;
    setBusy(true);
    setOutcome(null);
    try {
      let r = gps.reading!;
      // Toạ độ phải mới (< 60 giây) — sau khi mở camera, máy có thể không cập nhật vị trí
      if (Date.now() - r.timestamp > 40_000) r = await gps.refresh();
      if (r.accuracy > CHECKIN_LIMITS.MAX_ACCURACY_M) throw new Error(accuracyHint(r.accuracy).text);

      const fd = new FormData();
      fd.set('lat', String(r.lat));
      fd.set('lng', String(r.lng));
      fd.set('accuracy', String(r.accuracy));
      fd.set('timestamp', String(r.timestamp));
      if (r.altitude != null) fd.set('altitude', String(r.altitude));
      if (r.speed != null) fd.set('speed', String(r.speed));
      if (r.heading != null) fd.set('heading', String(r.heading));
      fd.set('proofImage', photo, 'checkin.jpg');

      const res = await fetch(`/api/listings/${encodeURIComponent(listingId)}/verify-location`, { method: 'POST', body: fd });
      const data = (await res.json().catch(() => null)) as (VerifyLocationResult & { error?: string; code?: string }) | null;
      if (!res.ok || !data || data.error) {
        setOutcome({
          kind: 'error',
          message: data?.error || `Gửi không thành công (${res.status}).`,
          locked: data?.code === 'CHECKIN_LOCKED' || data?.code === 'CHECKIN_VELOCITY',
        });
        return;
      }
      setOutcome({ kind: 'result', result: data });
      onFinished?.(data);
    } catch (err) {
      setOutcome({ kind: 'error', message: (err as Error).message || 'Gửi không thành công.' });
    } finally {
      setBusy(false);
    }
  }

  const done = outcome?.kind === 'result' && outcome.result.status !== 'REJECTED';

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkin-title"
      onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}
    >
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white text-slate-900 shadow-xl [color-scheme:light] sm:rounded-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            <h2 id="checkin-title" className="text-base font-semibold">
              Xác thực vị trí phòng
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Đứng tại phòng / nhà trọ, bật GPS và chụp một ảnh trực tiếp. Tin đạt sẽ có huy hiệu “Đã xác thực vị trí”.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-40"
            aria-label="Đóng"
          >
            <svg viewBox="0 0 20 20" className="h-5 w-5" fill="currentColor" aria-hidden>
              <path d="M5.3 5.3a1 1 0 0 1 1.4 0L10 8.6l3.3-3.3a1 1 0 1 1 1.4 1.4L11.4 10l3.3 3.3a1 1 0 0 1-1.4 1.4L10 11.4l-3.3 3.3a1 1 0 0 1-1.4-1.4L8.6 10 5.3 6.7a1 1 0 0 1 0-1.4Z" />
            </svg>
          </button>
        </div>

        {done && outcome?.kind === 'result' ? (
          <ResultView result={outcome.result} onClose={onClose} />
        ) : (
          <div className="space-y-4 px-5 py-4">
            {/* Bước 1 — GPS */}
            <section>
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">1 · Vị trí GPS</h3>
              <div
                className={`mt-2 rounded-lg border px-3 py-2.5 text-sm ${
                  hint.tone === 'good'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : hint.tone === 'ok'
                      ? 'border-sky-200 bg-sky-50 text-sky-800'
                      : hint.tone === 'bad'
                        ? 'border-amber-200 bg-amber-50 text-amber-900'
                        : 'border-slate-200 bg-slate-50 text-slate-600'
                }`}
                aria-live="polite"
              >
                {gps.error ? <span className="text-rose-700">{gps.error}</span> : hint.text}
                {estimate != null && !gps.error ? (
                  <span className="mt-1 block text-xs opacity-80">
                    Ước tính cách ghim của tin ~{estimate} m (cần ≤ {CHECKIN_LIMITS.STRICT_RADIUS_M} m; tới{' '}
                    {CHECKIN_LIMITS.BUFFER_RADIUS_M} m khi GPS sai số 30–100 m)
                  </span>
                ) : null}
              </div>
              {gps.error ? (
                <button
                  type="button"
                  onClick={gps.restart}
                  className="mt-2 text-xs font-semibold text-teal-700 hover:underline"
                >
                  Thử lấy vị trí lại
                </button>
              ) : null}
            </section>

            {/* Bước 2 — ảnh chụp trực tiếp */}
            <section>
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">2 · Ảnh chụp tại phòng</h3>
              <p className="mt-1 text-xs text-slate-500">
                Chụp mặt tiền / cửa phòng bằng camera sau. Ảnh chỉ quản trị viên xem khi cần đối chiếu, không hiển thị
                công khai.
              </p>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={onPhoto}
              />
              {preview ? (
                <div className="mt-2 flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={preview} alt="Ảnh chụp tại phòng" className="h-20 w-28 rounded-lg object-cover ring-1 ring-slate-200" />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="text-sm font-semibold text-teal-700 hover:underline"
                  >
                    Chụp lại
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 px-4 py-3 text-sm font-semibold text-slate-700 hover:border-teal-500 hover:text-teal-700"
                >
                  <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
                    <path d="M3 7.5A1.5 1.5 0 0 1 4.5 6h1.6l1.2-1.8h5.4L13.9 6h1.6A1.5 1.5 0 0 1 17 7.5v7A1.5 1.5 0 0 1 15.5 16h-11A1.5 1.5 0 0 1 3 14.5v-7Z" />
                    <circle cx="10" cy="10.8" r="2.8" />
                  </svg>
                  Mở camera chụp ảnh
                </button>
              )}
              {photoError ? <p className="mt-1.5 text-xs text-rose-700">{photoError}</p> : null}
            </section>

            {outcome ? <OutcomeNote outcome={outcome} /> : null}

            <p className="text-[11px] leading-snug text-slate-400">
              Lượt xác thực lưu toạ độ GPS, ảnh, địa chỉ IP và thiết bị để chống giả mạo. Dời ghim quá{' '}
              {CHECKIN_LIMITS.STRICT_RADIUS_M} m hoặc đổi địa chỉ sau này sẽ mất huy hiệu.
            </p>

            <div className="flex gap-2 pb-1">
              <button
                type="button"
                onClick={onClose}
                disabled={busy}
                className="flex-1 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Huỷ
              </button>
              <button
                type="button"
                onClick={submit}
                disabled={!canSubmit || (outcome?.kind === 'error' && outcome.locked)}
                className="flex-[2] rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                {busy ? 'Đang gửi…' : !gpsOk ? 'Chờ GPS đạt chuẩn…' : !photo ? 'Cần ảnh chụp tại phòng' : 'Gửi xác thực'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function OutcomeNote({ outcome }: { outcome: Outcome }) {
  if (outcome.kind === 'error') {
    return (
      <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-800" role="alert">
        {outcome.message}
      </div>
    );
  }
  const r = outcome.result;
  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900" role="alert">
      <p className="font-semibold">Chưa đạt — cách ghim {r.distanceM} m (GPS ±{r.accuracyM} m)</p>
      {r.rejectReason ? <p className="mt-0.5 text-xs">{r.rejectReason}</p> : null}
    </div>
  );
}

function ResultView({ result, onClose }: { result: VerifyLocationResult; onClose: () => void }) {
  const approved = result.status === 'APPROVED';
  return (
    <div className="space-y-4 px-5 py-6 text-center">
      <div
        className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full ${
          approved ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
        }`}
      >
        {approved ? (
          <svg viewBox="0 0 20 20" className="h-7 w-7" fill="currentColor" aria-hidden>
            <path d="M16.7 5.3a1 1 0 0 1 0 1.4l-8 8a1 1 0 0 1-1.4 0l-4-4a1 1 0 1 1 1.4-1.4l3.3 3.3 7.3-7.3a1 1 0 0 1 1.4 0Z" />
          </svg>
        ) : (
          <svg viewBox="0 0 20 20" className="h-7 w-7" fill="currentColor" aria-hidden>
            <path d="M10 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm1 11H9V9h2v4Zm0-6H9V5h2v2Z" />
          </svg>
        )}
      </div>
      <div>
        <p className="text-base font-semibold">{approved ? 'Đã xác thực vị trí' : 'Đang chờ quản trị viên kiểm tra'}</p>
        <p className="mt-1 text-sm text-slate-600">
          Cách ghim {result.distanceM} m · GPS ±{result.accuracyM} m
        </p>
        {!approved ? (
          <p className="mt-2 text-xs text-slate-500">
            {result.flags.map((f) => CHECKIN_FLAG_LABEL[f]).join(' · ') || result.rejectReason}. Kết quả sẽ cập nhật
            trên trang tin sau khi được kiểm tra.
          </p>
        ) : (
          <p className="mt-2 text-xs text-slate-500">Tin hiển thị huy hiệu “Đã xác thực vị trí” và được cộng điểm chất lượng.</p>
        )}
      </div>
      <button
        type="button"
        onClick={onClose}
        className="w-full rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
      >
        Xong
      </button>
    </div>
  );
}
