'use client';

import {
  deleteTopupCampaignAction,
  deleteTopupPackageAction,
  saveTopupCampaignAction,
  saveTopupPackageAction,
  setTopupCampaignActiveAction,
  setTopupPackageActiveAction,
  type TopupActionState,
} from '@/app/actions/admin-topup.actions';
import { NotificationBanner, ToastNotification } from '@/components/ui/NotificationToast';
import {
  CAMPAIGN_SCOPE_LABELS,
  CAMPAIGN_STATUS_LABELS,
  formatDate,
  formatLand,
  formatVnd,
  toDateTimeLocal,
  TOPUP_TIER_LABELS,
  TOPUP_TIERS,
  type CampaignScope,
  type CampaignStatus,
  type TopupCampaign,
  type TopupCampaignInput,
  type TopupPackage,
  type TopupPackageInput,
  type TopupTier,
} from '@/lib/billing';
import { uploadAdminImage } from '@/lib/admin-image-upload';
import { cn } from '@/lib/cn';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState, useTransition } from 'react';

const inputClass =
  'h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-100 disabled:bg-slate-50';
const labelClass = 'block space-y-1.5 text-sm';

const STATUS_STYLES: Record<CampaignStatus, string> = {
  RUNNING: 'bg-emerald-50 text-emerald-700',
  UPCOMING: 'bg-sky-50 text-sky-700',
  ENDED: 'bg-slate-100 text-slate-500',
  OFF: 'bg-slate-100 text-slate-500',
};

function emptyPackage(tier: TopupTier): TopupPackageInput {
  return { name: '', tier, priceVnd: 0, landAmount: 0, bonusLand: 0, isActive: true };
}

function emptyCampaign(): TopupCampaignInput {
  const start = new Date();
  start.setMinutes(0, 0, 0);
  const end = new Date(start.getTime() + 7 * 24 * 60 * 60 * 1000);
  return {
    name: '',
    bonusPercent: 10,
    appliesTo: 'ALL',
    startsAt: toDateTimeLocal(start.toISOString()),
    endsAt: toDateTimeLocal(end.toISOString()),
    isActive: true,
    desktopImageUrl: null,
    mobileImageUrl: null,
  };
}

/**
 * Ô ảnh banner khuyến mãi: xem trước đúng tỉ lệ ảnh gốc, tải lên / gỡ ảnh.
 * Ảnh hiển thị theo tỉ lệ thật (không cắt) nên kích thước nào cũng dùng được — kích thước gợi ý chỉ để đẹp nhất.
 */
function BannerField({
  label,
  device,
  hint,
  value,
  onChange,
  disabled,
}: {
  label: string;
  device: 'desktop' | 'mobile';
  hint: string;
  value: string | null;
  onChange: (url: string | null) => void;
  disabled?: boolean;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  // Upload nội bộ (ADMIN): không giới hạn dung lượng — qua /api/admin/uploads
  const [progress, setProgress] = useState<number | null>(null);
  const uploading = progress != null;
  const [error, setError] = useState<string | null>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);

  const onPick = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setProgress(0);
    const result = await uploadAdminImage('promo-banners', file, setProgress);
    setProgress(null);
    if (result.error || !result.url) {
      setError(result.error || 'Tải ảnh thất bại.');
      return;
    }
    setSize(null);
    onChange(result.url);
  };

  return (
    <div className="flex min-w-0 flex-col gap-1.5 text-sm">
      <div className="flex items-baseline justify-between gap-2">
        <span className="truncate font-medium text-slate-700">
          {device === 'desktop' ? '💻' : '📱'} {label}
        </span>
        <span className="shrink-0 text-[11px] tabular-nums text-slate-400">
          {value && size ? `${size.w}×${size.h}px` : hint}
        </span>
      </div>
      {/* Khung xem trước cố định chiều cao — ảnh giữ đúng tỉ lệ (object-contain) */}
      <button
        type="button"
        disabled={disabled || uploading}
        onClick={() => fileRef.current?.click()}
        title={value ? 'Bấm để đổi ảnh' : 'Bấm để tải ảnh lên'}
        className="group relative flex h-32 items-center justify-center overflow-hidden rounded-lg border border-dashed border-slate-300 bg-slate-50 hover:border-teal-400 disabled:cursor-not-allowed"
      >
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={value}
            alt={label}
            onLoad={(e) => setSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
            className="h-full w-full object-contain"
          />
        ) : (
          <span className="px-2 text-center text-xs text-slate-400 group-hover:text-teal-700">
            {uploading ? `Đang tải… ${progress}%` : '+ Tải ảnh lên'}
          </span>
        )}
        {value && uploading ? (
          <span className="absolute inset-0 flex items-center justify-center bg-white/80 text-xs font-semibold text-teal-800">
            Đang tải… {progress}%
          </span>
        ) : null}
      </button>
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          void onPick(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <div className="flex items-center gap-3 text-xs">
        <button
          type="button"
          disabled={disabled || uploading}
          onClick={() => fileRef.current?.click()}
          className="font-semibold text-teal-700 hover:underline disabled:opacity-50"
        >
          {value ? 'Đổi ảnh' : 'Chọn ảnh'}
        </button>
        {value ? (
          <button
            type="button"
            disabled={disabled || uploading}
            onClick={() => {
              setSize(null);
              onChange(null);
            }}
            className="font-semibold text-rose-700 hover:underline disabled:opacity-50"
          >
            Gỡ ảnh
          </button>
        ) : null}
        {error ? <span className="min-w-0 truncate text-rose-700" title={error}>{error}</span> : null}
      </div>
    </div>
  );
}

