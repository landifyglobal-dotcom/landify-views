'use client';

import {
  deleteSupportContactAction,
  saveSupportContactAction,
  saveSupportContactTypeAction,
} from '@/app/actions/support-contacts.actions';
import { WardMultiSelect } from '@/components/service-partners/WardMultiSelect';
import { NotificationBanner } from '@/components/ui/NotificationToast';
import { formatDate } from '@/lib/service-partners';
import {
  emptySupportContactInput,
  formatSupportPhone,
  supportAreaLabel,
  supportContactToInput,
  supportHoursLabel,
  supportTypeLabel,
  SUPPORT_CONTACT_WARDS_MAX,
  type AdminSupportContact,
  type SupportContactInput,
  type SupportContactType,
} from '@/lib/support-contacts';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';

const input =
  'h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15';
const label = 'mb-1 block text-xs font-semibold text-slate-600';

type Editing = { id: number | null; data: SupportContactInput } | null;

export function AdminSupportContacts({
  items,
  total,
  types,
}: {
  items: AdminSupportContact[];
  total: number;
  types: SupportContactType[];
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<Editing>(null);
  const [typesOpen, setTypesOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const firstType = types.find((t) => t.isActive)?.id ?? 0;

  const run = (fn: () => Promise<{ ok: boolean; error: string | null }>, done: string, after?: () => void) => {
    setError(null);
    setMessage(null);
    start(async () => {
      const r = await fn();
      if (!r.ok) {
        setError(r.error);
        return;
      }
      setMessage(done);
      after?.();
      router.refresh();
    });
  };

  const save = () => {
    if (!editing) return;
    run(
      () => saveSupportContactAction(editing.id, editing.data),
      editing.id ? 'Đã cập nhật đơn vị.' : 'Đã khởi tạo đơn vị.',
      () => setEditing(null),
    );
  };

  const remove = (c: AdminSupportContact) => {
    if (!window.confirm(`Xoá "${c.name}" khỏi danh bạ Hỗ trợ / Cứu hộ?`)) return;
    run(() => deleteSupportContactAction(c.id), 'Đã xoá đơn vị.');
  };

  const toggleActive = (c: AdminSupportContact) =>
    run(
      () =>
        saveSupportContactAction(c.id, {
          ...supportContactToInput(c),
          isActive: !c.isActive,
        }),
      c.isActive ? 'Đã tắt hiển thị.' : 'Đã bật hiển thị.',
    );

  return (
    <div className="space-y-4">
      <NotificationBanner tone="error" message={error} />
      <NotificationBanner tone="success" message={message} />

      {editing ? (
        <ContactForm
          value={editing}
          types={types}
          pending={pending}
          onChange={(data) => setEditing({ ...editing, data })}
          onCancel={() => setEditing(null)}
          onSave={save}
          onManageTypes={() => setTypesOpen(true)}
        />
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-slate-600">
            <b className="text-slate-900">{total.toLocaleString('vi-VN')}</b> đơn vị
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setTypesOpen(true)}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              🏷️ Phân loại đơn vị ({types.length})
            </button>
            <button
              type="button"
              disabled={!firstType}
              onClick={() =>
                setEditing({
                  id: null,
                  data: emptySupportContactInput(firstType),
                })
              }
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-rose-600 px-4 text-sm font-bold text-white shadow-sm hover:bg-rose-700 disabled:opacity-50"
            >
              + Khởi tạo đơn vị hỗ trợ
            </button>
          </div>
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr>
              <th className="px-3 py-2">Đơn vị</th>
              <th className="px-3 py-2">Liên hệ</th>
              <th className="px-3 py-2">Thời gian</th>
              <th className="px-3 py-2">Khu vực</th>
              <th className="px-3 py-2">Trạng thái</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((c) => (
              <tr key={c.id} className={c.isActive ? '' : 'bg-slate-50/70 text-slate-500'}>
                <td className="px-3 py-2.5 align-top">
                  <p className="font-semibold text-slate-900">{c.name}</p>
                  <p className="text-xs text-slate-500">{supportTypeLabel(types, c.typeId)}</p>
                  {c.address ? <p className="mt-0.5 text-xs text-slate-500">{c.address}</p> : null}
                </td>
                <td className="px-3 py-2.5 align-top">
                  {c.contactName ? <p className="text-slate-800">{c.contactName}</p> : null}
                  <p className="font-semibold text-slate-900">{formatSupportPhone(c.phone)}</p>
                  {c.phoneAlt ? <p className="text-xs text-slate-500">DP: {formatSupportPhone(c.phoneAlt)}</p> : null}
                </td>
                <td className="px-3 py-2.5 align-top text-xs">{supportHoursLabel(c) ?? '—'}</td>
                <td className="max-w-[220px] px-3 py-2.5 align-top text-xs">{supportAreaLabel(c, 2)}</td>
                <td className="px-3 py-2.5 align-top">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      c.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {c.isActive ? 'Đang bật' : 'Đang tắt'}
                  </span>
                  <p className="mt-1 text-[11px] text-slate-400">Sửa {formatDate(c.updatedAt)}</p>
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 text-right align-top">
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setEditing({ id: c.id, data: supportContactToInput(c) })}
                      className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Sửa
                    </button>
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => toggleActive(c)}
                      className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      {c.isActive ? 'Tắt' : 'Bật'}
                    </button>
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => remove(c)}
                      className="rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                    >
                      Xoá
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {items.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-3 py-10 text-center text-sm text-slate-500">
                  Chưa có đơn vị nào. Bấm “Khởi tạo đơn vị hỗ trợ” để thêm.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      {typesOpen ? <TypesModal types={types} onClose={() => setTypesOpen(false)} /> : null}
    </div>
  );
}

function ContactForm({
  value,
  types,
  pending,
  onChange,
  onCancel,
  onSave,
  onManageTypes,
}: {
  value: NonNullable<Editing>;
  types: SupportContactType[];
  pending: boolean;
  onChange: (d: SupportContactInput) => void;
  onCancel: () => void;
  onSave: () => void;
  onManageTypes: () => void;
}) {
  const d = value.data;
  const set = <K extends keyof SupportContactInput>(k: K, v: SupportContactInput[K]) => onChange({ ...d, [k]: v });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave();
      }}
      className="space-y-5 rounded-2xl border border-rose-200 bg-white p-5 shadow-sm"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-bold text-slate-900">
          {value.id ? 'Sửa đơn vị hỗ trợ' : 'Khởi tạo đơn vị Hỗ trợ / Cứu hộ'}
        </h2>
        <button type="button" onClick={onCancel} className="text-sm font-semibold text-slate-500 hover:text-slate-800">
          Đóng ✕
        </button>
      </div>

      {/* Phân loại */}
      <div role="group" aria-labelledby="support-type-legend">
        <div className="mb-1 flex items-center justify-between gap-2">
          <span id="support-type-legend" className="text-xs font-semibold text-slate-600">
            Phân loại đơn vị *
          </span>
          <button type="button" onClick={onManageTypes} className="text-xs font-semibold text-teal-700 hover:underline">
            + Thêm / sửa phân loại
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {types
            .filter((t) => t.isActive || t.id === d.typeId)
            .map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => set('typeId', t.id)}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  d.typeId === t.id
                    ? t.isEmergency
                      ? 'border-rose-600 bg-rose-50 text-rose-800'
                      : 'border-teal-600 bg-teal-50 text-teal-900'
                    : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {t.icon ? `${t.icon} ` : ''}
                {t.name}
              </button>
            ))}
        </div>
      </div>

      {/* Thông tin liên hệ */}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="sm:col-span-2">
          <span className={label}>Tên đơn vị *</span>
          <input
            required
            minLength={3}
            maxLength={200}
            value={d.name}
            onChange={(e) => set('name', e.target.value)}
            placeholder="VD: Công an phường Ninh Kiều"
            className={input}
          />
        </label>
        <label>
          <span className={label}>Họ tên người phụ trách / trực ban</span>
          <input
            maxLength={120}
            value={d.contactName}
            onChange={(e) => set('contactName', e.target.value)}
            placeholder="VD: Đại uý Nguyễn Văn A"
            className={input}
          />
        </label>
        <label>
          <span className={label}>Email</span>
          <input
            type="email"
            maxLength={160}
            value={d.email}
            onChange={(e) => set('email', e.target.value)}
            className={input}
          />
        </label>
        <label>
          <span className={label}>Số điện thoại *</span>
          <input
            required
            inputMode="tel"
            maxLength={30}
            value={d.phone}
            onChange={(e) => set('phone', e.target.value)}
            placeholder="0292 3820 113 hoặc 113"
            className={input}
          />
        </label>
        <label>
          <span className={label}>Số dự phòng / đường dây nóng</span>
          <input
            inputMode="tel"
            maxLength={30}
            value={d.phoneAlt}
            onChange={(e) => set('phoneAlt', e.target.value)}
            className={input}
          />
        </label>
        <label className="sm:col-span-2">
          <span className={label}>Địa chỉ trụ sở</span>
          <input
            maxLength={300}
            value={d.address}
            onChange={(e) => set('address', e.target.value)}
            placeholder="Số nhà, đường, xã / phường"
            className={input}
          />
        </label>
      </div>

      {/* Thời gian */}
      <div className="grid gap-3 sm:grid-cols-[auto_1fr] sm:items-end">
        <label className="flex h-10 items-center gap-2 rounded-lg border border-slate-300 px-3 text-sm font-semibold text-slate-700">
          <input
            type="checkbox"
            checked={d.is24h}
            onChange={(e) => set('is24h', e.target.checked)}
            className="accent-rose-600"
          />
          Trực 24/7
        </label>
        <label>
          <span className={label}>Thời gian làm việc</span>
          <input
            disabled={d.is24h}
            maxLength={200}
            value={d.is24h ? '' : d.workingHours}
            onChange={(e) => set('workingHours', e.target.value)}
            placeholder="VD: Thứ 2 – Thứ 6: 7:00 – 11:30, 13:30 – 17:00"
            className={`${input} disabled:bg-slate-100`}
          />
        </label>
      </div>

      {/* Khu vực */}
      <fieldset className="space-y-2">
        <legend className={label}>Khu vực phụ trách *</legend>
        <label className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700">
          <input
            type="checkbox"
            checked={d.cityWide}
            onChange={(e) => set('cityWide', e.target.checked)}
            className="accent-teal-700"
          />
          Toàn TP. Cần Thơ (hiện ở mọi xã / phường)
        </label>
        {!d.cityWide ? (
          <WardMultiSelect value={d.wardIds} onChange={(ids) => set('wardIds', ids)} max={SUPPORT_CONTACT_WARDS_MAX} />
        ) : null}
      </fieldset>

      {/* Vị trí & ghi chú */}
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_120px]">
        <label>
          <span className={label}>Vĩ độ (lat)</span>
          <input
            inputMode="decimal"
            value={d.lat}
            onChange={(e) => set('lat', e.target.value)}
            placeholder="10.0341"
            className={input}
          />
        </label>
        <label>
          <span className={label}>Kinh độ (lng)</span>
          <input
            inputMode="decimal"
            value={d.lng}
            onChange={(e) => set('lng', e.target.value)}
            placeholder="105.7880"
            className={input}
          />
        </label>
        <label>
          <span className={label}>Thứ tự</span>
          <input
            type="number"
            value={d.sortOrder}
            onChange={(e) => set('sortOrder', Number(e.target.value))}
            className={input}
          />
        </label>
        <label className="sm:col-span-3">
          <span className={label}>Ghi chú (hiển thị công khai)</span>
          <textarea
            maxLength={1000}
            rows={2}
            value={d.note}
            onChange={(e) => set('note', e.target.value)}
            placeholder="VD: Tiếp nhận trình báo mất trộm, tạm trú tạm vắng…"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
          />
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <label className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700">
          <input
            type="checkbox"
            checked={d.isActive}
            onChange={(e) => set('isActive', e.target.checked)}
            className="accent-teal-700"
          />
          Hiển thị công khai
        </label>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="h-10 rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700"
          >
            Huỷ
          </button>
          <button
            type="submit"
            disabled={pending}
            className="h-10 rounded-xl bg-rose-600 px-5 text-sm font-bold text-white hover:bg-rose-700 disabled:opacity-60"
          >
            {pending ? 'Đang lưu…' : value.id ? 'Lưu thay đổi' : 'Khởi tạo'}
          </button>
        </div>
      </div>
    </form>
  );
}

