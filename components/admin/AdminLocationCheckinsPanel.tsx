'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { reviewCheckinAction } from '@/app/actions/location-checkin.actions';
import {
  CHECKIN_FLAG_LABEL,
  CHECKIN_STATUS_LABEL,
  VERDICT_LABEL,
  type AdminCheckinItem,
  type AdminCheckinPage,
} from '@/lib/location-checkin';

const TABS = [
  { value: 'pending', label: 'Chờ kiểm tra' },
  { value: 'all', label: 'Tất cả' },
  { value: 'APPROVED', label: 'Đã xác thực' },
  { value: 'REJECTED', label: 'Không đạt' },
  { value: 'FLAGGED', label: 'Bị gắn cờ' },
] as const;

const STATUS_CLASS = {
  APPROVED: 'bg-emerald-50 text-emerald-700',
  REJECTED: 'bg-rose-50 text-rose-700',
  FLAGGED: 'bg-amber-50 text-amber-800',
} as const;

function fmt(iso: string | null | undefined) {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isFinite(d.getTime()) ? d.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : '—';
}

function hrefOf(tab: string, listingId: string, page = 1) {
  const qs = new URLSearchParams({ tab });
  if (listingId) qs.set('listingId', listingId);
  if (page > 1) qs.set('page', String(page));
  return `/admin/location-checkins?${qs}`;
}

