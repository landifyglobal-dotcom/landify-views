'use client';

import {
  getNearestSupportContactsAction,
  getSupportContactsAction,
  getSupportContactTypesAction,
} from '@/app/actions/support-contacts.actions';
import { CAN_THO_WARDS_NEW_SORTED } from '@/lib/can-tho-admin-units';
import { cn } from '@/lib/cn';
import { telHref } from '@/lib/service-partners';
import {
  EMERGENCY_MAP_PATH,
  formatDistanceKm,
  formatSupportPhone,
  locationShareHref,
  mapsHref,
  SOS_GROUPS,
  SOS_HOTLINES,
  supportHoursLabel,
  type NearbySupportContact,
  type PublicSupportContact,
  type SosGroupKey,
  type SupportContactType,
} from '@/lib/support-contacts';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';

type Point = { lat: number; lng: number };
type Origin = (Point & { source: 'gps'; accuracy: number | null }) | (Point & { source: 'map' }) | null;
type ContactRow = PublicSupportContact & Partial<Pick<NearbySupportContact, 'distanceKm'>>;
type LocateStatus = 'idle' | 'locating' | 'ready' | 'denied' | 'unavailable';
type Result = {
  items: Array<PublicSupportContact & { distanceKm?: number }>;
  cityWide: PublicSupportContact[];
  error: string | null;
};

const EMPTY: Result = { items: [], cityWide: [], error: null };

/** Số di động VN (03/05/07/08/09…) — chỉ số di động mới nhận được SMS */
function smsNumber(c: Pick<PublicSupportContact, 'phone' | 'phoneAlt'>): string | null {
  for (const raw of [c.phone, c.phoneAlt]) {
    const d = raw?.replace(/\D/g, '') ?? '';
    if (/^(0|84)[35789]\d{8}$/.test(d)) return d;
  }
  return null;
}

function shareText(link: string) {
  return `Tôi cần hỗ trợ tại vị trí: ${link}`;
}

/**
 * Bảng SOS: gọi nhanh 113 / 114 / 115, tìm Công an hoặc Cứu hộ gần vị trí hiện tại (GPS),
 * dự phòng bằng vị trí đang xem trên bản đồ hoặc chọn xã / phường; chia sẻ vị trí cho đơn vị hỗ trợ.
 */
