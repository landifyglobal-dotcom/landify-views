'use client';

import {
  getServiceCategoriesAction,
  getServicePartnersAction,
} from '@/app/actions/service-partners.actions';
import { ServicePartnerCard } from '@/components/service-partners/ServicePartnerCard';
import { wardName, type PublicServicePartner, type ServiceCategory } from '@/lib/service-partners';
import { wardSlugByCode } from '@/lib/cantho-wards-geo-shared';
import Link from 'next/link';
import { useEffect, useRef, useState, useTransition } from 'react';

/**
 * "Dịch vụ hỗ trợ quanh đây" trên trang chi tiết tin: đối tác hoạt động tại xã / phường của tin.
 * Người dùng bấm "Tôi cần…" để lọc theo nhu cầu (vận chuyển, sửa chữa, lắp đặt…).
 * Không có đối tác nào ở phường này → không hiện khối.
 */
export function ListingServicePartners({
  wardId,
  initial = null,
}: {
  wardId?: string | number | null;
  /** Lấy sẵn trên server (trang chi tiết) — có thì không gọi lại khi mở trang */
  initial?: { wardId: number; categories: ServiceCategory[]; items: PublicServicePartner[]; total: number } | null;
}) {
  const ward = Math.trunc(Number(wardId));
  const seed = initial && initial.wardId === ward ? initial : null;
  const [categories, setCategories] = useState<ServiceCategory[]>(seed?.categories ?? []);
  const [need, setNeed] = useState<number | null>(null);
  const [items, setItems] = useState<PublicServicePartner[]>(seed?.items ?? []);
  const [total, setTotal] = useState(seed?.total ?? 0);
  const [anyInWard, setAnyInWard] = useState((seed?.total ?? 0) > 0);
  const [loading, start] = useTransition();
  const prefetchedWard = useRef<number | null>(seed ? ward : null);

  useEffect(() => {
    if (!(ward > 0) || prefetchedWard.current === ward) return;
    let alive = true;
    void Promise.all([getServiceCategoriesAction(), getServicePartnersAction({ wardId: ward, limit: 4 })]).then(
      ([cats, page]) => {
        if (!alive) return;
        setCategories(cats);
        setItems(page.items);
        setTotal(page.total);
        setAnyInWard(page.total > 0);
      },
    );
    return () => {
      alive = false;
    };
  }, [ward]);

  const choose = (id: number | null) => {
    setNeed(id);
    start(async () => {
      const page = await getServicePartnersAction({ wardId: ward, categoryIds: id ? [id] : [], limit: 4 });
      setItems(page.items);
      setTotal(page.total);
    });
  };

  if (!(ward > 0) || !anyInWard) return null;

  const directoryHref = `/dich-vu?ward=${wardSlugByCode(String(ward)) ?? ward}${need ? `&cat=${need}` : ''}`;
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_2px_14px_rgba(15,23,42,0.04)] sm:p-5">
      <h2 className="text-base font-bold text-slate-900">Dịch vụ hỗ trợ quanh đây</h2>
      <p className="mt-0.5 text-xs text-slate-500">Đối tác đã được LANDIFY kiểm duyệt, hoạt động tại {wardName(ward)}.</p>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <span className="text-xs font-semibold text-slate-600">Tôi cần:</span>
        <button
          type="button"
          onClick={() => choose(null)}
          className={`rounded-full border px-2.5 py-1 text-xs ${
            need === null ? 'border-teal-600 bg-teal-50 font-semibold text-teal-900' : 'border-slate-300 text-slate-700'
          }`}
        >
          Tất cả
        </button>
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => choose(c.id)}
            className={`rounded-full border px-2.5 py-1 text-xs ${
              need === c.id ? 'border-teal-600 bg-teal-50 font-semibold text-teal-900' : 'border-slate-300 text-slate-700'
            }`}
          >
            {c.icon ? `${c.icon} ` : ''}
            {c.name}
          </button>
        ))}
      </div>

      <div className={`mt-3 grid gap-2 sm:grid-cols-2 ${loading ? 'opacity-60' : ''}`}>
        {items.map((p) => (
          <ServicePartnerCard key={p.id} partner={p} categories={categories} compact />
        ))}
        {items.length === 0 && !loading ? (
          <p className="text-sm text-slate-500">Chưa có đối tác cho nhu cầu này tại khu vực.</p>
        ) : null}
      </div>

      {total > items.length ? (
        <Link href={directoryHref} className="mt-3 inline-block text-sm font-semibold text-teal-700 hover:underline">
          Xem tất cả {total} đối tác →
        </Link>
      ) : null}
    </section>
  );
}
