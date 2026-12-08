'use client';

import { getServiceCategoriesAction, getServicePartnersAction } from '@/app/actions/service-partners.actions';
import { PartnerCard } from '@/components/maps/MapServiceCards';
import { CAN_THO_WARDS_NEW_SORTED } from '@/lib/can-tho-admin-units';
import { seoSlug } from '@/lib/map-seo';
import { categoryLabel, type PublicServicePartner, type ServiceCategory } from '@/lib/service-partners';
import { useEffect, useMemo, useRef, useState } from 'react';

const PAGE_SIZE = 20;

/**
 * Tab "Tìm dịch vụ" của panel Tìm trọ: tìm đối tác dịch vụ (vận chuyển, sửa chữa, lắp đặt…) theo xã/phường,
 * nhóm dịch vụ và từ khoá — không cần rời bản đồ. (Hỗ trợ / cứu hộ / dịch vụ công xem ở panel "Dịch vụ trong khu vực".)
 */
export function MapServiceFinderPanel({
  areaExplore,
  onToggleAreaExplore,
  onLocateWard,
}: {
  /** Chế độ click bản đồ → dịch vụ theo xã/phường đang bật? */
  areaExplore: boolean;
  onToggleAreaExplore: (on: boolean) => void;
  /** Lấy xã/phường nơi người dùng đang đứng (từ định vị trình duyệt + ranh giới trên bản đồ) */
  onLocateWard: () => Promise<{ code: string } | { error: string }>;
}) {
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [ward, setWard] = useState('');
  const [picked, setPicked] = useState<number[]>([]);
  const [query, setQuery] = useState('');
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState<string | null>(null);

  const [partners, setPartners] = useState<PublicServicePartner[]>([]);
  const [partnerTotal, setPartnerTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [failed, setFailed] = useState(false);
  const reqRef = useRef(0);

  useEffect(() => {
    void getServiceCategoriesAction().then((c) => setCategories(c.filter((x) => x.isActive)));
  }, []);

  const pickedKey = picked.join(',');
  useEffect(() => {
    const req = ++reqRef.current;
    setLoading(true);
    setFailed(false);
    const done = () => {
      if (reqRef.current === req) setLoading(false);
    };
    void getServicePartnersAction({ wardId: ward || null, categoryIds: picked, page: 1, limit: PAGE_SIZE })
      .then((r) => {
        if (reqRef.current !== req) return;
        setPartners(r.items);
        setPartnerTotal(r.total);
        setPage(1);
      })
      .catch(() => {
        if (reqRef.current === req) setFailed(true);
      })
      .finally(done);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ward, pickedKey]);

  const loadMore = () => {
    const req = reqRef.current;
    setLoadingMore(true);
    void getServicePartnersAction({ wardId: ward || null, categoryIds: picked, page: page + 1, limit: PAGE_SIZE })
      .then((r) => {
        if (reqRef.current !== req) return;
        setPartners((prev) => [...prev, ...r.items.filter((x) => !prev.some((p) => p.id === x.id))]);
        setPage(page + 1);
      })
      .finally(() => setLoadingMore(false));
  };

  // Từ khoá lọc trên kết quả đã tải (tên, giới thiệu, địa chỉ, tên nhóm dịch vụ)
  const q = seoSlug(query);
  const shownPartners = useMemo(() => {
    if (!q) return partners;
    return partners.filter((p) =>
      seoSlug(
        [p.businessName, p.description, p.address, ...p.categoryIds.map((id) => categoryLabel(categories, id))]
          .filter(Boolean)
          .join(' '),
      ).includes(q),
    );
  }, [partners, categories, q]);

  const locateMe = async () => {
    if (locating) return;
    setLocating(true);
    setLocateError(null);
    const r = await onLocateWard();
    setLocating(false);
    if ('error' in r) setLocateError(r.error);
    else setWard(r.code);
  };

  const toggleCat = (id: number) => {
    setPicked((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };
  const reset = () => {
    setPicked([]);
    setWard('');
    setQuery('');
  };
  const filtered = picked.length > 0 || Boolean(ward) || Boolean(query.trim());
  const count = shownPartners.length;
  const moreAvailable = !q && partners.length < partnerTotal;

  const wardSlug = CAN_THO_WARDS_NEW_SORTED.find((w) => w.id === ward)?.slug;
  const directoryHref = (() => {
    const sp = new URLSearchParams();
    if (wardSlug) sp.set('ward', wardSlug);
    if (picked.length === 1) sp.set('cat', String(picked[0]));
    const qs = sp.toString();
    return `/dich-vu${qs ? `?${qs}` : ''}`;
  })();

  return (
    <div className="flex h-full min-h-0 flex-col bg-white">
      <div className="shrink-0 space-y-2 border-b border-slate-100 px-3 py-2.5">
      <label
        className={`flex cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2 ${
          areaExplore ? 'border-[#115E59]/30 bg-[#F0FDFA]' : 'border-slate-200 hover:bg-slate-50'
        }`}
      >
        <input
          type="checkbox"
          checked={areaExplore}
          onChange={(e) => onToggleAreaExplore(e.target.checked)}
          className="mt-0.5 h-4 w-4 shrink-0 accent-[#115E59]"
        />
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-semibold text-slate-800">Thao tác bản đồ: xem dịch vụ theo khu vực</span>
          <span className="block text-[11px] leading-snug text-slate-500">
            Tắt tin đăng trên bản đồ, click vào xã/phường để liệt kê dịch vụ ngay trong panel.
          </span>
        </span>
      </label>
        <div className="relative">
          <svg
            viewBox="0 0 20 20"
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            aria-hidden
          >
            <circle cx="9" cy="9" r="5.5" />
            <path d="m13.5 13.5 3.5 3.5" strokeLinecap="round" />
          </svg>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm dịch vụ: sửa điện nước, chuyển trọ…"
            aria-label="Tìm dịch vụ"
            className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 pr-11 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#115E59] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#CCFBF1]"
          />
          <button
            type="button"
            onClick={() => void locateMe()}
            disabled={locating}
            title="Tìm theo khu vực của vị trí hiện tại"
            aria-label="Tìm theo khu vực của vị trí hiện tại"
            className={`absolute top-1/2 right-1 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg transition disabled:cursor-wait ${
              locating ? 'bg-sky-100 text-sky-700' : 'text-sky-700 hover:bg-sky-50'
            }`}
          >
            <svg viewBox="0 0 24 24" className={`h-4 w-4 ${locating ? 'animate-pulse' : ''}`} fill="none" aria-hidden>
              <circle cx="12" cy="12" r="3.2" stroke="currentColor" strokeWidth="1.7" />
              <circle cx="12" cy="12" r="7.2" stroke="currentColor" strokeWidth="1.5" />
              <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        {locateError ? (
          <p role="alert" className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11.5px] text-amber-800 ring-1 ring-amber-100">
            {locateError}
          </p>
        ) : null}
        <select
          value={ward}
          onChange={(e) => {
            setWard(e.target.value);
            setLocateError(null);
          }}
          aria-label="Xã / phường"
          className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-[#115E59] focus:outline-none focus:ring-2 focus:ring-[#CCFBF1]"
        >
          <option value="">📍 Tất cả xã / phường</option>
          {CAN_THO_WARDS_NEW_SORTED.map((w) => (
            <option key={w.id} value={w.id}>
              {w.fullName}
            </option>
          ))}
        </select>
        <div role="group" aria-label="Nhóm dịch vụ" className="flex flex-wrap gap-1.5">
          {categories.map((c) => {
            const on = picked.includes(c.id);
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={on}
                onClick={() => toggleCat(c.id)}
                className={`rounded-full px-2.5 py-1 text-[11.5px] font-semibold transition ${
                  on ? 'bg-[#115E59] text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
                }`}
              >
                {categoryLabel(categories, c.id)}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex shrink-0 items-center justify-between gap-2 px-3 py-1.5 text-[11px] text-slate-500">
        <span>
          {loading ? 'Đang tìm…' : (
            <>
              <b className="tabular-nums text-slate-700">{q ? count : partnerTotal}</b> đối tác
            </>
          )}
        </span>
        {filtered ? (
          <button type="button" onClick={reset} className="font-semibold text-[#115E59] hover:underline">
            Xoá bộ lọc
          </button>
        ) : null}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        {failed ? (
          <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">Không tải được dịch vụ. Thử lại sau.</p>
        ) : null}

        {!loading && !failed && count === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 px-3 py-8 text-center">
            <p className="text-2xl" aria-hidden>
              🔎
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-700">Chưa có dịch vụ phù hợp</p>
            <p className="mt-0.5 text-xs text-slate-500">Thử chọn xã/phường lân cận hoặc nhóm dịch vụ khác.</p>
          </div>
        ) : null}

        {!loading ? (
          <>
            <ul className="space-y-2">
              {shownPartners.map((p) => (
                <PartnerCard key={p.id} p={p} categories={categories} />
              ))}
            </ul>
            {moreAvailable ? (
              <button
                type="button"
                onClick={loadMore}
                disabled={loadingMore}
                className="mt-2 w-full rounded-xl bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200 disabled:opacity-60"
              >
                {loadingMore ? 'Đang tải…' : `Xem thêm (${partnerTotal - partners.length})`}
              </button>
            ) : null}
          </>
        ) : null}

        {loading ? <p className="py-8 text-center text-xs text-slate-400">Đang tìm dịch vụ…</p> : null}

        <a
          href={directoryHref}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 block rounded-xl bg-[#F0FDFA] px-3 py-2.5 text-center text-xs font-semibold text-[#115E59] ring-1 ring-[#CCFBF1] hover:bg-[#CCFBF1]/60"
        >
          Mở trang Dịch vụ đầy đủ →
        </a>
      </div>
    </div>
  );
}