export function SosPanel({
  onClose,
  fallbackCenter = null,
  initialGroup = 'police',
}: {
  onClose: () => void;
  /** Tâm bản đồ đang xem (trang /maps) — tự dùng khi không lấy được GPS */
  fallbackCenter?: Point | null;
  initialGroup?: SosGroupKey;
}) {
  const [group, setGroup] = useState<SosGroupKey>(initialGroup);
  const [status, setStatus] = useState<LocateStatus>('idle');
  const [origin, setOrigin] = useState<Origin>(null);
  const [wardId, setWardId] = useState<number>(0);
  const [result, setResult] = useState<Result>(EMPTY);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const typesRef = useRef<SupportContactType[] | null>(null);
  const reqId = useRef(0);
  const closeRef = useRef<HTMLButtonElement>(null);

  const groupDef = SOS_GROUPS.find((g) => g.key === group) ?? SOS_GROUPS[0];

  // Esc đóng, khoá cuộn trang, focus nút đóng
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const locate = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setStatus('unavailable');
      return;
    }
    setStatus('locating');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setWardId(0);
        setOrigin({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Number.isFinite(pos.coords.accuracy) ? Math.round(pos.coords.accuracy) : null,
          source: 'gps',
        });
        setStatus('ready');
      },
      (err) => {
        setStatus(err.code === err.PERMISSION_DENIED ? 'denied' : 'unavailable');
        // Không có GPS: tạm tìm theo tâm bản đồ đang xem (nếu có), chưa chọn xã / phường
        if (fallbackCenter) setOrigin((o) => o ?? { ...fallbackCenter, source: 'map' });
      },
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 60_000 },
    );
  }, [fallbackCenter]);

  // Mở bảng là tự xin vị trí — tình huống khẩn cấp cần nhanh
  useEffect(() => {
    locate();
  }, [locate]);

  // Tải đơn vị theo vị trí (gần nhất) hoặc theo xã / phường đã chọn
  useEffect(() => {
    if (!origin && !wardId) return;
    const id = ++reqId.current;
    setLoading(true);
    void (async () => {
      let next: Result;
      if (wardId) {
        typesRef.current ??= await getSupportContactTypesAction();
        const ids = new Set(typesRef.current.filter((t) => groupDef.codes.includes(t.code)).map((t) => t.id));
        const data = await getSupportContactsAction({ wardId });
        const matched = data.items.filter((c) => ids.has(c.typeId));
        next = {
          items: matched.filter((c) => !c.cityWide),
          cityWide: matched.filter((c) => c.cityWide),
          error: null,
        };
      } else if (origin) {
        next = await getNearestSupportContactsAction({
          lat: origin.lat,
          lng: origin.lng,
          types: groupDef.codes,
          limit: 5,
        });
      } else {
        next = EMPTY;
      }
      if (id === reqId.current) {
        setResult(next);
        setLoading(false);
      }
    })();
  }, [origin, wardId, groupDef.codes]);

  const shareLink = origin?.source === 'gps' ? locationShareHref(origin.lat, origin.lng) : null;

  const copyLocation = async () => {
    if (!shareLink) return;
    const text = shareText(shareLink);
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Vị trí của tôi', text });
        return;
      }
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      /* người dùng huỷ chia sẻ */
    }
  };

  const hasResults = result.items.length > 0 || result.cityWide.length > 0;

  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center text-left sm:items-center sm:p-4">
      <button type="button" aria-label="Đóng" className="absolute inset-0 bg-slate-900/60" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sos-title"
        className="relative z-10 flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:max-h-[calc(100dvh-2rem)] sm:max-w-lg sm:rounded-3xl"
      >
        {/* Đầu bảng */}
        <div className="bg-gradient-to-r from-rose-600 to-red-600 px-5 pt-4 pb-5 text-white">
          <div className="flex items-start justify-between gap-3">
            <h2 id="sos-title" className="flex items-center gap-2 text-lg font-extrabold tracking-tight">
              <span className="rounded-md bg-white px-1.5 py-0.5 text-sm font-black text-rose-600">SOS</span>
              Hỗ trợ khẩn cấp
            </h2>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              className="rounded-full p-1.5 text-white/90 hover:bg-white/15"
              aria-label="Đóng"
            >
              <svg
                viewBox="0 0 20 20"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                aria-hidden
              >
                <path d="m5 5 10 10M15 5 5 15" strokeLinecap="round" />
              </svg>
            </button>
          </div>
          <div className="mt-3 grid grid-cols-4 gap-1.5 sm:gap-2">
            {SOS_HOTLINES.map((h) => (
              <a
                key={h.number}
                href={`tel:${h.number}`}
                title={`Gọi ${h.number} — ${h.title}`}
                className="flex flex-col items-center rounded-2xl bg-white px-1.5 py-2.5 text-rose-700 shadow-sm transition active:scale-95"
              >
                <span className="text-2xl font-black leading-none">{h.number}</span>
                <span className="mt-1 text-center text-[11px] font-semibold leading-tight text-slate-600">
                  {h.icon} {h.label}
                </span>
              </a>
            ))}
          </div>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {/* Nhóm tra cứu */}
          <div className="grid grid-cols-2 gap-1 rounded-2xl bg-slate-100 p-1" role="tablist">
            {SOS_GROUPS.map((g) => (
              <button
                key={g.key}
                type="button"
                role="tab"
                aria-selected={group === g.key}
                onClick={() => setGroup(g.key)}
                className={cn(
                  'rounded-xl px-3 py-2 text-sm font-bold transition',
                  group === g.key ? 'bg-white text-rose-700 shadow-sm' : 'text-slate-600 hover:text-slate-900',
                )}
              >
                {g.icon} {g.label}
              </button>
            ))}
          </div>

          {/* Vị trí: định vị · chia sẻ vị trí · chọn xã/phường · mở bản đồ khẩn cấp */}
          <LocationBar
            status={status}
            origin={origin}
            wardId={wardId}
            copied={copied}
            canShare={Boolean(shareLink)}
            mapHref={`${EMERGENCY_MAP_PATH}?loai=${groupDef.codes.join(',')}&vitri=1`}
            onLocate={locate}
            onShare={copyLocation}
            onOpenMap={onClose}
            onWard={(id) => {
              setWardId(id);
              if (id) setOrigin(null);
            }}
          />

          {/* Kết quả */}
          <section aria-live="polite" className={cn('space-y-2', loading && 'opacity-60')}>
            {result.error ? (
              <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{result.error}</p>
            ) : null}
            {result.items.map((c, i) => (
              <SosContactCard key={c.id} contact={c} nearest={i === 0 && !wardId} shareLink={shareLink} />
            ))}
            {result.cityWide.length ? (
              <>
                <p className="pt-1 text-[11px] font-bold uppercase tracking-[0.1em] text-slate-400">Toàn thành phố</p>
                {result.cityWide.map((c) => (
                  <SosContactCard key={c.id} contact={c} shareLink={shareLink} />
                ))}
              </>
            ) : null}
            {!loading && (origin || wardId) && !hasResults && !result.error ? (
              <p className="rounded-2xl border border-dashed border-slate-300 px-4 py-4 text-center text-sm text-slate-600">
                Chưa có dữ liệu khu vực này · gọi{' '}
                <a href={`tel:${groupDef.hotline.number}`} className="font-bold text-rose-700 underline">
                  {groupDef.hotline.number}
                </a>
              </p>
            ) : null}
            {loading && !hasResults ? (
              <p className="py-4 text-center text-sm text-slate-500">Đang tìm đơn vị gần bạn…</p>
            ) : null}
          </section>
        </div>
      </div>
    </div>
  );
}

