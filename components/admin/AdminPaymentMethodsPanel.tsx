'use client';

import {
  createPaymentMethodAction,
  deletePaymentMethodAction,
  setPaymentMethodActiveAction,
  updatePaymentMethodAction,
} from '@/app/actions/admin-payment-methods.actions';
import { NotificationBanner, ToastNotification } from '@/components/ui/NotificationToast';
import { uploadAdminImage } from '@/lib/admin-image-upload';
import { cn } from '@/lib/cn';
import {
  BANK_PRESETS,
  EMPTY_PAYMENT_METHOD_INPUT,
  toPaymentMethodInput,
  type PaymentMethod,
  type PaymentMethodInput,
} from '@/lib/payment-methods';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState, useTransition } from 'react';

const inputClass =
  'h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-100 disabled:bg-slate-50';
const labelClass = 'block space-y-1.5 text-sm';
const labelTextClass = 'font-medium text-slate-700';

type Mode = { kind: 'create' } | { kind: 'edit'; id: number };

function toUpperNoAccent(value: string) {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function formatDateTime(value: string | null) {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('vi-VN');
}

function BankIcon({ url, code, size = 'md' }: { url: string | null; code: string; size?: 'sm' | 'md' }) {
  const box = size === 'sm' ? 'h-9 w-9 text-[10px]' : 'h-12 w-12 text-xs';
  if (url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt={code}
        className={cn(box, 'shrink-0 rounded-lg border border-slate-200 bg-white object-contain p-1')}
      />
    );
  }
  return (
    <span
      className={cn(
        box,
        'inline-flex shrink-0 items-center justify-center rounded-lg bg-teal-50 font-bold text-teal-800',
      )}
    >
      {(code || '?').slice(0, 4)}
    </span>
  );
}

function IconField({
  value,
  onChange,
  disabled,
}: {
  value: string | null;
  onChange: (url: string | null) => void;
  disabled?: boolean;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  // Upload nội bộ (ADMIN): không giới hạn dung lượng — qua /api/admin/uploads
  const [progress, setProgress] = useState<number | null>(null);
  const uploading = progress != null;
  const [error, setError] = useState<string | null>(null);

  const onPick = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setProgress(0);
    const result = await uploadAdminImage('payment-icons', file, setProgress);
    setProgress(null);
    if (result.error || !result.url) {
      setError(result.error || 'Upload thất bại.');
      return;
    }
    onChange(result.url);
  };

  return (
    <div className="space-y-1.5 text-sm">
      <span className={labelTextClass}>Icon / logo</span>
      <div className="flex items-start gap-3">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-dashed border-slate-300 bg-slate-50">
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value} alt="Icon" className="h-full w-full object-contain p-1" />
          ) : (
            <span className="text-[10px] text-slate-400">Chưa có</span>
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <input
            value={value ?? ''}
            onChange={(e) => onChange(e.target.value.trim() ? e.target.value : null)}
            placeholder="https://… hoặc /uploads/…"
            className={inputClass}
            disabled={disabled}
          />
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                onPick(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              disabled={disabled || uploading}
              onClick={() => fileRef.current?.click()}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {uploading ? `Đang tải… ${progress}%` : 'Tải ảnh lên'}
            </button>
            {value ? (
              <button
                type="button"
                disabled={disabled || uploading}
                onClick={() => onChange(null)}
                className="rounded-lg px-2 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
              >
                Gỡ ảnh
              </button>
            ) : null}
            <span className="text-xs text-slate-500">png, jpg, webp · nên dùng ảnh vuông</span>
          </div>
          {error ? <p className="text-xs text-rose-700">{error}</p> : null}
        </div>
      </div>
    </div>
  );
}