/** datetime-local (giờ máy admin) → ISO */
function localToIso(value: string) {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString();
}

export function AdminTopupConfigPanel({
  packages,
  campaigns,
  forbidden,
  loadError,
}: {
  packages: TopupPackage[];
  campaigns: TopupCampaign[];
  forbidden: boolean;
  loadError: string | null;
}) {
  const router = useRouter();
  const [tier, setTier] = useState<TopupTier>('CO_BAN');
  const [pkgId, setPkgId] = useState<number | null>(null);
  const [pkg, setPkg] = useState<TopupPackageInput>(() => emptyPackage('CO_BAN'));
  const [campId, setCampId] = useState<number | null>(null);
  /** Modal thêm / sửa chương trình khuyến mãi */
  const [campOpen, setCampOpen] = useState(false);
  const [camp, setCamp] = useState<TopupCampaignInput>(emptyCampaign);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const disabled = forbidden || pending;

  const rows = useMemo(() => packages.filter((p) => p.tier === tier), [packages, tier]);
  const running = campaigns.filter((c) => c.status === 'RUNNING');

  const run = (fn: () => Promise<TopupActionState>, after?: () => void) => {
    setError(null);
    startTransition(async () => {
      const result = await fn();
      if (result.error) {
        setError(result.error);
        return;
      }
      setToast(result.message);
      after?.();
      router.refresh();
    });
  };

  const setP = <K extends keyof TopupPackageInput>(k: K, v: TopupPackageInput[K]) =>
    setPkg((prev) => ({ ...prev, [k]: v }));
  const setC = <K extends keyof TopupCampaignInput>(k: K, v: TopupCampaignInput[K]) =>
    setCamp((prev) => ({ ...prev, [k]: v }));

  const resetPkg = (t: TopupTier = tier) => {
    setPkgId(null);
    setPkg(emptyPackage(t));
  };
  const resetCamp = () => {
    setCampId(null);
    setCamp(emptyCampaign());
  };
  const openCreateCamp = () => {
    resetCamp();
    setError(null);
    setCampOpen(true);
  };
  const closeCamp = () => {
    if (pending) return;
    setCampOpen(false);
    setError(null);
    resetCamp();
  };

  // Modal: Esc để đóng, khoá cuộn trang phía sau
  useEffect(() => {
    if (!campOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !pending) {
        setCampOpen(false);
        setError(null);
        setCampId(null);
        setCamp(emptyCampaign());
      }
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [campOpen, pending]);

  const vndPerLand =
    pkg.priceVnd > 0 && pkg.landAmount + pkg.bonusLand > 0
      ? Math.round(pkg.priceVnd / (pkg.landAmount + pkg.bonusLand))
      : null;

  return (
    <div className="flex flex-col gap-4">
      <header>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">Gói nạp & khuyến mãi</h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Người dùng chọn gói nạp → chuyển khoản đúng số tiền & mã đơn → admin xác nhận ở trang Đơn nạp
          LAND. LAND dùng để mua gói dịch vụ (số tin, số ngày).
        </p>
      </header>

      {forbidden ? (
        <NotificationBanner tone="error" message="Chỉ tài khoản ADMIN được quản lý gói nạp." />
      ) : (
        <NotificationBanner tone="error" message={(campOpen ? null : error) || loadError} />
      )}
      {running.length > 0 ? (
        <NotificationBanner
          tone="success"
          message={`Đang chạy: ${running
            .map((c) => `${c.name} (+${c.bonusPercent}% · ${CAMPAIGN_SCOPE_LABELS[c.appliesTo]} · đến ${formatDate(c.endsAt)})`)
            .join('; ')}`}
        />
      ) : null}
      <ToastNotification message={toast} tone="success" title="Nạp LAND" />

      {/* ---------- Gói nạp ---------- */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="mr-2 text-base font-semibold text-slate-900">Gói nạp</h2>
          {TOPUP_TIERS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setTier(t);
                resetPkg(t);
              }}
              className={cn(
                'rounded-lg border px-3 py-1.5 text-sm font-semibold',
                t === tier
                  ? 'border-teal-700 bg-teal-700 text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50',
              )}
            >
              {TOPUP_TIER_LABELS[t]}{' '}
              <span className={cn('text-xs', t === tier ? 'text-white/80' : 'text-slate-400')}>
                {packages.filter((p) => p.tier === t).length}
              </span>
            </button>
          ))}
        </div>

        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Gói</th>
                  <th className="px-4 py-2.5 text-right">Giá</th>
                  <th className="px-4 py-2.5 text-right">LAND gốc</th>
                  <th className="px-4 py-2.5 text-right">Tặng</th>
                  <th className="px-4 py-2.5 text-right">Thực nhận</th>
                  <th className="px-4 py-2.5">Trạng thái</th>
                  <th className="px-4 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                      Chưa có gói nạp {TOPUP_TIER_LABELS[tier]}.
                    </td>
                  </tr>
                ) : (
                  rows.map((p) => (
                    <tr key={p.id} className={cn(pkgId === p.id && 'bg-teal-50')}>
                      <td className="px-4 py-2.5 font-semibold text-slate-900">{p.name}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{formatVnd(p.priceVnd)}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{p.landAmount.toLocaleString('vi-VN')}</td>
                      <td className="px-4 py-2.5 text-right text-xs text-emerald-700">
                        {p.bonusLand > 0 ? <span className="block">+{p.bonusLand.toLocaleString('vi-VN')} tự động</span> : null}
                        {p.reward.campaign ? (
                          <span className="block">
                            +{p.reward.campaign.bonusLand.toLocaleString('vi-VN')} ({p.reward.campaign.name})
                          </span>
                        ) : null}
                        {p.bonusLand === 0 && !p.reward.campaign ? <span className="text-slate-400">—</span> : null}
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-teal-800">
                        {formatLand(p.reward.totalLand)}
                      </td>
                      <td className="px-4 py-2.5">
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() => run(() => setTopupPackageActiveAction(p.id, !p.isActive))}
                          className={cn(
                            'rounded-full px-2 py-0.5 text-[11px] font-semibold disabled:opacity-50',
                            p.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500',
                          )}
                        >
                          {p.isActive ? '● Đang bán' : '○ Ngừng bán'}
                        </button>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() => {
                            setPkgId(p.id);
                            setPkg({
                              name: p.name,
                              tier: p.tier,
                              priceVnd: p.priceVnd,
                              landAmount: p.landAmount,
                              bonusLand: p.bonusLand,
                              isActive: p.isActive,
                            });
                          }}
                          className="rounded-lg px-2 py-1 text-xs font-semibold text-teal-700 hover:bg-teal-50 disabled:opacity-50"
                        >
                          Sửa
                        </button>
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() => {
                            if (!confirm(`Xoá gói nạp “${p.name}”? Gói đã có đơn thì chỉ tắt được.`)) return;
                            run(() => deleteTopupPackageAction(p.id), () => pkgId === p.id && resetPkg());
                          }}
                          className="rounded-lg px-2 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                        >
                          Xoá
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <form
            className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
            onSubmit={(e) => {
              e.preventDefault();
              run(() => saveTopupPackageAction(pkgId, pkg), () => resetPkg());
            }}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                {pkgId ? 'Sửa gói nạp' : `Thêm gói nạp ${TOPUP_TIER_LABELS[pkg.tier]}`}
              </h3>
              {pkgId ? (
                <button type="button" onClick={() => resetPkg()} className="text-xs font-semibold text-slate-500 hover:underline">
                  + Thêm mới
                </button>
              ) : null}
            </div>
            <label className={labelClass}>
              <span className="font-medium text-slate-700">Tên gói *</span>
              <input
                value={pkg.name}
                required
                maxLength={120}
                disabled={disabled}
                onChange={(e) => setP('name', e.target.value)}
                placeholder="Nạp 100K"
                className={inputClass}
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className={labelClass}>
                <span className="font-medium text-slate-700">Loại</span>
                <select
                  value={pkg.tier}
                  disabled={disabled}
                  onChange={(e) => setP('tier', e.target.value as TopupTier)}
                  className={inputClass}
                >
                  {TOPUP_TIERS.map((t) => (
                    <option key={t} value={t}>
                      {TOPUP_TIER_LABELS[t]}
                    </option>
                  ))}
                </select>
              </label>
              <label className={labelClass}>
                <span className="font-medium text-slate-700">Giá (VNĐ) *</span>
                <input
                  type="number"
                  min={1000}
                  step={1000}
                  required
                  value={pkg.priceVnd || ''}
                  disabled={disabled}
                  onChange={(e) => setP('priceVnd', Math.trunc(Number(e.target.value) || 0))}
                  className={inputClass}
                />
              </label>
              <label className={labelClass}>
                <span className="font-medium text-slate-700">LAND gốc *</span>
                <input
                  type="number"
                  min={1}
                  required
                  value={pkg.landAmount || ''}
                  disabled={disabled}
                  onChange={(e) => setP('landAmount', Math.trunc(Number(e.target.value) || 0))}
                  className={inputClass}
                />
              </label>
              <label className={labelClass}>
                <span className="font-medium text-slate-700">Tặng tự động (LAND)</span>
                <input
                  type="number"
                  min={0}
                  value={pkg.bonusLand}
                  disabled={disabled}
                  onChange={(e) => setP('bonusLand', Math.max(0, Math.trunc(Number(e.target.value) || 0)))}
                  className={inputClass}
                />
              </label>
            </div>
            {vndPerLand != null ? (
              <p className="text-xs text-slate-500">
                Nhận {(pkg.landAmount + pkg.bonusLand).toLocaleString('vi-VN')} LAND (chưa tính chương trình) ·
                ≈ {vndPerLand.toLocaleString('vi-VN')} ₫ / LAND
              </p>
            ) : null}
            <label className="inline-flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={pkg.isActive}
                disabled={disabled}
                onChange={(e) => setP('isActive', e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-teal-700"
              />
              Đang bán
            </label>
            {pkgId ? (
              <p className="text-xs text-slate-500">Đơn đã tạo giữ nguyên giá & LAND lúc tạo đơn.</p>
            ) : null}
            <button
              type="submit"
              disabled={disabled}
              className="w-full rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {pending ? 'Đang lưu…' : pkgId ? 'Lưu gói nạp' : 'Tạo gói nạp'}
            </button>
          </form>
        </div>
      </section>

      {/* ---------- Chương trình khuyến mãi ---------- */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Chương trình khuyến mãi</h2>
            <p className="text-sm text-slate-500">
              Tặng thêm % LAND gốc trong thời gian chạy. Cộng dồn với tặng tự động của gói; nhiều chương
              trình cùng lúc chỉ áp chương trình có lợi nhất.
            </p>
          </div>
          <button
            type="button"
            disabled={disabled}
            onClick={openCreateCamp}
            className="rounded-lg bg-teal-700 px-3 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
          >
            + Thêm chương trình
          </button>
        </div>
        <div>
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Chương trình</th>
                  <th className="px-4 py-2.5 text-right">Tặng</th>
                  <th className="px-4 py-2.5">Áp cho</th>
                  <th className="px-4 py-2.5">Thời gian</th>
                  <th className="px-4 py-2.5">Trạng thái</th>
                  <th className="px-4 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {campaigns.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      Chưa có chương trình khuyến mãi.
                    </td>
                  </tr>
                ) : (
                  campaigns.map((c) => (
                    <tr key={c.id} className={cn(campOpen && campId === c.id && 'bg-teal-50')}>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          {c.mobileImageUrl || c.desktopImageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={(c.desktopImageUrl || c.mobileImageUrl) as string}
                              alt=""
                              className="h-9 w-14 shrink-0 rounded border border-slate-200 object-cover"
                            />
                          ) : null}
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900">{c.name}</p>
                            <p className="text-[11px] text-slate-500">
                              {c.desktopImageUrl ? '💻 có ảnh' : '💻 chưa có ảnh'} ·{' '}
                              {c.mobileImageUrl ? '📱 có ảnh' : '📱 chưa có ảnh'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold text-emerald-700">+{c.bonusPercent}%</td>
                      <td className="px-4 py-2.5 text-slate-600">{CAMPAIGN_SCOPE_LABELS[c.appliesTo]}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-xs text-slate-600">
                        {formatDate(c.startsAt, true)}
                        <br />→ {formatDate(c.endsAt, true)}
                      </td>
                      <td className="px-4 py-2.5">
                        <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', STATUS_STYLES[c.status])}>
                          {CAMPAIGN_STATUS_LABELS[c.status]}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() => run(() => setTopupCampaignActiveAction(c.id, !c.isActive))}
                          className="rounded-lg px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-50"
                        >
                          {c.isActive ? 'Tắt' : 'Bật'}
                        </button>
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() => {
                            setCampId(c.id);
                            setError(null);
                            setCampOpen(true);
                            setCamp({
                              name: c.name,
                              bonusPercent: c.bonusPercent,
                              appliesTo: c.appliesTo,
                              startsAt: toDateTimeLocal(c.startsAt),
                              endsAt: toDateTimeLocal(c.endsAt),
                              isActive: c.isActive,
                              desktopImageUrl: c.desktopImageUrl,
                              mobileImageUrl: c.mobileImageUrl,
                            });
                          }}
                          className="rounded-lg px-2 py-1 text-xs font-semibold text-teal-700 hover:bg-teal-50 disabled:opacity-50"
                        >
                          Sửa
                        </button>
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() => {
                            if (!confirm(`Xoá chương trình “${c.name}”? Đã áp cho đơn thì chỉ tắt được.`)) return;
                            run(() => deleteTopupCampaignAction(c.id), () => campId === c.id && resetCamp());
                          }}
                          className="rounded-lg px-2 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                        >
                          Xoá
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

        </div>

        {campOpen ? (
          <div className="fixed inset-0 z-[80] flex items-end justify-center p-3 sm:items-center sm:p-6">
            <button type="button" aria-label="Đóng" className="absolute inset-0 bg-slate-900/50" onClick={closeCamp} />
            <form
              role="dialog"
              aria-modal="true"
              aria-labelledby="camp-modal-title"
              className="relative z-10 flex max-h-[calc(100dvh-1.5rem)] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-[0_24px_64px_rgba(15,23,42,0.25)]"
              onSubmit={(e) => {
                e.preventDefault();
                const startsAt = localToIso(camp.startsAt);
                const endsAt = localToIso(camp.endsAt);
                run(
                  () => saveTopupCampaignAction(campId, { ...camp, startsAt, endsAt }),
                  () => {
                    setCampOpen(false);
                    resetCamp();
                  },
                );
              }}
            >
              <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-3">
                <h3 id="camp-modal-title" className="min-w-0 flex-1 text-base font-bold text-slate-900">
                  {campId ? 'Sửa chương trình khuyến mãi' : 'Thêm chương trình khuyến mãi'}
                </h3>
                <button
                  type="button"
                  onClick={closeCamp}
                  aria-label="Đóng"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                >
                  ✕
                </button>
              </div>

              {/* Bố cục gọn theo hàng ngang để vừa một màn hình, không phải cuộn */}
              <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
                <NotificationBanner tone="error" message={error} />

                <div className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_110px_minmax(0,1fr)]">
                  <label className={labelClass}>
                    <span className="font-medium text-slate-700">Tên chương trình *</span>
                    <input
                      value={camp.name}
                      required
                      maxLength={120}
                      disabled={disabled}
                      onChange={(e) => setC('name', e.target.value)}
                      placeholder="Khuyến mãi tháng 12"
                      className={inputClass}
                    />
                  </label>
                  <label className={labelClass}>
                    <span className="font-medium text-slate-700">Tặng thêm % *</span>
                    <input
                      type="number"
                      min={1}
                      max={500}
                      required
                      value={camp.bonusPercent || ''}
                      disabled={disabled}
                      onChange={(e) => setC('bonusPercent', Math.trunc(Number(e.target.value) || 0))}
                      className={inputClass}
                    />
                  </label>
                  <label className={labelClass}>
                    <span className="font-medium text-slate-700">Áp cho</span>
                    <select
                      value={camp.appliesTo}
                      disabled={disabled}
                      onChange={(e) => setC('appliesTo', e.target.value as CampaignScope)}
                      className={inputClass}
                    >
                      {(['ALL', 'CO_BAN', 'NANG_CAO'] as CampaignScope[]).map((sc) => (
                        <option key={sc} value={sc}>
                          {CAMPAIGN_SCOPE_LABELS[sc]}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
                  <label className={labelClass}>
                    <span className="font-medium text-slate-700">Bắt đầu *</span>
                    <input
                      type="datetime-local"
                      required
                      value={camp.startsAt}
                      disabled={disabled}
                      onChange={(e) => setC('startsAt', e.target.value)}
                      className={inputClass}
                    />
                  </label>
                  <label className={labelClass}>
                    <span className="font-medium text-slate-700">Kết thúc *</span>
                    <input
                      type="datetime-local"
                      required
                      value={camp.endsAt}
                      disabled={disabled}
                      onChange={(e) => setC('endsAt', e.target.value)}
                      className={inputClass}
                    />
                  </label>
                  <label className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-lg border border-slate-200 px-3 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={camp.isActive}
                      disabled={disabled}
                      onChange={(e) => setC('isActive', e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-teal-700"
                    />
                    Bật chương trình
                  </label>
                </div>

                <fieldset className="rounded-xl border border-slate-200 p-3">
                  <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Ảnh hiển thị
                  </legend>
                  <div className="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                    <BannerField
                      label="Laptop / máy tính"
                      device="desktop"
                      hint="gợi ý 1600×400"
                      value={camp.desktopImageUrl}
                      onChange={(url) => setC('desktopImageUrl', url)}
                      disabled={disabled}
                    />
                    <BannerField
                      label="Điện thoại"
                      device="mobile"
                      hint="gợi ý 800×1000"
                      value={camp.mobileImageUrl}
                      onChange={(url) => setC('mobileImageUrl', url)}
                      disabled={disabled}
                    />
                  </div>
                  <p className="mt-2 text-[11px] text-slate-500">
                    Ảnh giữ đúng tỉ lệ gốc, không bị cắt · chỉ có 1 ảnh thì dùng cho cả hai màn hình · png / jpg /
                    webp, không giới hạn dung lượng.
                  </p>
                </fieldset>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50 px-5 py-3">
                <button
                  type="button"
                  onClick={closeCamp}
                  disabled={pending}
                  className="rounded-lg px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-50"
                >
                  Huỷ
                </button>
                <button
                  type="submit"
                  disabled={disabled}
                  className="rounded-lg bg-teal-700 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                >
                  {pending ? 'Đang lưu…' : campId ? 'Lưu chương trình' : 'Tạo chương trình'}
                </button>
              </div>
            </form>
          </div>
        ) : null}
      </section>
    </div>
  );
}
