import {
  getAdminSupportContactsAction,
  getAdminSupportContactTypesAction,
} from '@/app/actions/support-contacts.actions';
import { AdminSupportContacts } from '@/components/admin/AdminSupportContacts';
import { NotificationBanner } from '@/components/ui/NotificationToast';
import { CAN_THO_WARDS_NEW_SORTED } from '@/lib/can-tho-admin-units';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

type SearchParams = {
  q?: string;
  type?: string;
  ward?: string;
  active?: string;
  page?: string;
};

export default async function AdminSupportContactsPage({ searchParams }: { searchParams: SearchParams }) {
  const filters = {
    q: searchParams.q?.trim() ?? '',
    typeId: Math.trunc(Number(searchParams.type)) || 0,
    wardId: Math.trunc(Number(searchParams.ward)) || 0,
    active: searchParams.active === 'true' || searchParams.active === 'false' ? searchParams.active : '',
    page: Math.max(1, Math.trunc(Number(searchParams.page)) || 1),
  };
  const [list, { types, error: typesError }] = await Promise.all([
    getAdminSupportContactsAction(filters),
    getAdminSupportContactTypesAction(),
  ]);
  const error = list.error ?? typesError;
  const pages = Math.max(1, Math.ceil(list.total / list.limit));

  const href = (p: Partial<typeof filters>) => {
    const f = { ...filters, ...p };
    const sp = new URLSearchParams();
    if (f.q) sp.set('q', f.q);
    if (f.typeId) sp.set('type', String(f.typeId));
    if (f.wardId) sp.set('ward', String(f.wardId));
    if (f.active) sp.set('active', f.active);
    if (f.page > 1) sp.set('page', String(f.page));
    const qs = sp.toString();
    return `/admin/support-contacts${qs ? `?${qs}` : ''}`;
  };

  return (
    <div className="space-y-4">
      <Link href="/admin/service-partners" className="text-sm font-semibold text-teal-700 hover:underline">
        ← Đối tác dịch vụ
      </Link>
      <div>
        <h1 className="text-xl font-semibold text-slate-900">🆘 Hỗ trợ / Cứu hộ</h1>
        <p className="mt-1 text-sm text-slate-500">
          Dịch vụ đặc biệt: danh bạ công an, cứu hộ, UBND, cơ quan nhà nước, chữa cháy, công chứng… do quản trị viên
          khởi tạo. Đơn vị đang bật hiển thị ngay tại trang <b>/dich-vu</b>, lọc theo xã / phường phụ trách.
        </p>
      </div>
      <NotificationBanner tone="error" message={error} />

      <form
        action="/admin/support-contacts"
        className="grid gap-2 rounded-2xl border border-slate-200 bg-white p-3 sm:grid-cols-[1fr_auto_auto_auto_auto]"
      >
        <input
          name="q"
          defaultValue={filters.q}
          placeholder="Tên đơn vị, người phụ trách, SĐT, địa chỉ…"
          className="h-9 rounded-lg border border-slate-300 px-3 text-sm focus:border-teal-600 focus:outline-none"
        />
        <select
          name="type"
          defaultValue={filters.typeId || ''}
          className="h-9 rounded-lg border border-slate-300 px-2 text-sm"
        >
          <option value="">Mọi loại đơn vị</option>
          {types.map((t) => (
            <option key={t.id} value={t.id}>
              {t.icon ? `${t.icon} ` : ''}
              {t.name}
            </option>
          ))}
        </select>
        <select
          name="ward"
          defaultValue={filters.wardId || ''}
          className="h-9 rounded-lg border border-slate-300 px-2 text-sm"
        >
          <option value="">Mọi xã / phường</option>
          {CAN_THO_WARDS_NEW_SORTED.map((w) => (
            <option key={w.id} value={w.id}>
              {w.fullName}
            </option>
          ))}
        </select>
        <select
          name="active"
          defaultValue={filters.active}
          className="h-9 rounded-lg border border-slate-300 px-2 text-sm"
        >
          <option value="">Bật & tắt</option>
          <option value="true">Đang bật</option>
          <option value="false">Đang tắt</option>
        </select>
        <button className="h-9 rounded-lg bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800">
          Lọc
        </button>
      </form>

      <AdminSupportContacts items={list.items} total={list.total} types={types} />

      {pages > 1 ? (
        <nav className="flex items-center justify-center gap-2 text-sm" aria-label="Phân trang">
          {filters.page > 1 ? (
            <Link
              href={href({ page: filters.page - 1 })}
              className="rounded-lg border border-slate-300 px-3 py-1.5 hover:bg-slate-50"
            >
              ← Trước
            </Link>
          ) : null}
          <span className="text-slate-600">
            Trang {filters.page}/{pages}
          </span>
          {filters.page < pages ? (
            <Link
              href={href({ page: filters.page + 1 })}
              className="rounded-lg border border-slate-300 px-3 py-1.5 hover:bg-slate-50"
            >
              Sau →
            </Link>
          ) : null}
        </nav>
      ) : null}
    </div>
  );
}
