'use client';

import {
  saveMyPersonalProfileAction,
  type MyPersonalProfile,
  type PublicPersonalProfile,
  type PersonalProfileInput,
} from '@/app/actions/personal-profile.actions';
import { updateMyAddressAction } from '@/app/actions/profile.actions';
import { AddressFields, type AddressValue } from '@/components/forms/AddressFields';
import { PersonalProfileView } from '@/components/profile/PersonalProfileView';
import { NotificationBanner, ToastNotification } from '@/components/ui/NotificationToast';
import { cn } from '@/lib/cn';
import type { ProfileListingCard } from '@/lib/profile-listings';
import { isPresetTheme, parseHexColor, PROFILE_THEMES, relativeLuminance, shadesFromHex } from '@/lib/profile-themes';
import Link from 'next/link';
import { brokerProfilePath, PROFILE_MISSING_LABEL, profileMissingDraft } from '@/lib/broker-profile';
import { useCallback, useEffect, useMemo, useState, useTransition, type ReactNode } from 'react';

const BIO_MAX = 500;

const inputClass =
  'h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-100 disabled:bg-slate-50';
const labelClass = 'mb-1 block text-xs font-semibold text-slate-700';

type AccountSummary = {
  fullname: string;
  avatarUrl: string | null;
  phone: string | null;
  email: string;
  bio: string | null;
  brokerLevel: number;
  brokerLevelLabel: string | null;
  posterRole: string | null;
};

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className={labelClass}>{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-[11px] text-slate-500">{hint}</span> : null}
    </label>
  );
}

function Card({ title, desc, children }: { title: string; desc?: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <h2 className="text-base font-bold text-slate-900">{title}</h2>
      {desc ? <p className="mt-0.5 text-xs text-slate-500">{desc}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition',
          checked ? 'bg-amber-400' : 'bg-slate-300',
        )}
      >
        <span
          className={cn(
            'inline-block h-4 w-4 rounded-full bg-white shadow transition',
            checked ? 'translate-x-[18px]' : 'translate-x-0.5',
          )}
        />
      </button>
      {label}
    </label>
  );
}

const numberOrNull = (v: string) => (v.trim() === '' ? null : Math.max(0, Math.trunc(Number(v) || 0)));