/** Admin: lượt check-in GPS — xem ảnh, khoảng cách, IP; duyệt / từ chối lượt bị gắn cờ */
export function AdminLocationCheckinsPanel({ data, tab, listingId }: { data: AdminCheckinPage; tab: string; listingId: string }) {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Xác thực vị trí (GPS check-in)</h1>
        <p className="mt-1 text-sm text-slate-600">
          Chủ tin check-in tại phòng kèm ảnh chụp trực tiếp. ≤ 50 m tự duyệt; 50–150 m duyệt khi GPS sai số 30–100 m.
          Lượt có dấu hiệu giả lập GPS, IP ngoài Việt Nam hoặc di chuyển bất thường (khoá 24 giờ) chờ bạn kiểm tra.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {TABS.map((t) => (
          <Link
            key={t.value}
            href={hrefOf(t.value, listingId)}
            className={`rounded-full px-3 py-1.5 text-sm font-semibold ${
              tab === t.value ? 'bg-teal-700 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50'
            }`}
          >
            {t.label}
            {t.value === 'pending' && data.pending ? (
              <span className="ml-1.5 rounded-full bg-amber-400 px-1.5 text-[11px] text-slate-900">{data.pending}</span>
            ) : null}
          </Link>
        ))}
        {listingId ? (
          <Link href={hrefOf(tab, '')} className="text-sm text-teal-700 hover:underline">
            Bỏ lọc tin #{listingId}
          </Link>
        ) : null}
      </div>

      {data.error ? <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{data.error}</p> : null}

      {!data.error && data.items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-10 text-center text-sm text-slate-500">
          Không có lượt check-in nào.
        </p>
      ) : null}

      <ul className="space-y-3">
        {data.items.map((i) => (
          <CheckinCard key={i.id} item={i} />
        ))}
      </ul>

      {data.totalPages > 1 ? (
        <div className="flex items-center justify-between text-sm text-slate-600">
          <span>
            Trang {data.page}/{data.totalPages} · {data.total} lượt
          </span>
          <div className="flex gap-2">
            {data.page > 1 ? (
              <Link href={hrefOf(tab, listingId, data.page - 1)} className="rounded-lg px-3 py-1.5 ring-1 ring-slate-200 hover:bg-slate-50">
                ← Trước
              </Link>
            ) : null}
            {data.page < data.totalPages ? (
              <Link href={hrefOf(tab, listingId, data.page + 1)} className="rounded-lg px-3 py-1.5 ring-1 ring-slate-200 hover:bg-slate-50">
                Sau →
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function CheckinCard({ item: i }: { item: AdminCheckinItem }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const reviewable = i.status === 'FLAGGED' && !i.reviewedAt;
  const approvable = reviewable && (i.verdict === 'STRICT' || i.verdict === 'BUFFER');

  const review = (decision: 'APPROVE' | 'REJECT') =>
    startTransition(async () => {
      const res = await reviewCheckinAction(i.id, decision, note);
      if (!res.ok) {
        setMsg({ ok: false, text: res.error || 'Không xử lý được.' });
        return;
      }
      setMsg({ ok: true, text: decision === 'APPROVE' ? (res.granted ? 'Đã duyệt — tin được gắn huy hiệu.' : 'Đã duyệt.') : 'Đã từ chối.' });
      router.refresh();
    });

  return (
    <li className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-col gap-4 sm:flex-row">
        {i.proofUrl ? (
          <a href={i.proofUrl} target="_blank" rel="noreferrer" className="shrink-0" title="Mở ảnh gốc">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={i.proofUrl} alt="Ảnh chụp tại phòng" className="h-32 w-44 rounded-lg object-cover ring-1 ring-slate-200" />
          </a>
        ) : (
          <div className="flex h-32 w-44 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs text-slate-500">
            Chưa cấu hình R2_PUBLIC_URL
          </div>
        )}
        <div className="min-w-0 flex-1 space-y-1.5 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_CLASS[i.status]}`}>
              {i.status === 'FLAGGED' && i.reviewedAt ? 'Đã kiểm tra' : CHECKIN_STATUS_LABEL[i.status]}
            </span>
            <Link href={`/admin/listings?q=${encodeURIComponent(i.listingCode || i.listingId)}`} className="font-semibold text-slate-900 hover:underline">
              {i.listingCode ? `${i.listingCode} · ` : ''}
              {i.listingTitle || `Tin #${i.listingId}`}
            </Link>
            {i.listingVerified ? <span className="text-xs text-emerald-700">· tin đang có huy hiệu</span> : null}
          </div>
          <p className="text-slate-700">
            Cách ghim <strong>{i.distanceM} m</strong> ({VERDICT_LABEL[i.verdict]}) · GPS ±{i.accuracyM} m
          </p>
          {i.flags?.length ? (
            <div className="flex flex-wrap gap-1.5">
              {i.flags.map((f) => (
                <span key={f} className="rounded-md bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">
                  {CHECKIN_FLAG_LABEL[f]}
                </span>
              ))}
            </div>
          ) : null}
          <p className="text-xs text-slate-500">
            Người đăng{' '}
            <Link href={`/admin/listings?accountId=${encodeURIComponent(i.userId)}`} className="text-teal-700 hover:underline">
              #{i.userId}
            </Link>{' '}
            · {fmt(i.createdAt)} · IP {i.clientIp || '—'}
            {i.country ? ` (${i.country}${i.city ? `, ${i.city}` : ''})` : ''}
          </p>
          <p className="text-xs text-slate-500">
            Check-in {Number(i.checkinLat).toFixed(6)}, {Number(i.checkinLng).toFixed(6)} · Ghim{' '}
            {Number(i.targetLat).toFixed(6)}, {Number(i.targetLng).toFixed(6)}
          </p>
          {i.device?.userAgent ? <p className="truncate text-xs text-slate-400" title={i.device.userAgent}>{i.device.userAgent}</p> : null}
          {i.rejectReason && i.status === 'REJECTED' ? <p className="text-xs text-rose-700">{i.rejectReason}</p> : null}
          {i.reviewedAt ? (
            <p className="text-xs text-slate-500">
              Xử lý bởi #{i.reviewedBy} lúc {fmt(i.reviewedAt)}
              {i.reviewNote ? ` — ${i.reviewNote}` : ''}
            </p>
          ) : null}

          {reviewable ? (
            <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-center">
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={500}
                placeholder="Ghi chú (tuỳ chọn)"
                className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
              />
              <button
                type="button"
                disabled={pending || !approvable}
                onClick={() => review('APPROVE')}
                title={approvable ? '' : 'Khoảng cách không đạt quy tắc — chỉ từ chối được'}
                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:bg-slate-300"
              >
                Duyệt & gắn huy hiệu
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() => review('REJECT')}
                className="rounded-lg bg-white px-3 py-1.5 text-sm font-semibold text-rose-700 ring-1 ring-rose-200 hover:bg-rose-50 disabled:opacity-50"
              >
                Từ chối
              </button>
            </div>
          ) : null}
          {msg ? <p className={`text-xs ${msg.ok ? 'text-emerald-700' : 'text-rose-700'}`}>{msg.text}</p> : null}
        </div>
      </div>
    </li>
  );
}