type TypeDraft = {
  code: string;
  name: string;
  icon: string;
  isEmergency: boolean;
  sortOrder: number;
  isActive: boolean;
};

const EMPTY_TYPE: TypeDraft = { code: '', name: '', icon: '', isEmergency: false, sortOrder: 0, isActive: true };

/** Tên → mã gợi ý: "Phòng công chứng" → "phong_cong_chung" */
function codeFromName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
}

function typeToDraft(t: SupportContactType): TypeDraft {
  return {
    code: t.code,
    name: t.name,
    icon: t.icon ?? '',
    isEmergency: t.isEmergency,
    sortOrder: t.sortOrder,
    isActive: t.isActive,
  };
}

/** Modal tạo & quản lý phân loại đơn vị (công an, cứu hộ, UBND, công chứng…) */
function TypesModal({ types, onClose }: { types: SupportContactType[]; onClose: () => void }) {
  const router = useRouter();
  const [editId, setEditId] = useState<number | null>(null);
  const [draft, setDraft] = useState<TypeDraft>(EMPTY_TYPE);
  /** Người dùng đã tự sửa mã → thôi tự sinh từ tên */
  const [codeTouched, setCodeTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const resetForm = () => {
    setEditId(null);
    setDraft(EMPTY_TYPE);
    setCodeTouched(false);
  };

  const startEdit = (t: SupportContactType) => {
    setEditId(t.id);
    setDraft(typeToDraft(t));
    setCodeTouched(true);
    setError(null);
    setMessage(null);
  };

  const submit = (id: number | null, d: TypeDraft, done: string, after?: () => void) => {
    setError(null);
    setMessage(null);
    start(async () => {
      const r = await saveSupportContactTypeAction(id, d);
      if (!r.ok) {
        setError(r.error);
        return;
      }
      setMessage(done);
      after?.();
      router.refresh();
    });
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submit(editId, draft, editId ? `Đã lưu “${draft.name}”.` : `Đã thêm “${draft.name}”.`, resetForm);
  };

  const field =
    'h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15';

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-2 text-left sm:p-4">
      <button type="button" aria-label="Đóng" className="absolute inset-0 bg-slate-900/60" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="support-types-title"
        className="relative z-10 flex max-h-[calc(100dvh-1rem)] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-slate-50 shadow-2xl sm:max-h-[calc(100dvh-2rem)]"
      >
        <div className="flex items-start gap-3 border-b border-slate-200 bg-white px-5 py-3">
          <div className="min-w-0 flex-1">
            <h2 id="support-types-title" className="text-base font-bold text-slate-900">
              Phân loại đơn vị ({types.length})
            </h2>
            <p className="text-xs text-slate-500">
              Công an, đội cứu hộ, UBND, sở / phòng, chữa cháy, công chứng… Loại “Khẩn cấp” hiển thị nổi bật và xếp
              trước.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-sm font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <NotificationBanner tone="error" message={error} />
          <NotificationBanner tone="success" message={message} />

          {/* Form thêm / sửa */}
          <form
            onSubmit={onSubmit}
            className={`space-y-3 rounded-2xl border bg-white p-4 ${editId ? 'border-teal-300' : 'border-slate-200'}`}
          >
            <p className="text-sm font-bold text-slate-900">
              {editId ? `Sửa phân loại: ${types.find((t) => t.id === editId)?.name ?? ''}` : 'Thêm phân loại mới'}
            </p>
            <div className="grid gap-3 sm:grid-cols-[88px_1fr_1fr]">
              <label>
                <span className={label}>Biểu tượng</span>
                <input
                  value={draft.icon}
                  maxLength={16}
                  onChange={(e) => setDraft({ ...draft, icon: e.target.value })}
                  placeholder="👮"
                  className={`${field} text-center text-lg`}
                />
              </label>
              <label>
                <span className={label}>Tên hiển thị *</span>
                <input
                  required
                  minLength={2}
                  maxLength={120}
                  value={draft.name}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      name: e.target.value,
                      code: codeTouched ? draft.code : codeFromName(e.target.value),
                    })
                  }
                  placeholder="VD: Phòng công chứng"
                  className={field}
                />
              </label>
              <label>
                <span className={label}>Mã (a-z, 0-9, _) *</span>
                <input
                  required
                  pattern="[a-z0-9_]{2,40}"
                  maxLength={40}
                  value={draft.code}
                  onChange={(e) => {
                    setCodeTouched(true);
                    setDraft({ ...draft, code: e.target.value.toLowerCase() });
                  }}
                  placeholder="phong_cong_chung"
                  className={`${field} font-mono`}
                />
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <label className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={draft.isEmergency}
                  onChange={(e) => setDraft({ ...draft, isEmergency: e.target.checked })}
                  className="accent-rose-600"
                />
                Khẩn cấp
              </label>
              <label className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={draft.isActive}
                  onChange={(e) => setDraft({ ...draft, isActive: e.target.checked })}
                  className="accent-teal-700"
                />
                Đang bật
              </label>
              <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                Thứ tự
                <input
                  type="number"
                  value={draft.sortOrder}
                  onChange={(e) => setDraft({ ...draft, sortOrder: Number(e.target.value) })}
                  className="h-9 w-20 rounded-lg border border-slate-300 px-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </label>
              <div className="ml-auto flex gap-2">
                {editId ? (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="h-9 rounded-lg border border-slate-300 px-3 text-sm font-semibold text-slate-700"
                  >
                    Huỷ sửa
                  </button>
                ) : null}
                <button
                  type="submit"
                  disabled={pending}
                  className="h-9 rounded-lg bg-teal-700 px-4 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {pending ? 'Đang lưu…' : editId ? 'Lưu' : '+ Thêm'}
                </button>
              </div>
            </div>
          </form>

          {/* Danh sách */}
          <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
            {types.map((t) => (
              <li
                key={t.id}
                className={`flex items-center gap-3 px-4 py-2.5 ${editId === t.id ? 'bg-teal-50/60' : ''} ${
                  t.isActive ? '' : 'opacity-60'
                }`}
              >
                <span
                  className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-lg ${
                    t.isEmergency ? 'bg-rose-50' : 'bg-slate-100'
                  }`}
                  aria-hidden
                >
                  {t.icon || '☎️'}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-slate-900">
                    {t.name}
                    {t.isEmergency ? (
                      <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                        Khẩn cấp
                      </span>
                    ) : null}
                    {!t.isActive ? (
                      <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                        Đang tắt
                      </span>
                    ) : null}
                  </p>
                  <p className="font-mono text-[11px] text-slate-400">
                    {t.code} · thứ tự {t.sortOrder}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => startEdit(t)}
                  className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Sửa
                </button>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    submit(
                      t.id,
                      { ...typeToDraft(t), isActive: !t.isActive },
                      t.isActive ? `Đã tắt “${t.name}”.` : `Đã bật “${t.name}”.`,
                    )
                  }
                  className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  {t.isActive ? 'Tắt' : 'Bật'}
                </button>
              </li>
            ))}
            {types.length === 0 ? (
              <li className="px-4 py-8 text-center text-sm text-slate-500">Chưa có phân loại nào.</li>
            ) : null}
          </ul>
          <p className="text-xs text-slate-500">
            Tắt một phân loại sẽ ẩn mọi đơn vị thuộc loại đó khỏi trang công khai; đơn vị vẫn được giữ lại.
          </p>
        </div>
      </div>
    </div>
  );
}
