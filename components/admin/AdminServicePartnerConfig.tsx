'use client';

import { saveServiceCategoryAction, saveServicePartnerPlanAction } from '@/app/actions/service-partners.actions';
import { NotificationBanner } from '@/components/ui/NotificationToast';
import type { ServiceCategory, ServicePartnerPlan } from '@/lib/service-partners';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

const cell = 'h-9 w-full rounded-lg border border-slate-300 px-2 text-sm focus:border-teal-600 focus:outline-none';

function CategoryRow({ row, onSave }: { row: ServiceCategory | null; onSave: (id: number | null, data: ServiceCategoryDraft) => void }) {
  const [d, setD] = useState<ServiceCategoryDraft>({
    code: row?.code ?? '',
    name: row?.name ?? '',
    icon: row?.icon ?? '',
    sortOrder: row?.sortOrder ?? 0,
    isActive: row?.isActive ?? true,
  });
  return (
    <tr>
      <td className="px-2 py-1.5"><input value={d.icon} maxLength={16} onChange={(e) => setD({ ...d, icon: e.target.value })} className={`${cell} w-16`} /></td>
      <td className="px-2 py-1.5"><input value={d.code} maxLength={40} onChange={(e) => setD({ ...d, code: e.target.value })} className={cell} placeholder="van_chuyen" /></td>
      <td className="px-2 py-1.5"><input value={d.name} maxLength={120} onChange={(e) => setD({ ...d, name: e.target.value })} className={cell} /></td>
      <td className="px-2 py-1.5"><input type="number" value={d.sortOrder} onChange={(e) => setD({ ...d, sortOrder: Number(e.target.value) })} className={`${cell} w-20`} /></td>
      <td className="px-2 py-1.5 text-center"><input type="checkbox" checked={d.isActive} onChange={(e) => setD({ ...d, isActive: e.target.checked })} className="accent-teal-700" /></td>
      <td className="px-2 py-1.5 text-right">
        <button type="button" onClick={() => onSave(row?.id ?? null, d)} className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white">
          {row ? 'Lưu' : 'Thêm'}
        </button>
      </td>
    </tr>
  );
}

function PlanRow({ row, onSave }: { row: ServicePartnerPlan | null; onSave: (id: number | null, data: PlanDraft) => void }) {
  const [d, setD] = useState<PlanDraft>({
    name: row?.name ?? '',
    months: row?.months ?? 1,
    priceLand: row?.priceLand ?? 0,
    sortOrder: row?.sortOrder ?? 0,
    isActive: row?.isActive ?? false,
  });
  return (
    <tr>
      <td className="px-2 py-1.5"><input value={d.name} maxLength={120} onChange={(e) => setD({ ...d, name: e.target.value })} className={cell} /></td>
      <td className="px-2 py-1.5">
        <select value={d.months} onChange={(e) => setD({ ...d, months: Number(e.target.value) })} className={cell}>
          {[1, 3, 6].map((m) => (
            <option key={m} value={m}>{m} tháng</option>
          ))}
        </select>
      </td>
      <td className="px-2 py-1.5"><input type="number" min={0} value={d.priceLand} onChange={(e) => setD({ ...d, priceLand: Number(e.target.value) })} className={cell} /></td>
      <td className="px-2 py-1.5"><input type="number" value={d.sortOrder} onChange={(e) => setD({ ...d, sortOrder: Number(e.target.value) })} className={`${cell} w-20`} /></td>
      <td className="px-2 py-1.5 text-center"><input type="checkbox" checked={d.isActive} onChange={(e) => setD({ ...d, isActive: e.target.checked })} className="accent-teal-700" /></td>
      <td className="px-2 py-1.5 text-right">
        <button type="button" onClick={() => onSave(row?.id ?? null, d)} className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white">
          {row ? 'Lưu' : 'Thêm'}
        </button>
      </td>
    </tr>
  );
}

type ServiceCategoryDraft = { code: string; name: string; icon: string; sortOrder: number; isActive: boolean };
type PlanDraft = { name: string; months: number; priceLand: number; sortOrder: number; isActive: boolean };

export function AdminServicePartnerConfig({ categories, plans }: { categories: ServiceCategory[]; plans: ServicePartnerPlan[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [newKey, setNewKey] = useState(0);
  const [, start] = useTransition();

  const run = (fn: () => Promise<{ ok: boolean; error: string | null }>, isNew: boolean) => {
    setError(null);
    setMessage(null);
    start(async () => {
      const r = await fn();
      if (!r.ok) setError(r.error);
      else {
        setMessage('Đã lưu.');
        if (isNew) setNewKey((k) => k + 1);
        router.refresh();
      }
    });
  };

  return (
    <div className="space-y-5">
      <NotificationBanner tone="error" message={error} />
      <NotificationBanner tone="success" message={message} />

      <section className="space-y-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-slate-900">Gói phí duy trì (trả bằng LAND)</h2>
        <p className="text-xs text-slate-500">
          Chỉ gói đang bật mới hiện cho đối tác. Mua thêm sẽ cộng tiếp vào hạn còn lại (1 tháng = 30 ngày).
        </p>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="px-2 py-1">Tên gói</th>
                <th className="px-2 py-1">Thời hạn</th>
                <th className="px-2 py-1">Giá (LAND)</th>
                <th className="px-2 py-1">Thứ tự</th>
                <th className="px-2 py-1">Bật bán</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {plans.map((p) => (
                <PlanRow key={`${p.id}-${p.priceLand}-${p.isActive}`} row={p} onSave={(id, d) => run(() => saveServicePartnerPlanAction(id, d), false)} />
              ))}
              <PlanRow key={`new-plan-${newKey}`} row={null} onSave={(id, d) => run(() => saveServicePartnerPlanAction(id, d), true)} />
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-slate-900">Loại dịch vụ</h2>
        <p className="text-xs text-slate-500">Tắt một loại sẽ ẩn nó khỏi lựa chọn mới; đối tác đã chọn vẫn giữ.</p>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="px-2 py-1">Biểu tượng</th>
                <th className="px-2 py-1">Mã</th>
                <th className="px-2 py-1">Tên hiển thị</th>
                <th className="px-2 py-1">Thứ tự</th>
                <th className="px-2 py-1">Bật</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {categories.map((c) => (
                <CategoryRow key={`${c.id}-${c.name}-${c.isActive}`} row={c} onSave={(id, d) => run(() => saveServiceCategoryAction(id, d), false)} />
              ))}
              <CategoryRow key={`new-cat-${newKey}`} row={null} onSave={(id, d) => run(() => saveServiceCategoryAction(id, d), true)} />
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