export function AdminPaymentMethodsPanel({
  items,
  forbidden,
  loadError,
}: {
  items: PaymentMethod[];
  forbidden: boolean;
  loadError: string | null;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(() =>
    items[0] ? { kind: 'edit', id: items[0].id } : { kind: 'create' },
  );
  const [draft, setDraft] = useState<PaymentMethodInput>(() =>
    items[0] ? toPaymentMethodInput(items[0]) : EMPTY_PAYMENT_METHOD_INPUT,
  );
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  /** Bản ghi vừa lưu — dùng tạm cho tới khi router.refresh() trả danh sách mới */
  const [lastSaved, setLastSaved] = useState<PaymentMethod | null>(null);

  const selected =
    mode.kind === 'edit'
      ? items.find((i) => i.id === mode.id) ?? (lastSaved?.id === mode.id ? lastSaved : null)
      : null;
  const baseline = useMemo(
    () => (selected ? toPaymentMethodInput(selected) : EMPTY_PAYMENT_METHOD_INPUT),
    [selected],
  );
  const dirty = JSON.stringify(draft) !== JSON.stringify(baseline);

  // Mục đang sửa bị xoá ở nơi khác → về mục đầu / form thêm mới
  useEffect(() => {
    if (mode.kind === 'edit' && !selected) {
      const first = items[0];
      setMode(first ? { kind: 'edit', id: first.id } : { kind: 'create' });
      setDraft(first ? toPaymentMethodInput(first) : EMPTY_PAYMENT_METHOD_INPUT);
    }
  }, [items, mode, selected]);

  const activeCount = items.filter((i) => i.isActive).length;
  const disabled = forbidden || pending;

  const set = <K extends keyof PaymentMethodInput>(key: K, value: PaymentMethodInput[K]) =>
    setDraft((prev) => ({ ...prev, [key]: value }));

  const confirmDiscard = () => !dirty || confirm('Bỏ các thay đổi chưa lưu?');

  const selectItem = (item: PaymentMethod) => {
    if (mode.kind === 'edit' && mode.id === item.id) return;
    if (!confirmDiscard()) return;
    setMode({ kind: 'edit', id: item.id });
    setDraft(toPaymentMethodInput(item));
    setError(null);
  };

  const startCreate = () => {
    if (!confirmDiscard()) return;
    setMode({ kind: 'create' });
    setDraft(EMPTY_PAYMENT_METHOD_INPUT);
    setError(null);
  };

  const applyPreset = (code: string) => {
    const preset = BANK_PRESETS.find((p) => p.code === code);
    if (!preset) return;
    setDraft((prev) => ({ ...prev, code: preset.code, name: preset.name }));
  };

  const save = () => {
    setError(null);
    startTransition(async () => {
      const result =
        mode.kind === 'edit'
          ? await updatePaymentMethodAction(mode.id, draft)
          : await createPaymentMethodAction(draft);
      if (result.error) {
        setError(result.error);
        return;
      }
      setToast(result.message);
      if (result.item) {
        setLastSaved(result.item);
        setMode({ kind: 'edit', id: result.item.id });
        setDraft(toPaymentMethodInput(result.item));
      }
      router.refresh();
    });
  };

  const toggleActive = (item: PaymentMethod) => {
    setError(null);
    startTransition(async () => {
      const result = await setPaymentMethodActiveAction(item.id, !item.isActive);
      if (result.error) {
        setError(result.error);
        return;
      }
      setToast(result.message);
      // Đồng bộ trạng thái vào form nếu đang sửa đúng mục này (giữ các thay đổi khác)
      const saved = result.item;
      if (saved && mode.kind === 'edit' && mode.id === item.id) {
        setDraft((prev) => ({ ...prev, isActive: saved.isActive }));
      }
      router.refresh();
    });
  };

  const remove = () => {
    if (!selected) return;
    if (!confirm(`Xoá tài khoản ${selected.code} – ${selected.accountNumber}?`)) return;
    setError(null);
    startTransition(async () => {
      const result = await deletePaymentMethodAction(selected.id);
      if (result.error) {
        setError(result.error);
        return;
      }
      setToast(result.message);
      const next = items.find((i) => i.id !== selected.id);
      setMode(next ? { kind: 'edit', id: next.id } : { kind: 'create' });
      setDraft(next ? toPaymentMethodInput(next) : EMPTY_PAYMENT_METHOD_INPUT);
      router.refresh();
    });
  };

  return (
    <div className="flex h-full min-h-[calc(100vh-7rem)] flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Cấu hình thanh toán</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Tài khoản nhận tiền hiển thị cho người dùng khi chuyển khoản · đồng bộ API Nest
          </p>
        </div>
        <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600">
          <span>
            <strong className="text-slate-900">{items.length}</strong> tài khoản
          </span>
          <span className="text-slate-300">|</span>
          <span>
            <strong className="text-slate-900">{activeCount}</strong> đang bật
          </span>
        </div>
      </header>

      {forbidden ? (
        <NotificationBanner
          tone="error"
          message="Chỉ tài khoản ADMIN được xem và sửa cấu hình thanh toán."
        />
      ) : (
        <NotificationBanner tone="error" message={error || loadError} />
      )}
      {!forbidden && items.length > 0 && activeCount === 0 ? (
        <NotificationBanner
          tone="error"
          message="Chưa có tài khoản nào đang bật — người dùng sẽ không thấy thông tin chuyển khoản."
        />
      ) : null}
      <ToastNotification message={toast} tone="success" title="Cấu hình thanh toán" />

      <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[280px_minmax(0,1fr)] xl:grid-cols-[300px_minmax(0,1fr)]">
        <aside className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-3 py-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Danh sách
            </span>
            <button
              type="button"
              onClick={startCreate}
              disabled={disabled}
              className="rounded-lg bg-teal-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              + Thêm
            </button>
          </div>
          <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto p-2">
            {mode.kind === 'create' ? (
              <li className="rounded-lg border border-dashed border-teal-400 bg-teal-50 px-3 py-2.5 text-sm font-medium text-teal-800">
                Tài khoản mới (chưa lưu)
              </li>
            ) : null}
            {items.length === 0 && mode.kind !== 'create' ? (
              <li className="px-2 py-6 text-center text-sm text-slate-500">
                Chưa có tài khoản nhận thanh toán.
              </li>
            ) : null}
            {items.map((item) => {
              const active = mode.kind === 'edit' && mode.id === item.id;
              return (
                <li key={item.id}>
                  <div
                    className={cn(
                      'rounded-lg border transition',
                      active ? 'border-teal-600 bg-teal-50' : 'border-transparent hover:bg-slate-50',
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => selectItem(item)}
                      className="flex w-full items-center gap-3 px-3 pt-2.5 text-left"
                    >
                      <BankIcon url={item.iconUrl} code={item.code} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-slate-900">
                          {item.code}
                        </span>
                        <span className="block truncate font-mono text-xs text-slate-600">
                          {item.accountNumber}
                        </span>
                        <span className="block truncate text-xs text-slate-500">
                          {item.accountName}
                        </span>
                      </span>
                    </button>
                    <div className="px-3 pb-2 pt-1.5">
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => toggleActive(item)}
                        className={cn(
                          'rounded-full px-2 py-0.5 text-[11px] font-semibold disabled:opacity-50',
                          item.isActive
                            ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            : 'bg-slate-100 text-slate-500 hover:bg-slate-200',
                        )}
                        title={item.isActive ? 'Bấm để tắt' : 'Bấm để bật'}
                      >
                        {item.isActive ? '● Đang bật' : '○ Đang tắt'}
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </aside>

        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  {mode.kind === 'create'
                    ? 'Thêm tài khoản nhận thanh toán'
                    : `Sửa ${selected?.code ?? ''}`}
                </h2>
                {selected ? (
                  <p className="mt-0.5 text-xs text-slate-500">
                    Tạo lúc {formatDateTime(selected.createdAt)}
                    {selected.createdBy ? ` · bởi tài khoản #${selected.createdBy}` : ''}
                  </p>
                ) : null}
              </div>
              <select
                value=""
                disabled={disabled}
                onChange={(e) => applyPreset(e.target.value)}
                className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-xs text-slate-700"
                aria-label="Điền nhanh theo ngân hàng"
              >
                <option value="">Điền nhanh theo ngân hàng…</option>
                {BANK_PRESETS.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.code} — {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-[180px_minmax(0,1fr)]">
              <label className={labelClass}>
                <span className={labelTextClass}>
                  Tên viết tắt <span className="text-rose-600">*</span>
                </span>
                <input
                  value={draft.code}
                  required
                  maxLength={32}
                  disabled={disabled}
                  onChange={(e) => set('code', e.target.value.toUpperCase())}
                  placeholder="VCB, MB, ICB…"
                  className={cn(inputClass, 'font-semibold uppercase')}
                />
              </label>
              <label className={labelClass}>
                <span className={labelTextClass}>
                  Tên ngân hàng / ví <span className="text-rose-600">*</span>
                </span>
                <input
                  value={draft.name}
                  required
                  maxLength={255}
                  disabled={disabled}
                  onChange={(e) => set('name', e.target.value)}
                  placeholder="Ngân hàng TMCP Ngoại thương Việt Nam"
                  className={inputClass}
                />
              </label>
              <label className={labelClass}>
                <span className={labelTextClass}>
                  Số tài khoản <span className="text-rose-600">*</span>
                </span>
                <input
                  value={draft.accountNumber}
                  required
                  maxLength={64}
                  disabled={disabled}
                  onChange={(e) => set('accountNumber', e.target.value.replace(/\s+/g, ''))}
                  placeholder="0071000123456"
                  className={cn(inputClass, 'font-mono')}
                />
              </label>
              <label className={labelClass}>
                <span className="flex items-center justify-between gap-2">
                  <span className={labelTextClass}>
                    Chủ tài khoản thụ hưởng <span className="text-rose-600">*</span>
                  </span>
                  <button
                    type="button"
                    disabled={disabled || !draft.accountName}
                    onClick={() => set('accountName', toUpperNoAccent(draft.accountName))}
                    className="text-[11px] font-semibold text-teal-700 hover:underline disabled:opacity-40"
                  >
                    IN HOA KHÔNG DẤU
                  </button>
                </span>
                <input
                  value={draft.accountName}
                  required
                  maxLength={255}
                  disabled={disabled}
                  onChange={(e) => set('accountName', e.target.value)}
                  placeholder="CONG TY TNHH LANDIFY"
                  className={inputClass}
                />
              </label>
            </div>

            <div className="mt-4">
              <IconField
                value={draft.iconUrl}
                onChange={(url) => set('iconUrl', url)}
                disabled={disabled}
              />
            </div>

            <label className="mt-4 inline-flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={draft.isActive}
                disabled={disabled}
                onChange={(e) => set('isActive', e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
              />
              Đang bật (hiển thị cho người dùng)
            </label>
          </section>

          <div className="sticky bottom-0 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white/95 p-3 shadow-sm backdrop-blur">
            <button
              type="submit"
              disabled={disabled || (mode.kind === 'edit' && !dirty)}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {pending ? 'Đang lưu…' : mode.kind === 'create' ? 'Thêm tài khoản' : 'Lưu thay đổi'}
            </button>
            <button
              type="button"
              disabled={disabled || !dirty}
              onClick={() => setDraft(baseline)}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Huỷ thay đổi
            </button>
            {dirty ? <span className="text-xs text-amber-700">Có thay đổi chưa lưu</span> : null}
            {mode.kind === 'edit' ? (
              <button
                type="button"
                disabled={disabled}
                onClick={remove}
                className="ml-auto rounded-lg border border-rose-300 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
              >
                Xoá
              </button>
            ) : null}
          </div>
        </form>
      </div>
    </div>
  );
}
