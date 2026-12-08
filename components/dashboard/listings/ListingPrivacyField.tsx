'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import { previewPublicLocationAction } from '@/app/actions/location-privacy.actions';
import {
  distanceM,
  PRIVACY_OPTIONS,
  type PrivacyLevel,
  type PublicLocationPreview,
  type PublicLocationPreviewInput,
} from '@/lib/location-privacy';

const POLL_MS = 1200;
const DEBOUNCE_MS = 600;

type Props = {
  formRef: RefObject<HTMLFormElement | null>;
  initialLevel?: PrivacyLevel;
  listingId?: string | null;
  /** Địa chỉ người xem sẽ thấy khi mức ẩn > 0 (rỗng nếu mức 0 / chưa có ghim) */
  onPublicAddress?: (address: string) => void;
};

function readInput(form: HTMLFormElement, level: PrivacyLevel, listingId?: string | null): PublicLocationPreviewInput | null {
  const fd = new FormData(form);
  const lat = Number(fd.get('lat'));
  const lng = Number(fd.get('lng'));
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) return null;
  const v = (k: string) => String(fd.get(k) ?? '').trim() || undefined;
  return {
    ...(listingId ? { listingId } : {}),
    latitude: lat,
    longitude: lng,
    privacyLevel: level,
    address: v('address'),
    houseNumber: v('houseNumber'),
    street: v('street'),
    ward: v('ward'),
  };
}

/**
 * Chọn mức ẩn vị trí + xem trước địa chỉ / ghim mà người xem sẽ thấy (đặc tả mục 4, 8).
 * Địa chỉ chính xác vẫn bắt buộc nhập để kiểm duyệt, chống trùng tin; chỉ phần hiển thị công khai bị che.
 */
export function ListingPrivacyField({ formRef, initialLevel = 0, listingId, onPublicAddress }: Props) {
  const [level, setLevel] = useState<PrivacyLevel>(initialLevel);
  const [preview, setPreview] = useState<PublicLocationPreview | null>(null);
  const [exact, setExact] = useState<{ lat: number; lng: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const lastKey = useRef('');
  const seq = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const levelRef = useRef(level);
  levelRef.current = level;

  useEffect(() => {
    const check = () => {
      const form = formRef.current;
      if (!form || document.visibilityState === 'hidden') return;
      const input = readInput(form, levelRef.current, listingId);
      const key = JSON.stringify(input);
      if (key === lastKey.current) return;
      lastKey.current = key;
      if (timer.current) clearTimeout(timer.current);
      if (!input) {
        setPreview(null);
        return;
      }
      timer.current = setTimeout(async () => {
        const id = ++seq.current;
        setLoading(true);
        const res = await previewPublicLocationAction(input);
        if (id !== seq.current) return;
        setLoading(false);
        if (res) {
          setPreview(res);
          setExact({ lat: input.latitude, lng: input.longitude });
        }
      }, DEBOUNCE_MS);
    };
    check();
    const iv = setInterval(check, POLL_MS);
    return () => {
      clearInterval(iv);
      if (timer.current) clearTimeout(timer.current);
    };
  }, [formRef, listingId]);

  const allowed = preview?.allowedLevels ?? [0, 1, 2];
  const effective = preview?.privacyLevel ?? level;
  const onPublicAddressRef = useRef(onPublicAddress);
  onPublicAddressRef.current = onPublicAddress;
  useEffect(() => {
    const hidden = preview != null && effective > 0 && !!preview.publicAddress;
    onPublicAddressRef.current?.(hidden ? preview!.publicAddress : '');
  }, [preview, effective]);
  const shift =
    preview && exact && preview.publicLatitude != null && preview.publicLongitude != null
      ? Math.round(distanceM(exact, { lat: preview.publicLatitude, lng: preview.publicLongitude }))
      : null;

  return (
    <fieldset className="space-y-2.5">
      <legend className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-500">
        Hiển thị địa chỉ công khai
      </legend>
      <p className="text-[12px] leading-snug text-slate-500">
        Địa chỉ chính xác ở trên chỉ dùng để kiểm duyệt và không công khai khi bạn chọn ẩn. Người thuê muốn biết số nhà
        sẽ liên hệ bạn.
      </p>
      <input type="hidden" name="privacyLevel" value={level} />

      <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Mức hiển thị địa chỉ">
        {PRIVACY_OPTIONS.map((opt) => {
          const disabled = !allowed.includes(opt.level);
          const active = level === opt.level;
          return (
            <label
              key={opt.level}
              className={`flex cursor-pointer items-start gap-2 rounded-lg border px-3 py-2 text-[12px] transition ${
                active ? 'border-teal-600 bg-teal-50' : 'border-slate-200 bg-white hover:border-slate-300'
              } ${disabled ? 'cursor-not-allowed opacity-50' : ''}`}
            >
              <input
                type="radio"
                name="privacyLevelChoice"
                value={opt.level}
                checked={active}
                disabled={disabled}
                onChange={() => setLevel(opt.level)}
                className="mt-0.5 accent-teal-700"
              />
              <span>
                <span className="block font-semibold text-slate-800">{opt.title}</span>
                <span className="block text-slate-500">{disabled ? 'Quản trị viên đang tắt mức này' : opt.hint}</span>
              </span>
            </label>
          );
        })}
      </div>

      <div className="rounded-lg bg-slate-50 px-3 py-2 text-[12px] leading-snug text-slate-600" aria-live="polite">
        {!preview ? (
          <span className="text-slate-400">
            {loading ? 'Đang xem trước…' : 'Chọn phường, đường và ghim vị trí để xem trước địa chỉ người xem sẽ thấy.'}
          </span>
        ) : (
          <>
            <p>
              <span className="text-slate-500">Người xem thấy: </span>
              <b className="font-semibold text-slate-800">{preview.publicAddress || '—'}</b>
            </p>
            {effective > 0 ? (
              <p className="mt-0.5 text-slate-500">
                {preview.gridFallback
                  ? `Không có tuyến đường trong 100 m — ghim đặt ở tâm khu vực, vùng ước tính bán kính ${preview.radiusM} m.`
                  : `Ghim ước tính trên ${preview.roadName ? `đường ${preview.roadName}` : 'tuyến đường gần nhất'}${
                      shift != null ? `, cách vị trí thật khoảng ${shift} m` : ''
                    }; bản đồ hiện vùng tròn bán kính ${preview.radiusM} m.`}
              </p>
            ) : level > 0 ? (
              <p className="mt-0.5 text-amber-700">
                Tính năng ẩn vị trí đang tắt — tin sẽ hiển thị đầy đủ địa chỉ.
              </p>
            ) : (
              <p className="mt-0.5 text-slate-500">Ghim đặt đúng vị trí bạn đã chọn.</p>
            )}
          </>
        )}
      </div>
    </fieldset>
  );
}
