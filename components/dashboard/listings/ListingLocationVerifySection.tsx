'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getListingCheckinsAction } from '@/app/actions/location-checkin.actions';
import { LocationCheckInModal } from '@/components/listings/LocationCheckInModal';
import { VerifiedLocationBadge } from '@/components/listings/VerifiedLocationBadge';
import {
  CHECKIN_FLAG_LABEL,
  CHECKIN_STATUS_LABEL,
  type ListingCheckinState,
} from '@/lib/location-checkin';

const STATUS_CLASS = {
  APPROVED: 'bg-emerald-50 text-emerald-700',
  REJECTED: 'bg-rose-50 text-rose-700',
  FLAGGED: 'bg-amber-50 text-amber-800',
} as const;

function fmt(iso: string | null | undefined) {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isFinite(d.getTime())
    ? d.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
    : '';
}

/** Trang chi tiết tin (chủ tin): trạng thái huy hiệu, nút "Xác thực vị trí", lịch sử lượt check-in */
export function ListingLocationVerifySection({
  listingId,
  target,
}: {
  listingId: string;
  target: { lat: number; lng: number } | null;
}) {
  const router = useRouter();
  const [state, setState] = useState<ListingCheckinState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  // Làm mới trang (huy hiệu ở tiêu đề) SAU khi đóng hộp thoại — refresh ngay lúc có kết quả sẽ gắn lại
  // cây component và đóng mất màn hình kết quả trước khi người dùng kịp đọc
  const refreshOnClose = useRef(false);

  const load = useCallback(async () => {
    const res = await getListingCheckinsAction(listingId);
    setState(res.data);
    setError(res.error ?? null);
  }, [listingId]);

  useEffect(() => {
    void load();
  }, [load]);

  const verified = state?.isLocationVerified === true;
  const canVerify = Boolean(state && !verified && state.hasLocation);

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">Xác thực vị trí</h2>
        {verified ? <VerifiedLocationBadge verifiedAt={state?.locationVerifiedAt} size="xs" /> : null}
      </div>

      {!state && !error ? <p className="mt-2 text-sm text-slate-400">Đang tải…</p> : null}
      {error ? <p className="mt-2 text-sm text-rose-700">{error}</p> : null}

      {state ? (
        verified ? (
          <p className="mt-2 text-sm text-slate-600">
            Bạn đã check-in tại phòng. Dời ghim quá 50 m hoặc đổi địa chỉ sẽ mất huy hiệu.
          </p>
        ) : !state.hasLocation ? (
          <p className="mt-2 text-sm text-slate-600">Tin chưa có ghim vị trí — hãy sửa tin và đặt ghim trên bản đồ trước.</p>
        ) : (
          <p className="mt-2 text-sm text-slate-600">
            Khi đang ở phòng, bấm nút dưới để check-in GPS kèm ảnh chụp trực tiếp. Tin đạt có huy hiệu “Đã xác thực vị
            trí” và +10 điểm chất lượng.
            {state.pendingReview ? (
              <span className="mt-1 block text-amber-700">Có lượt đang chờ quản trị viên kiểm tra.</span>
            ) : null}
          </p>
        )
      ) : null}

      {canVerify ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
            <path d="M8 14.5s-5-4.2-5-8.2a5 5 0 0 1 10 0c0 4-5 8.2-5 8.2Z" />
            <circle cx="8" cy="6.3" r="1.7" />
          </svg>
          Xác thực vị trí
        </button>
      ) : null}

      {state?.items.length ? (
        <ul className="mt-4 space-y-2 border-t border-slate-100 pt-3">
          {state.items.slice(0, 5).map((i) => (
            <li key={i.id} className="text-xs text-slate-600">
              <div className="flex items-center justify-between gap-2">
                <span className={`rounded-full px-2 py-0.5 font-semibold ${STATUS_CLASS[i.status]}`}>
                  {i.status === 'FLAGGED' && i.reviewedAt ? 'Đã kiểm tra' : CHECKIN_STATUS_LABEL[i.status]}
                </span>
                <span className="text-slate-400">{fmt(i.createdAt)}</span>
              </div>
              <p className="mt-0.5">
                Cách ghim {i.distanceM} m · GPS ±{i.accuracyM} m
                {i.flags?.length ? ` · ${i.flags.map((f) => CHECKIN_FLAG_LABEL[f]).join(', ')}` : ''}
              </p>
              {i.status === 'REJECTED' && i.rejectReason ? <p className="text-rose-700">{i.rejectReason}</p> : null}
            </li>
          ))}
        </ul>
      ) : null}

      <LocationCheckInModal
        open={open}
        onClose={() => {
          setOpen(false);
          if (refreshOnClose.current) {
            refreshOnClose.current = false;
            router.refresh();
          }
        }}
        listingId={listingId}
        target={target}
        onFinished={() => {
          refreshOnClose.current = true;
          void load();
        }}
      />
    </section>
  );
}