function LocationBar({
  status,
  origin,
  wardId,
  copied,
  canShare,
  mapHref,
  onLocate,
  onShare,
  onOpenMap,
  onWard,
}: {
  status: LocateStatus;
  origin: Origin;
  wardId: number;
  copied: boolean;
  canShare: boolean;
  mapHref: string;
  onLocate: () => void;
  onShare: () => void;
  onOpenMap: () => void;
  onWard: (id: number) => void;
}) {
  const text =
    status === 'locating'
      ? 'Đang định vị…'
      : wardId
        ? 'Theo xã / phường đã chọn'
        : origin?.source === 'gps'
          ? `Vị trí của bạn${origin.accuracy ? ` · ±${origin.accuracy} m` : ''}`
          : origin?.source === 'map'
            ? 'Theo vùng đang xem trên bản đồ'
            : status === 'denied'
              ? 'Chưa có quyền vị trí'
              : status === 'unavailable'
                ? 'Không lấy được vị trí'
                : 'Bật vị trí để tìm gần nhất';
  const isGps = origin?.source === 'gps' && !wardId;

  return (
    <div className="space-y-2 rounded-2xl border border-slate-200 p-2.5">
      <div className="flex items-center gap-2">
        <span
          className={cn(
            'ml-0.5 h-2.5 w-2.5 shrink-0 rounded-full',
            status === 'locating' ? 'animate-pulse bg-amber-400' : origin || wardId ? 'bg-emerald-500' : 'bg-slate-300',
          )}
          aria-hidden
        />
        <p className="min-w-0 flex-1 truncate text-xs font-medium text-slate-600">{text}</p>
        {isGps ? (
          <button
            type="button"
            onClick={onLocate}
            disabled={status === 'locating'}
            aria-label="Cập nhật vị trí"
            title="Cập nhật vị trí"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50 disabled:opacity-50"
          >
            <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="M16 10a6 6 0 1 1-1.8-4.3M16 4v3.5h-3.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        ) : (
          <button
            type="button"
            onClick={onLocate}
            disabled={status === 'locating'}
            className="h-8 shrink-0 rounded-lg border border-slate-300 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            📍 Vị trí của tôi
          </button>
        )}
        {isGps && canShare ? (
          <button
            type="button"
            onClick={onShare}
            title="Gửi vị trí cho đơn vị hỗ trợ (Zalo, tin nhắn…)"
            className="h-8 shrink-0 rounded-lg bg-slate-900 px-2.5 text-xs font-bold text-white hover:bg-slate-800"
          >
            {copied ? '✓ Đã chép' : '📤 Chia sẻ vị trí'}
          </button>
        ) : null}
      </div>
      <div className="flex items-center gap-2">
        <select
          value={wardId || ''}
          onChange={(e) => onWard(Math.trunc(Number(e.target.value)) || 0)}
          className="h-9 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2 text-sm text-slate-700 focus:border-rose-500 focus:outline-none"
          aria-label="Chọn xã / phường"
        >
          <option value="">Chọn xã / phường…</option>
          {CAN_THO_WARDS_NEW_SORTED.map((w) => (
            <option key={w.id} value={w.id}>
              {w.fullName}
            </option>
          ))}
        </select>
        <Link
          href={mapHref}
          onClick={onOpenMap}
          className="flex h-9 shrink-0 items-center rounded-lg border border-rose-200 px-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
        >
          🗺️ Vị trí trên bản đồ
        </Link>
      </div>
    </div>
  );
}

