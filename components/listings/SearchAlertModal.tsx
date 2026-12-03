'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { listSearchAlertsAction } from '@/app/actions/search-alerts.actions';
import { getAmenityFilterGroupsForPublic } from '@/app/actions/admin-amenities.actions';
import { getRoomTypesForListingForm } from '@/app/actions/admin-room-types.actions';
import { SearchAlertIcon } from '@/components/icons/SearchAlertIcon';
import {
  draftFromFilters,
  SearchAlertForm,
  type MapFiltersSnapshot,
  type SearchAlertDraft,
} from '@/components/search-alerts/SearchAlertForm';
import type { CanThoWardListItem } from '@/lib/cantho-wards-geo-shared';
import { describeSearchAlert, MAX_SEARCH_ALERTS, type SearchAlert } from '@/lib/search-alerts';
import { loadBrowseSearchState } from '@/lib/search-ui-storage';

/** Sau khi đăng nhập quay về trang tin đăng và mở lại modal */
const LOGIN_NEXT = '/tin-dang-tro?timTro=1';

type WardGeoFeature = {
  properties?: { ma_xa?: string };
  geometry?: { type?: string; coordinates?: unknown };
};

/**
 * Bộ lọc đang dùng ở trang /tin-dang-tro (lưu sessionStorage) → điền sẵn form.
 * Trang danh sách lọc phường theo TÊN → đổi sang mã phường.
 */
function browseFiltersSnapshot(wards: CanThoWardListItem[]): MapFiltersSnapshot | undefined {
  const s = loadBrowseSearchState();
  if (!s) return undefined;
  const ward = s.ward && s.ward !== 'all' ? wards.find((w) => w.name === s.ward) : undefined;
  const unbounded = !Number.isFinite(s.priceMax) || s.priceMax >= Number.MAX_SAFE_INTEGER;
  return {
    criteria: {
      roomTypes: Array.isArray(s.roomTypes) ? s.roomTypes : [],
      priceMin: s.priceMin > 0 ? s.priceMin : 0,
      priceMax: unbounded ? 0 : s.priceMax,
      areaMin: s.areaMin > 0 ? s.areaMin : 0,
      amenities: Array.isArray(s.amenities) ? s.amenities : [],
      serviceFeeFilter: s.serviceFeeFilter ?? 'all',
    },
    wardCode: ward?.code ?? null,
    pin: null,
    radiusKm: 3,
  };
}

const EMPTY_SNAPSHOT: MapFiltersSnapshot = {
  criteria: { roomTypes: [], priceMin: 0, priceMax: 0, areaMin: 0, amenities: [], serviceFeeFilter: 'all' },
  wardCode: null,
  pin: null,
  radiusKm: 3,
};

type Stage =
  | { kind: 'loading' }
  | { kind: 'full'; count: number }
  | { kind: 'form' }
  | { kind: 'done'; alert: SearchAlert };

/**
 * Modal "Đăng ký tìm trọ" trên trang /tin-dang-tro (mở từ nút nổi):
 * khách → mời đăng nhập; đã đăng nhập → form Tìm trọ (chọn điểm bằng bản đồ nhỏ ngay trong form).
 */