export function PersonalProfileEditor({
  initial,
  account,
  address: initialAddress,
  preview,
}: {
  initial: MyPersonalProfile;
  account: AccountSummary;
  /** Địa chỉ 2 cấp của tài khoản — sửa & lưu tại đây (không còn ở tab Thông tin) */
  address: AddressValue;
  /** Dữ liệu hệ thống cho bản xem trước: tin đăng đang hiển thị, ngày tham gia */
  preview: { accountId: number; memberSince: string | null; listings: ProfileListingCard[]; listingTotal: number };
}) {
  const [form, setForm] = useState<PersonalProfileInput>(() => {
    const { updatedAt: _u, ...rest } = initial.profile;
    return rest;
  });
  const [exists, setExists] = useState(initial.exists);
  // Địa chỉ chi tiết = Văn phòng giao dịch (một ô duy nhất); hồ sơ cũ chỉ có văn phòng thì lấy làm giá trị ban đầu
  const [address, setAddress] = useState<AddressValue>(() => ({
    ...initialAddress,
    addressDetail: initialAddress.addressDetail || initial.profile.officeAddress || '',
  }));
  const [savedAddress, setSavedAddress] = useState<AddressValue>(initialAddress);
  // Giới thiệu lưu ở tài khoản (account.bio) — sửa tại đây
  const [bio, setBio] = useState(account.bio ?? '');
  const [savedBio, setSavedBio] = useState(account.bio ?? '');
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, startTransition] = useTransition();
  const [previewOpen, setPreviewOpen] = useState(false);
  // Mã màu tự chọn (dán / gõ HEX hoặc chọn bằng bảng màu)
  const [hexInput, setHexInput] = useState(() => (isPresetTheme(form.themeColor) ? '' : form.themeColor.toUpperCase()));
  const [hexError, setHexError] = useState<string | null>(null);
  const customHex = isPresetTheme(form.themeColor) ? null : parseHexColor(form.themeColor);
  const applyHex = (raw: string) => {
    setHexInput(raw);
    if (!raw.trim()) {
      setHexError(null);
      return;
    }
    const hex = parseHexColor(raw);
    if (!hex) {
      setHexError('Mã màu chưa hợp lệ — dạng #1E40AF hoặc #14B');
      return;
    }
    setHexError(null);
    set('themeColor', hex);
  };
  const [areaNames, setAreaNames] = useState<{ province: string | null; ward: string | null }>({
    province: null,
    ward: null,
  });
  const onAreaNames = useCallback((names: { province: string | null; ward: string | null }) => setAreaNames(names), []);

  // Bản xem trước: dữ liệu ĐANG SOẠN (chưa cần lưu) + dữ liệu tài khoản, theo đúng cách trang công khai hiển thị
  const draftProfile = useMemo<PublicPersonalProfile>(
    () => ({
      accountId: preview.accountId,
      publicCode: initial.publicCode || '—',
      fullname: account.fullname,
      avatarUrl: account.avatarUrl,
      bio: bio.trim() || null,
      provinceId: address.provinceId || null,
      wardId: address.wardId || null,
      posterRole: account.posterRole || 'khach',
      brokerLevel: account.posterRole === 'moi_gioi' ? account.brokerLevel : 0,
      brokerCertificateNumber: null,
      memberSince: preview.memberSince,
      phone: form.showPhone ? account.phone : null,
      email: form.showEmail ? account.email : null,
      headline: form.headline.trim(),
      serviceArea: form.serviceArea.trim() || [areaNames.ward, areaNames.province].filter(Boolean).join(', '),
      serviceWardIds: form.serviceWardIds,
      yearsExperience: form.yearsExperience,
      zaloPhone: form.zaloPhone.trim() || (form.showPhone ? account.phone ?? '' : ''),
      officeAddress: address.addressDetail.trim(),
      workingHours: form.workingHours.trim(),
      commitment: form.commitment.trim(),
      themeColor: form.themeColor,
      updatedAt: null,
      complete: true,
    }),
    [preview, initial.publicCode, account, bio, address, form, areaNames],
  );

  useEffect(() => {
    if (!previewOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewOpen(false);
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [previewOpen]);

  const publicCode = initial.publicCode;
  // URL có họ tên → Google khớp tìm kiếm "Môi giới {Họ tên}"
  const publicPath = publicCode ? brokerProfilePath({ fullname: account.fullname, publicCode }) : null;
  /** Mục còn thiếu để lên Google / danh bạ môi giới — tính theo nội dung đang soạn */
  const missing = profileMissingDraft({
    fullname: account.fullname,
    avatarUrl: account.avatarUrl,
    phone: account.phone,
    wardId: address.wardId,
    headline: form.headline,
    serviceArea: form.serviceArea,
    zaloPhone: form.zaloPhone,
    showPhone: form.showPhone,
  });
  const set = <K extends keyof PersonalProfileInput>(k: K, v: PersonalProfileInput[K]) =>
    setForm((prev) => ({ ...prev, [k]: v }));

  const save = (overrides?: Partial<PersonalProfileInput>) => {
    setError(null);
    const next = { ...form, ...overrides };
    next.officeAddress = address.addressDetail.trim();
    startTransition(async () => {
      // Địa chỉ lưu vào tài khoản — chỉ gửi khi có thay đổi
      const addressChanged =
        address.provinceId !== savedAddress.provinceId ||
        address.wardId !== savedAddress.wardId ||
        address.addressDetail.trim() !== savedAddress.addressDetail.trim();
      const bioChanged = bio.trim() !== savedBio.trim();
      if (addressChanged || bioChanged) {
        const addr = await updateMyAddressAction({ ...address, ...(bioChanged ? { bio } : {}) });
        if (addr.error) {
          setError(addr.error);
          return;
        }
        setSavedAddress(address);
        if (bioChanged) setSavedBio(bio);
      }
      const result = await saveMyPersonalProfileAction(next);
      if (result.error || !result.data) {
        setError(result.error || 'Không lưu được hồ sơ.');
        return;
      }
      const { updatedAt: _u, ...rest } = result.data.profile;
      setForm(rest);
      setExists(true);
      setToast(result.message);
    });
  };

  const copyLink = async () => {
    if (!publicPath) return;
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${publicPath}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard bị chặn
    }
  };

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <ToastNotification message={toast} tone="success" title="Hồ sơ cá nhân" />

      {/* ---------- Trạng thái & đường dẫn công khai ---------- */}
      <section className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-full bg-slate-100">
          {account.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={account.avatarUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <span className="flex h-full w-full items-center justify-center text-lg font-bold text-slate-400">
              {(account.fullname || '?').trim().charAt(0).toUpperCase()}
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate text-base font-bold text-slate-900">{account.fullname}</p>
            <span
              className={cn(
                'rounded-full px-2 py-0.5 text-[11px] font-semibold',
                form.isPublished && exists ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600',
              )}
            >
              {form.isPublished && exists ? '● Đang công khai' : exists ? 'Bản nháp' : 'Chưa tạo hồ sơ'}
            </span>
            {account.brokerLevel > 0 ? (
              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                ✓ {account.brokerLevelLabel || 'Môi giới đã xác thực'}
              </span>
            ) : null}
          </div>
          {publicPath ? (
            <p className="mt-0.5 truncate text-xs text-slate-500">
              Mã cá nhân: <span className="font-mono font-semibold text-slate-700">{publicCode}</span> · {publicPath}
            </p>
          ) : (
            <p className="mt-0.5 text-xs text-rose-600">Tài khoản chưa có mã cá nhân — chưa thể công khai hồ sơ.</p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {publicPath ? (
            <>
              <button
                type="button"
                onClick={copyLink}
                className="h-9 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {copied ? 'Đã chép link' : 'Sao chép link'}
              </button>
              {form.isPublished && exists ? (
                <Link
                  href={publicPath}
                  target="_blank"
                  className="inline-flex h-9 items-center rounded-lg border border-amber-400 px-3 text-xs font-semibold text-amber-700 hover:bg-amber-50"
                >
                  Xem trang ↗
                </Link>
              ) : null}
            </>
          ) : null}
          <button
            type="button"
            disabled={pending || !publicCode}
            onClick={() => save({ isPublished: !form.isPublished })}
            className={cn(
              'h-9 rounded-lg px-4 text-xs font-bold text-white disabled:opacity-50',
              form.isPublished ? 'bg-slate-700 hover:bg-slate-800' : 'bg-amber-500 hover:bg-amber-600',
            )}
          >
            {form.isPublished ? 'Tắt công khai' : 'Lưu & công khai'}
          </button>
        </div>
      </section>

      <NotificationBanner tone="error" message={error} />

      {/* Hiển thị trên Google & danh bạ môi giới: cần công khai + hồ sơ hoàn thiện */}
      {publicPath ? (
        <section
          className={cn(
            'rounded-2xl border px-4 py-3 text-sm',
            form.isPublished && exists && missing.length === 0
              ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
              : 'border-amber-200 bg-amber-50/70 text-amber-950',
          )}
        >
          {form.isPublished && exists && missing.length === 0 ? (
            <p>
              <b>Hồ sơ đủ điều kiện hiển thị trên Google</b> và danh bạ{' '}
              <Link href="/moi-gioi" target="_blank" className="font-semibold underline">
                Môi giới
              </Link>
              . Người tìm “Môi giới {account.fullname}” sẽ thấy trang của bạn sau khi Google cập nhật (thường vài ngày).
            </p>
          ) : (
            <>
              <p className="font-semibold">Để hồ sơ xuất hiện trên Google và danh bạ môi giới:</p>
              <ul className="mt-1.5 space-y-1">
                <li className="flex gap-2">
                  <span aria-hidden>{form.isPublished && exists ? '✓' : '○'}</span>
                  <span className={form.isPublished && exists ? 'text-emerald-700' : ''}>Bật “Lưu & công khai”</span>
                </li>
                {Object.entries(PROFILE_MISSING_LABEL).map(([key, label]) => {
                  const ok = !missing.includes(key);
                  return (
                    <li key={key} className="flex gap-2">
                      <span aria-hidden>{ok ? '✓' : '○'}</span>
                      <span className={ok ? 'text-emerald-700' : ''}>{label}</span>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </section>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <Card title="Giới thiệu" desc="Hiển thị ở phần đầu trang hồ sơ.">
            <div className="grid gap-3 md:grid-cols-6">
              <div className="md:col-span-4">
                <Field label="Chức danh">
                  <input
                    value={form.headline}
                    maxLength={150}
                    onChange={(e) => set('headline', e.target.value)}
                    placeholder="VD: Chuyên viên tư vấn bất động sản"
                    className={inputClass}
                  />
                </Field>
              </div>
              <div className="md:col-span-2">
                <Field label="Số năm làm việc" hint="Hiện thành thẻ số liệu; để trống để ẩn.">
                  <div className="relative">
                    <input
                      type="number"
                      min={0}
                      max={80}
                      value={form.yearsExperience ?? ''}
                      onChange={(e) => set('yearsExperience', numberOrNull(e.target.value))}
                      placeholder="VD: 6"
                      className={cn(inputClass, 'pr-12')}
                    />
                    <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-slate-400">
                      năm
                    </span>
                  </div>
                </Field>
              </div>
              <div className="md:col-span-6">
                <Field label="Cam kết dịch vụ" hint="Dòng nổi trên ảnh chân dung.">
                  <input
                    value={form.commitment}
                    maxLength={200}
                    onChange={(e) => set('commitment', e.target.value)}
                    placeholder="VD: Hỗ trợ xem phòng & hợp đồng minh bạch"
                    className={inputClass}
                  />
                </Field>
              </div>
              <div className="md:col-span-6">
                <label htmlFor="pp-bio" className={labelClass}>
                  Giới thiệu bản thân (Đoạn văn ngắn 500 ký tự)
                </label>
                <div className="relative">
                  <textarea
                    id="pp-bio"
                    rows={4}
                    maxLength={BIO_MAX}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Kinh nghiệm, thế mạnh, cách bạn hỗ trợ khách hàng…"
                    className="w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2 pb-6 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-100"
                  />
                  <span className="pointer-events-none absolute bottom-2 right-3 text-[11px] tabular-nums text-slate-400">
                    {bio.length}/{BIO_MAX}
                  </span>
                </div>
              </div>
            </div>
            <p className="mt-3 text-[11px] text-slate-500">
              Số liệu khác trên trang (tin đang đăng, năm tham gia LANDIFI) lấy tự động từ hệ thống.
            </p>
          </Card>

          <Card
            title="Địa chỉ & liên hệ"
            desc="Địa chỉ văn phòng giao dịch (địa giới mới 2 cấp) và cách khách liên hệ. Số điện thoại & email lấy từ tài khoản — bạn chọn có hiển thị hay không."
          >
            <AddressFields
              value={address}
              onChange={setAddress}
              idPrefix="pp-address"
              onNamesChange={onAreaNames}
              detailLabel="Địa chỉ chi tiết · Văn phòng giao dịch"
              detailPlaceholder="VD: 128 Đường 3/2 (số nhà, đường, hẻm…)"
              detailHint="Hiển thị trên hồ sơ công khai ở mục Văn phòng giao dịch."
            />
            <div className="mt-3 grid gap-3 border-t border-slate-100 pt-3 md:grid-cols-2">
              <Field label="Số Zalo" hint="Để trống = dùng số điện thoại tài khoản (nếu bật hiển thị).">
                <input
                  value={form.zaloPhone}
                  maxLength={20}
                  inputMode="tel"
                  onChange={(e) => set('zaloPhone', e.target.value)}
                  placeholder={account.phone || 'VD: 0909888666'}
                  className={inputClass}
                />
              </Field>
              <Field label="Thời gian làm việc">
                <input
                  value={form.workingHours}
                  maxLength={120}
                  onChange={(e) => set('workingHours', e.target.value)}
                  placeholder="VD: 07:30 – 21:00, tất cả các ngày"
                  className={inputClass}
                />
              </Field>
              <div className="flex flex-wrap gap-5 md:col-span-2">
                <Toggle
                  checked={form.showPhone}
                  onChange={(v) => set('showPhone', v)}
                  label={`Hiện số điện thoại${account.phone ? ` (${account.phone})` : ''}`}
                />
                <Toggle checked={form.showEmail} onChange={(v) => set('showEmail', v)} label={`Hiện email (${account.email})`} />
              </div>
            </div>
          </Card>
        </div>

        {/* ---------- Dữ liệu lấy từ hệ thống ---------- */}
        <aside className="space-y-4">
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900">Màu chủ đạo</h2>
            <p className="mt-0.5 text-xs text-slate-500">Áp cho nút, điểm nhấn và họa tiết trên trang hồ sơ.</p>
            <div className="mt-3 grid grid-cols-4 gap-2" role="radiogroup" aria-label="Màu chủ đạo">
              {PROFILE_THEMES.map((t) => {
                const selected = form.themeColor === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    title={t.label}
                    onClick={() => {
                      set('themeColor', t.id);
                      setHexInput('');
                      setHexError(null);
                    }}
                    className={cn(
                      'flex flex-col items-center gap-1 rounded-lg border p-1.5 text-[10px] font-medium text-slate-600 transition',
                      selected ? 'border-slate-900 bg-slate-50' : 'border-transparent hover:bg-slate-50',
                    )}
                  >
                    <span
                      className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold text-white shadow-sm"
                      style={{ background: `linear-gradient(135deg, rgb(${t.shades[2]}), rgb(${t.shades[4]}))` }}
                    >
                      {selected ? '✓' : ''}
                    </span>
                    <span className="w-full truncate text-center">{t.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Mã màu tự chọn */}
            <div className="mt-3 border-t border-slate-100 pt-3">
              <label htmlFor="pp-hex" className="mb-1 block text-xs font-semibold text-slate-700">
                Hoặc dán mã màu của bạn
              </label>
              <div className="flex items-center gap-2">
                <label
                  className={cn(
                    'relative h-9 w-9 shrink-0 cursor-pointer overflow-hidden rounded-lg border',
                    customHex ? 'border-slate-900 ring-2 ring-slate-900/10' : 'border-slate-300',
                  )}
                  title="Chọn bằng bảng màu"
                  style={{ background: customHex ?? 'conic-gradient(red, yellow, lime, cyan, blue, magenta, red)' }}
                >
                  <input
                    type="color"
                    aria-label="Chọn màu bằng bảng màu"
                    value={customHex ?? '#1e40af'}
                    onChange={(e) => applyHex(e.target.value.toUpperCase())}
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  />
                </label>
                <input
                  id="pp-hex"
                  value={hexInput}
                  onChange={(e) => applyHex(e.target.value)}
                  onPaste={(e) => {
                    e.preventDefault();
                    applyHex(e.clipboardData.getData('text').trim());
                  }}
                  placeholder="#1E40AF"
                  maxLength={9}
                  spellCheck={false}
                  className={cn(inputClass, 'font-mono uppercase', hexError && 'border-rose-400 focus:border-rose-400 focus:ring-rose-100')}
                />
              </div>
              {hexError ? (
                <p className="mt-1 text-[11px] text-rose-600">{hexError}</p>
              ) : customHex ? (
                <>
                  <div className="mt-2 flex overflow-hidden rounded-md" title="5 sắc độ sinh từ màu của bạn">
                    {shadesFromHex(customHex).map((rgb) => (
                      <span key={rgb} className="h-4 flex-1" style={{ background: `rgb(${rgb})` }} />
                    ))}
                  </div>
                  {relativeLuminance(customHex) > 0.55 ? (
                    <p className="mt-1 text-[11px] text-amber-700">
                      Màu khá sáng — chữ trắng trên nút có thể khó đọc. Nên chọn tông đậm hơn.
                    </p>
                  ) : (
                    <p className="mt-1 text-[11px] text-slate-500">Đang dùng màu {customHex.toUpperCase()}.</p>
                  )}
                </>
              ) : (
                <p className="mt-1 text-[11px] text-slate-500">Nhận #RGB hoặc #RRGGBB, có hoặc không dấu #.</p>
              )}
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
            <h2 className="text-sm font-bold text-slate-900">Tự động lấy từ hệ thống</h2>
            <ul className="mt-2 space-y-1.5 text-xs text-slate-600">
              <li>• Họ tên, ảnh đại diện — từ Cài đặt › Thông tin</li>
              <li>• Số điện thoại, email — theo lựa chọn hiển thị bên trái</li>
              <li>• Huy hiệu môi giới & số chứng chỉ hành nghề — từ Xác thực môi giới</li>
              <li>• Danh sách tin đăng — các tin đang hiển thị theo mã cá nhân</li>
            </ul>
            <div className="mt-3 flex flex-wrap gap-3 text-xs font-semibold">
              <Link href="/dashboard/settings" className="text-teal-700 hover:underline">
                Sửa thông tin tài khoản →
              </Link>
              {account.posterRole === 'moi_gioi' && account.brokerLevel === 0 ? (
                <Link href="/dashboard/xac-thuc-moi-gioi" className="text-amber-700 hover:underline">
                  Xác thực môi giới →
                </Link>
              ) : null}
            </div>
          </section>
          <div className="sticky top-4 grid gap-2">
            <button
              type="button"
              onClick={() => setPreviewOpen(true)}
              className="h-9 w-full rounded-lg border border-slate-300 bg-white px-6 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              👁 Xem trước
            </button>
            <button
              type="submit"
              disabled={pending}
              className="h-9 w-full rounded-lg bg-amber-400 px-6 text-sm font-bold text-white shadow-sm hover:bg-amber-500 disabled:opacity-60"
            >
              {pending ? 'Đang lưu…' : 'Lưu hồ sơ'}
            </button>
          </div>
        </aside>
      </div>

      {previewOpen ? (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/70 p-2 sm:p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Xem trước hồ sơ cá nhân"
            className="flex h-full w-full max-w-7xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-2.5">
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">XEM TRƯỚC</span>
              <p className="min-w-0 flex-1 truncate text-xs text-slate-500">
                Hiển thị theo nội dung đang soạn — chưa lưu{form.isPublished && exists ? '' : ' · hồ sơ chưa công khai'}
                {publicPath ? <> · {publicPath}</> : null}
              </p>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="h-8 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Đóng (Esc)
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              <PersonalProfileView
                profile={draftProfile}
                listings={preview.listings}
                listingTotal={preview.listingTotal}
                preview
              />
            </div>
          </div>
        </div>
      ) : null}
    </form>
  );
}