function SosContactCard({
  contact,
  nearest = false,
  shareLink,
}: {
  contact: ContactRow;
  nearest?: boolean;
  /** Link vị trí GPS của người dùng — có thì hiện nút SMS gửi vị trí tới số di động của đơn vị */
  shareLink: string | null;
}) {
  const map = mapsHref(contact);
  const hours = supportHoursLabel(contact);
  const sms = shareLink ? smsNumber(contact) : null;
  const meta = [hours, contact.address].filter(Boolean).join(' · ');
  return (
    <article
      className={cn(
        'rounded-2xl border p-3',
        nearest ? 'border-rose-300 bg-rose-50/50 ring-1 ring-rose-200' : 'border-slate-200 bg-white',
      )}
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-bold leading-snug text-slate-900">
            {nearest ? (
              <span className="mr-1.5 inline-block rounded-full bg-rose-600 px-1.5 py-px align-[1px] text-[10px] font-bold text-white">
                Gần nhất
              </span>
            ) : null}
            {contact.name}
          </h3>
          {meta ? (
            <p className="mt-0.5 truncate text-[11px] text-slate-500" title={meta}>
              {meta}
            </p>
          ) : null}
        </div>
        {typeof contact.distanceKm === 'number' ? (
          <span className="shrink-0 rounded-full bg-slate-900 px-2 py-0.5 text-[11px] font-bold text-white">
            {formatDistanceKm(contact.distanceKm)}
          </span>
        ) : null}
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        <a
          href={telHref(contact.phone)}
          className="inline-flex min-w-[9.5rem] flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3 py-2 text-sm font-bold text-white shadow-sm active:scale-[0.98]"
        >
          📞 {formatSupportPhone(contact.phone)}
        </a>
        {contact.phoneAlt ? (
          <a
            href={telHref(contact.phoneAlt)}
            className="inline-flex items-center rounded-xl border border-rose-200 bg-white px-2.5 py-2 text-xs font-semibold text-rose-700"
          >
            {formatSupportPhone(contact.phoneAlt)}
          </a>
        ) : null}
        {sms && shareLink ? (
          <a
            href={`sms:${sms}?&body=${encodeURIComponent(shareText(shareLink))}`}
            title="Nhắn tin kèm vị trí của bạn"
            className="inline-flex items-center rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700"
          >
            💬 SMS
          </a>
        ) : null}
        {map ? (
          <a
            href={map}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700"
          >
            Chỉ đường
          </a>
        ) : null}
      </div>
    </article>
  );
}