export function SearchAlertModal({
  isLoggedIn,
  onClose,
  roomTypeOptions: roomTypeOptionsProp = [],
  amenityGroups: amenityGroupsProp = [],
}: {
  isLoggedIn: boolean;
  onClose: () => void;
  /** Không truyền (nút nổi ở layout chung) → modal tự tải khi mở */
  roomTypeOptions?: string[];
  amenityGroups?: Array<{ id: string; label: string; items: string[] }>;
}) {
  const [roomTypeOptions, setRoomTypeOptions] = useState<string[]>(roomTypeOptionsProp);
  const [amenityGroups, setAmenityGroups] = useState(amenityGroupsProp);
  const [mounted, setMounted] = useState(false);
  const [stage, setStage] = useState<Stage>({ kind: 'loading' });
  const [wards, setWards] = useState<CanThoWardListItem[]>([]);
  const [draft, setDraft] = useState<SearchAlertDraft | null>(null);
  const [filters, setFilters] = useState<MapFiltersSnapshot | undefined>(undefined);
  const wardGeoRef = useRef<WardGeoFeature[] | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    // Khoá cuộn trang phía sau
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  useEffect(() => {
    dialogRef.current?.focus();
  }, [stage.kind]);

  // Loại phòng / nhóm tiện nghi chưa được truyền → tải khi mở modal (danh mục công khai)
  useEffect(() => {
    if (!isLoggedIn) return;
    let cancelled = false;
    if (roomTypeOptionsProp.length === 0) {
      void getRoomTypesForListingForm()
        .then((types) => {
          if (!cancelled) setRoomTypeOptions(types);
        })
        .catch(() => {});
    }
    if (amenityGroupsProp.length === 0) {
      void getAmenityFilterGroupsForPublic()
        .then((res) => {
          if (!cancelled) setAmenityGroups(res.groups);
        })
        .catch(() => {});
    }
    return () => {
      cancelled = true;
    };
    // chỉ khi mở modal
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoggedIn]);

  // Đã đăng nhập: tải phường (danh sách + ranh giới) và số yêu cầu hiện có
  useEffect(() => {
    if (!isLoggedIn) return;
    let cancelled = false;
    (async () => {
      const [wardList, alerts] = await Promise.all([
        fetch('/api/geo/wards/list')
          .then((r) => (r.ok ? r.json() : { items: [] }))
          .then((d: { items?: CanThoWardListItem[] }) => (Array.isArray(d.items) ? d.items : []))
          .catch(() => [] as CanThoWardListItem[]),
        listSearchAlertsAction().catch(() => ({ data: null, error: null })),
      ]);
      if (cancelled) return;
      setWards(wardList);
      const count = alerts.data?.length ?? 0;
      if (count >= MAX_SEARCH_ALERTS) {
        setStage({ kind: 'full', count });
        return;
      }
      const snapshot = browseFiltersSnapshot(wardList);
      setFilters(snapshot);
      const wardName = snapshot?.wardCode ? wardList.find((w) => w.code === snapshot.wardCode)?.name : null;
      setDraft(draftFromFilters(snapshot ?? EMPTY_SNAPSHOT, wardName));
      setStage({ kind: 'form' });
    })();
    // Ranh giới phường: nạp nền, chỉ cần khi gửi yêu cầu theo phường
    void fetch('/api/geo/wards')
      .then((r) => (r.ok ? r.json() : null))
      .then((geo: { features?: WardGeoFeature[] } | null) => {
        if (!cancelled && geo?.features) wardGeoRef.current = geo.features;
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isLoggedIn]);

  /** Ranh giới phường (làm tròn 5 chữ số ~1 m để body gửi gọn) */
  const getWardGeometry = useCallback((code: string) => {
    const geom = wardGeoRef.current?.find((f) => String(f.properties?.ma_xa || '').trim() === code)?.geometry;
    if (!geom || (geom.type !== 'Polygon' && geom.type !== 'MultiPolygon')) return null;
    const round = (v: unknown): unknown =>
      Array.isArray(v) ? v.map(round) : typeof v === 'number' ? Math.round(v * 1e5) / 1e5 : v;
    return { type: geom.type, coordinates: round(geom.coordinates) } as Record<string, unknown>;
  }, []);

  if (!mounted) return null;

  const title = stage.kind === 'done' ? 'Đã đăng ký tìm trọ' : 'Đăng ký tìm trọ';

  return createPortal(
    <div className="fixed inset-0 z-[1000] flex items-center justify-center md:p-6" role="presentation">
      <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-[2px]" onClick={onClose} aria-hidden />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={`relative flex w-full flex-col overflow-hidden bg-white shadow-[0_24px_64px_rgba(15,23,42,0.35)] outline-none md:w-[36rem] md:max-w-full md:rounded-2xl ${
          isLoggedIn && stage.kind === 'form' ? 'h-[100svh] md:h-[min(90svh,46rem)]' : 'max-md:h-[100svh] md:max-h-[90svh]'
        }`}
      >
        <div className="flex shrink-0 items-center gap-2.5 border-b border-slate-100 px-4 py-2.5">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#CCFBF1] text-[#0F766E]">
            <SearchAlertIcon className="h-4 w-4" strokeWidth={2} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[15px] font-bold text-slate-900">{title}</h2>
            <p className="truncate text-[11.5px] text-slate-500">
              Chỉ gửi tin đăng sau khi bạn đăng ký và phù hợp nhu cầu — qua thông báo &amp; email
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
            aria-label="Đóng"
          >
            <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
              <path d="M5 5l10 10M15 5 5 15" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {!isLoggedIn ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-10 text-center">
            <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-[#CCFBF1] text-[#0F766E]">
              <SearchAlertIcon className="h-7 w-7" strokeWidth={2} />
            </span>
            <p className="text-[15px] font-bold text-slate-900">Nhận phòng trọ phù hợp qua email</p>
            <ul className="space-y-1 text-left text-[12.5px] text-slate-600">
              <li>• Chọn khu vực: nhiều phường/xã hoặc một điểm bất kỳ + bán kính</li>
              <li>• Lọc theo giá, diện tích, loại phòng, tiện nghi</li>
              <li>
                • Có phòng <b>đăng mới sau khi bạn đăng ký</b> và phù hợp → hệ thống tự gửi email
              </li>
            </ul>
            <div className="mt-2 flex flex-wrap justify-center gap-2">
              <Link
                href={`/login?next=${encodeURIComponent(LOGIN_NEXT)}`}
                className="rounded-full bg-[#115E59] px-4 py-2 text-[13px] font-semibold text-white hover:brightness-110"
              >
                Đăng nhập để đăng ký
              </Link>
              <Link
                href="/register"
                className="rounded-full border border-slate-200 px-4 py-2 text-[13px] font-semibold text-slate-700 hover:bg-slate-50"
              >
                Tạo tài khoản
              </Link>
            </div>
          </div>
        ) : stage.kind === 'loading' ? (
          <div className="space-y-3 p-4" aria-busy="true">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-10 animate-pulse rounded-lg bg-slate-100" />
            ))}
          </div>
        ) : stage.kind === 'full' ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-10 text-center">
            <p className="text-[14px] font-bold text-slate-900">Bạn đã có {stage.count} yêu cầu tìm trọ</p>
            <p className="text-[12.5px] text-slate-600">
              Mỗi tài khoản tối đa {MAX_SEARCH_ALERTS} yêu cầu. Xoá hoặc sửa yêu cầu cũ trong mục Tìm trọ trên bản đồ.
            </p>
            <Link
              href="/maps?timTro=quan-ly"
              className="rounded-full bg-[#115E59] px-4 py-2 text-[13px] font-semibold text-white hover:brightness-110"
            >
              Quản lý yêu cầu
            </Link>
          </div>
        ) : stage.kind === 'done' ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-10 text-center">
            <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
                <path d="m5 12.5 4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <p className="text-[15px] font-bold text-slate-900">“{stage.alert.name}”</p>
            <div className="flex flex-wrap justify-center gap-1">
              {describeSearchAlert(stage.alert).map((chip) => (
                <span key={chip} className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                  {chip}
                </span>
              ))}
            </div>
            <p className="max-w-sm text-[12.5px] text-slate-600">
              Khi có phòng <b>đăng mới</b> phù hợp, bạn sẽ nhận thông báo
              {stage.alert.emailEnabled ? ' và email' : ''}. Hiện đang có{' '}
              <b className="text-[#0F766E]">{stage.alert.matchCount}</b> phòng phù hợp để tham khảo.
            </p>
            <div className="mt-1 flex flex-wrap justify-center gap-2">
              <Link
                href={`/maps?searchAlert=${encodeURIComponent(stage.alert.id)}`}
                className="rounded-full bg-[#115E59] px-4 py-2 text-[13px] font-semibold text-white hover:brightness-110"
              >
                Xem phòng phù hợp trên bản đồ
              </Link>
              <button
                type="button"
                onClick={onClose}
                className="rounded-full border border-slate-200 px-4 py-2 text-[13px] font-semibold text-slate-700 hover:bg-slate-50"
              >
                Đóng
              </button>
            </div>
          </div>
        ) : draft ? (
          <SearchAlertForm
            draft={draft}
            onDraftChange={setDraft}
            onCancel={onClose}
            onSaved={(alert) => setStage({ kind: 'done', alert })}
            wardOptions={wards}
            roomTypeOptions={roomTypeOptions}
            amenityGroups={amenityGroups}
            getWardGeometry={getWardGeometry}
            currentFilters={filters}
            filtersHint="Lấy theo bộ lọc đang dùng ở danh sách tin"
            pointPicker={{ kind: 'inline' }}
          />
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
