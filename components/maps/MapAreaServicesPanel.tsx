'use client';

import { getServiceCategoriesAction, getServicePartnersAction } from '@/app/actions/service-partners.actions';
import { categoryLabel, type PublicServicePartner, type ServiceCategory } from '@/lib/service-partners';
import { PartnerCard } from '@/components/maps/MapServiceCards';
import { useEffect, useState } from 'react';

export type AreaServicesWard = { code: string; name: string; slug: string };

type Loaded = {
  partners: PublicServicePartner[];
  partnerTotal: number;
  categories: ServiceCategory[];
};

const PARTNER_LIMIT = 30;

/**
 * Panel "Dịch vụ trong khu vực": hiện khi bật chế độ click bản đồ. Click một điểm → xã/phường chứa điểm đó →
 * liệt kê đối tác dịch vụ (vận chuyển, sửa chữa, lắp đặt…) phục vụ xã/phường ấy. Không gồm hỗ trợ / cứu hộ.
 */
export function MapAreaServicesPanel({
  ward,
  wardUnknown,
  onClose,
}: {
  /** Xã/phường vừa click (null = chưa click) */
  ward: AreaServicesWard | null;
  /** Đã click nhưng điểm nằm ngoài ranh các xã/phường Cần Thơ */
  wardUnknown: boolean;
  onClose: () => void;
}) {
  const [data, setData] = useState<Loaded | null>(null);
  const [loadingCode, setLoadingCode] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  /** Bộ lọc dịch vụ: 'all' | 'c:<nhóm đối tác>' */
  const [filter, setFilter] = useState('all');
  const code = ward?.code ?? null;

  useEffect(() => {
    if (!code) {
      setData(null);
      return;
    }
    let cancelled = false;
    setLoadingCode(code);
    setFailed(false);
    void Promise.all([
      getServicePartnersAction({ wardId: code, page: 1, limit: PARTNER_LIMIT }),
      getServiceCategoriesAction(),
    ])
      .then(([partners, categories]) => {
        if (cancelled) return;
        setData({
          partners: partners.items,
          partnerTotal: partners.total,
          categories,
        });
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      })
      .finally(() => {
        if (!cancelled) setLoadingCode((cur) => (cur === code ? null : cur));
      });
    return () => {
      cancelled = true;
    };
  }, [code]);

  const loading = Boolean(code) && loadingCode === code;

  // Các chip lọc: chỉ những nhóm / loại thực sự có trong xã/phường đang xem (kèm số lượng)
  const chips = (() => {
    if (!data) return [];
    const out: Array<{ key: string; label: string; count: number }> = [];
    for (const cat of data.categories) {
      const n = data.partners.filter((p) => p.categoryIds.includes(cat.id)).length;
      if (n) out.push({ key: `c:${cat.id}`, label: categoryLabel(data.categories, cat.id), count: n });
    }
    return out;
  })();
  // Chip không còn trong khu vực mới → quay về "Tất cả"
  const active = chips.some((c) => c.key === filter) ? filter : 'all';
  const shownPartners = data
    ? active.startsWith('c:')
      ? data.partners.filter((p) => p.categoryIds.includes(Number(active.slice(2))))
      : data.partners
    : [];
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-2 border-b border-slate-100 px-3 py-2.5">
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#CCFBF1] text-lg" aria-hidden>
          📍
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-slate-900">Dịch vụ trong khu vực</p>
          <p className="truncate text-[11px] text-slate-500">
            {ward ? ward.name : 'Click vào bản đồ để chọn khu vực'}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-8 shrink-0 items-center rounded-lg bg-slate-100 px-2.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-200"
        >
          Thoát
        </button>
      </div>

      <div className="shrink-0 border-b border-slate-100 px-3 py-2">
<label
        className={`flex cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2 ${
          true ? 'border-[#115E59]/30 bg-[#F0FDFA]' : 'border-slate-200 hover:bg-slate-50'
        }`}
      >
        <input
          type="checkbox"
          checked={true}
          onChange={(e) => {
            if (!e.target.checked) onClose();
          }}
          className="mt-0.5 h-4 w-4 shrink-0 accent-[#115E59]"
        />
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-semibold text-slate-800">Thao tác bản đồ: xem dịch vụ theo khu vực</span>
          <span className="block text-[11px] leading-snug text-slate-500">
            Tắt tin đăng trên bản đồ, click vào xã/phường để liệt kê dịch vụ ngay trong panel.
          </span>
        </span>
      </label>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {!ward && !wardUnknown ? (
          <div className="px-4 py-10 text-center">
            <p className="text-3xl" aria-hidden>
              👆
            </p>
            <p className="mt-2 text-sm font-semibold text-slate-700">Chọn một điểm trên bản đồ</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Tin đăng đã được ẩn. Click vào xã / phường bạn quan tâm để xem đối tác dịch vụ và dịch vụ công trong khu
              vực đó.
            </p>
          </div>
        ) : null}

        {wardUnknown ? (
          <p className="px-4 py-10 text-center text-xs text-slate-500">
            Điểm này nằm ngoài ranh giới các xã / phường của TP. Cần Thơ. Hãy click vào vùng khác.
          </p>
        ) : null}

        {ward ? (
          <div className="space-y-4 px-3 py-3">
            {loading ? <p className="py-6 text-center text-xs text-slate-400">Đang tải dịch vụ…</p> : null}
            {failed && !loading ? (
              <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">Không tải được dịch vụ. Thử click lại.</p>
            ) : null}

            {data && !loading ? (
              <>
                {chips.length > 0 ? (
                  <div role="group" aria-label="Lọc dịch vụ" className="flex flex-wrap gap-1.5">
                    {[{ key: 'all', label: 'Tất cả', count: data.partners.length }, ...chips].map((c) => {
                      const on = active === c.key;
                      return (
                        <button
                          key={c.key}
                          type="button"
                          aria-pressed={on}
                          onClick={() => setFilter(c.key)}
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11.5px] font-semibold transition ${
                            on
                              ? 'bg-[#115E59] text-white'
                              : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {c.label}
                          <span className={`tabular-nums ${on ? 'text-teal-100' : 'text-slate-400'}`}>{c.count}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : null}

                <section>
                  <div className="mb-1.5 flex items-baseline justify-between gap-2">
                    <h3 className="text-[11px] font-bold tracking-wide text-slate-500 uppercase">Đối tác dịch vụ</h3>
                    <span className="text-[11px] tabular-nums text-slate-400">
                      {active === 'all' ? data.partnerTotal : shownPartners.length}
                    </span>
                  </div>
                  {shownPartners.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-slate-200 px-3 py-4 text-center text-xs text-slate-500">
                      Chưa có đối tác phục vụ {ward.name}.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {shownPartners.map((p) => (
                        <PartnerCard key={p.id} p={p} categories={data.categories} />
                      ))}
                    </ul>
                  )}
                  {active === 'all' && data.partnerTotal > data.partners.length ? (
                    <p className="mt-1.5 text-[11px] text-slate-500">
                      Hiện {data.partners.length}/{data.partnerTotal} — xem đủ ở trang Dịch vụ.
                    </p>
                  ) : null}
                </section>

                <a
                  href={`/dich-vu?ward=${encodeURIComponent(ward.slug)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block rounded-xl bg-[#F0FDFA] px-3 py-2.5 text-center text-xs font-semibold text-[#115E59] ring-1 ring-[#CCFBF1] hover:bg-[#CCFBF1]/60"
                >
                  Xem tất cả dịch vụ ở {ward.name} →
                </a>
              </>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
