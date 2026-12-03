'use client';

import { subscribeServicePartnerPlanAction } from '@/app/actions/service-partners.actions';
import { WardMultiSelect } from '@/components/service-partners/WardMultiSelect';
import { NotificationBanner } from '@/components/ui/NotificationToast';
import {
  categoryLabel,
  formatDate,
  partnerRequiresIdCard,
  PARTNER_LIMITS,
  PARTNER_STATUS_LABEL,
  PARTNER_STATUS_TONE,
  PARTNER_TYPE_OPTIONS,
  type MyServicePartner,
  type PartnerType,
  type ServiceCategory,
  type ServicePartnerPlan,
} from '@/lib/service-partners';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, useTransition } from 'react';

const inputClass =
  'h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-100';

function FilePreview({ file, onRemove }: { file: File; onRemove: () => void }) {
  const isImage = file.type.startsWith('image/');
  const url = useMemo(() => (isImage ? URL.createObjectURL(file) : null), [file, isImage]);
  useEffect(() => () => (url ? URL.revokeObjectURL(url) : undefined), [url]);
  return (
    <div className="relative h-24 w-32 overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={file.name} className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full items-center justify-center p-2 text-center text-xs text-slate-600">📄 {file.name}</div>
      )}
      <button
        type="button"
        onClick={onRemove}
        className="absolute right-1 top-1 rounded-full bg-white/90 px-1.5 text-xs font-bold text-rose-700 shadow"
        aria-label="Bỏ file"
      >
        ×
      </button>
    </div>
  );
}

const DOC_ACCEPT = 'image/png,image/jpeg,image/webp,application/pdf';
const fileInputClass =
  'block text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-teal-50 file:px-3 file:py-1.5 file:font-semibold file:text-teal-700';

function KeptDoc({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <div className="flex h-24 w-32 flex-col items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50 text-center text-xs text-slate-600">
      <span>📎 {label}</span>
      <span className="text-[10px] text-emerald-700">Đã tải lên</span>
      <button type="button" onClick={onRemove} className="font-semibold text-rose-700 hover:underline">
        Thay / gỡ
      </button>
    </div>
  );
}

/** Một ô giấy tờ (vd. CCCD mặt trước): giữ file cũ hoặc chọn file mới */
function SingleDocSlot({
  label,
  keptKey,
  onClearKept,
  file,
  onFile,
}: {
  label: string;
  keptKey: string | null;
  onClearKept: () => void;
  file: File | null;
  onFile: (f: File | null) => void;
}) {
  return (
    <div className="space-y-1">
      <span className="text-xs font-semibold text-slate-700">{label}</span>
      {file ? (
        <FilePreview file={file} onRemove={() => onFile(null)} />
      ) : keptKey ? (
        <KeptDoc label={label} onRemove={onClearKept} />
      ) : (
        <input
          type="file"
          accept={DOC_ACCEPT}
          onChange={(e) => {
            onFile(e.target.files?.[0] ?? null);
            e.target.value = '';
          }}
          className={fileInputClass}
        />
      )}
    </div>
  );
}

/** Nhiều file giấy tờ (giấy phép nhiều trang, giấy tờ bổ sung) */
function MultiDocSlot({
  keptKeys,
  setKeptKeys,
  files,
  setFiles,
  max,
  keptLabel,
}: {
  keptKeys: string[];
  setKeptKeys: (fn: (cur: string[]) => string[]) => void;
  files: File[];
  setFiles: (fn: (cur: File[]) => File[]) => void;
  max: number;
  keptLabel: string;
}) {
  const count = keptKeys.length + files.length;
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {keptKeys.map((key, i) => (
          <KeptDoc key={key} label={`${keptLabel} ${i + 1}`} onRemove={() => setKeptKeys((cur) => cur.filter((x) => x !== key))} />
        ))}
        {files.map((f, i) => (
          <FilePreview key={`${f.name}-${i}`} file={f} onRemove={() => setFiles((cur) => cur.filter((_, j) => j !== i))} />
        ))}
      </div>
      {count < max ? (
        <input
          type="file"
          multiple
          accept={DOC_ACCEPT}
          onChange={(e) => {
            const list = Array.from(e.target.files ?? []);
            setFiles((cur) => [...cur, ...list].slice(0, max - keptKeys.length));
            e.target.value = '';
          }}
          className={fileInputClass}
        />
      ) : null}
    </>
  );
}

export function ServicePartnerPanel({
  partner,
  categories,
  plans,
  balance,
}: {
  partner: MyServicePartner | null;
  categories: ServiceCategory[];
  plans: ServicePartnerPlan[];
  balance: number | null;
}) {
  const router = useRouter();
  const [businessName, setBusinessName] = useState(partner?.businessName ?? '');
  const [partnerType, setPartnerType] = useState<PartnerType>(partner?.partnerType ?? 'CUA_HANG');
  const [phone, setPhone] = useState(partner?.phone ?? '');
  const [zalo, setZalo] = useState(partner?.zalo ?? '');
  const [address, setAddress] = useState(partner?.address ?? '');
  const [taxCode, setTaxCode] = useState(partner?.taxCode ?? '');
  const [description, setDescription] = useState(partner?.description ?? '');
  const [categoryIds, setCategoryIds] = useState<number[]>(partner?.categoryIds ?? []);
  const [wardIds, setWardIds] = useState<number[]>(partner?.wardIds ?? []);
  const [keepPhotos, setKeepPhotos] = useState<string[]>(partner?.storePhotoUrls ?? []);
  const [keepDocs, setKeepDocs] = useState<string[]>(partner?.proofDocKeys ?? []);
  const [newPhotos, setNewPhotos] = useState<File[]>([]);
  const [newDocs, setNewDocs] = useState<File[]>([]);
  // Giấy tờ bắt buộc theo loại hình
  const [keepIdFront, setKeepIdFront] = useState<string | null>(partner?.idCardFrontKey ?? null);
  const [keepIdBack, setKeepIdBack] = useState<string | null>(partner?.idCardBackKey ?? null);
  const [idFront, setIdFront] = useState<File | null>(null);
  const [idBack, setIdBack] = useState<File | null>(null);
  const [keepLicenses, setKeepLicenses] = useState<string[]>(partner?.licenseKeys ?? []);
  const [newLicenses, setNewLicenses] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [buying, startBuy] = useTransition();

  const suspended = partner?.status === 'SUSPENDED';
  /** Dịch vụ đã đăng ký nhưng không được miễn phí → chỉ hiển thị khi có gói */
  const paidOnlyCats = partner
    ? partner.categoryIds.filter((id) => !(partner.freeActive && partner.freeCategoryIds.includes(id)))
    : [];
  const approved = partner?.status === 'APPROVED';
  const photoCount = keepPhotos.length + newPhotos.length;
  const docCount = keepDocs.length + newDocs.length;
  const isPersonal = partnerRequiresIdCard(partnerType);
  const licenseCount = keepLicenses.length + newLicenses.length;

  const toggleCategory = (id: number) =>
    setCategoryIds((cur) =>
      cur.includes(id) ? cur.filter((x) => x !== id) : cur.length < PARTNER_LIMITS.CATEGORIES_MAX ? [...cur, id] : cur,
    );

  /** Ảnh cửa hàng (giấy tờ dùng SingleDocSlot / MultiDocSlot, kiểm dung lượng lúc gửi) */
  const addPhotos = (files: FileList | null) => {
    if (!files) return;
    setError(null);
    const list = Array.from(files);
    const tooBig = list.find((f) => f.size > PARTNER_LIMITS.PHOTO_MAX_BYTES);
    if (tooBig) {
      setError(`"${tooBig.name}" vượt quá 5MB.`);
      return;
    }
    setNewPhotos((cur) => [...cur, ...list].slice(0, PARTNER_LIMITS.STORE_PHOTOS_MAX - keepPhotos.length));
  };

  const save = async () => {
    setError(null);
    setMessage(null);
    if (!businessName.trim()) return setError('Nhập tên cửa hàng / đơn vị.');
    if (!/^(0|\+84)[\d\s.]{9,13}$/.test(phone.trim())) return setError('Số điện thoại liên hệ không hợp lệ.');
    if (!categoryIds.length) return setError('Chọn ít nhất 1 loại dịch vụ.');
    if (!wardIds.length) return setError('Chọn ít nhất 1 xã / phường hoạt động.');
    if (!photoCount) return setError('Tải ít nhất 1 ảnh cửa hàng / nơi làm việc.');
    if (isPersonal) {
      if (!(idFront || keepIdFront) || !(idBack || keepIdBack)) {
        return setError('Cá nhân cần tải ảnh CCCD mặt trước và mặt sau.');
      }
    } else if (!licenseCount) {
      return setError('Cửa hàng / công ty cần tải giấy phép kinh doanh hoặc giấy chứng nhận đăng ký hộ kinh doanh.');
    }
    const tooBig = [idFront, idBack, ...newLicenses, ...newDocs].find(
      (f) => f && f.size > PARTNER_LIMITS.DOC_MAX_BYTES,
    );
    if (tooBig) return setError(`"${tooBig.name}" vượt quá 10MB.`);

    const fd = new FormData();
    fd.set(
      'profile',
      JSON.stringify({
        businessName,
        partnerType,
        phone,
        zalo,
        address,
        taxCode,
        description,
        categoryIds,
        wardIds,
        keepStorePhotoUrls: keepPhotos,
        keepProofDocKeys: keepDocs,
        keepIdCardFrontKey: isPersonal ? keepIdFront : null,
        keepIdCardBackKey: isPersonal ? keepIdBack : null,
        keepLicenseKeys: isPersonal ? [] : keepLicenses,
      }),
    );
    for (const f of newPhotos) fd.append('storePhotos', f);
    for (const f of newDocs) fd.append('proofDocs', f);
    if (isPersonal) {
      if (idFront) fd.set('idCardFront', idFront);
      if (idBack) fd.set('idCardBack', idBack);
    } else {
      for (const f of newLicenses) fd.append('licenseDocs', f);
    }

    setSaving(true);
    try {
      const res = await fetch('/api/service-partner', { method: 'POST', body: fd });
      const body = (await res.json().catch(() => null)) as
        | { error?: string; partner?: MyServicePartner; submitted?: boolean }
        | null;
      if (!res.ok || !body?.partner) {
        setError(
          res.status === 413
            ? 'Máy chủ từ chối file quá lớn (413) — hãy giảm dung lượng ảnh.'
            : body?.error || `Lưu hồ sơ thất bại (${res.status}).`,
        );
        return;
      }
      setNewPhotos([]);
      setNewDocs([]);
      setKeepPhotos(body.partner.storePhotoUrls);
      setKeepDocs(body.partner.proofDocKeys);
      setKeepIdFront(body.partner.idCardFrontKey);
      setKeepIdBack(body.partner.idCardBackKey);
      setKeepLicenses(body.partner.licenseKeys);
      setIdFront(null);
      setIdBack(null);
      setNewLicenses([]);
      setMessage(
        body.partner.status === 'PENDING'
          ? 'Đã gửi hồ sơ. Quản trị viên sẽ kiểm tra và báo kết quả qua thông báo.'
          : 'Đã lưu thay đổi.',
      );
      router.refresh();
    } catch {
      setError('Mất kết nối khi gửi hồ sơ, vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  };

  const buy = (plan: ServicePartnerPlan) => {
    if (!window.confirm(`Thanh toán ${plan.priceLand} LAND cho "${plan.name}"?`)) return;
    setError(null);
    setMessage(null);
    startBuy(async () => {
      const r = await subscribeServicePartnerPlanAction(plan.id);
      if (!r.ok) setError(r.error);
      else {
        setMessage(r.message ?? 'Đã thanh toán.');
        router.refresh();
      }
    });
  };

  return (
    <div className="space-y-4">
      <NotificationBanner tone="error" message={error} />
      <NotificationBanner tone="success" message={message} />

      {partner ? (
        <section className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:grid-cols-2">
          <div className="space-y-2 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-slate-600">Hồ sơ:</span>
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${PARTNER_STATUS_TONE[partner.status]}`}>
                {PARTNER_STATUS_LABEL[partner.status]}
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  partner.visible ? 'bg-teal-100 text-teal-800' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {partner.visible ? 'Đang được giới thiệu' : 'Chưa hiển thị'}
              </span>
            </div>
            {partner.reviewNote && partner.status !== 'APPROVED' ? (
              <p className="text-rose-700">Ghi chú từ quản trị viên: {partner.reviewNote}</p>
            ) : null}
            {partner.status === 'PENDING' ? (
              <p className="text-slate-600">Hồ sơ đang chờ quản trị viên kiểm tra ảnh cửa hàng và giấy tờ.</p>
            ) : null}
            {suspended ? <p className="text-slate-700">Hồ sơ đang bị tạm ngưng — liên hệ LANDIFY để được hỗ trợ.</p> : null}
          </div>

          <div className="space-y-2 text-sm">
            <h2 className="font-semibold text-slate-900">Phí duy trì</h2>
            {partner.freeActive ? (
              <div className="rounded-lg bg-emerald-50 px-3 py-2 text-emerald-800">
                Miễn phí hiển thị{partner.freeUntil ? ` đến ${formatDate(partner.freeUntil)}` : ' (không thời hạn)'} cho:{' '}
                <b>{partner.freeCategoryIds.map((id) => categoryLabel(categories, id)).join(', ') || '—'}</b>
              </div>
            ) : null}
            {partner.paidActive ? (
              <p className="text-slate-600">Gói duy trì còn hạn đến {formatDate(partner.paidUntil)} — mọi dịch vụ đều được giới thiệu.</p>
            ) : paidOnlyCats.length > 0 ? (
              <p className="text-slate-600">
                {partner.freeActive ? 'Dịch vụ cần gói duy trì để được giới thiệu: ' : 'Chưa có gói duy trì — chưa được giới thiệu: '}
                <b>{paidOnlyCats.map((id) => categoryLabel(categories, id)).join(', ')}</b>
              </p>
            ) : null}
            {approved && (partner.paidActive || paidOnlyCats.length > 0) ? (
              <>
                <p className="text-xs text-slate-500">Số dư: {balance ?? '—'} LAND · mua thêm sẽ cộng tiếp vào hạn còn lại.</p>
                <div className="flex flex-wrap gap-2">
                  {plans.length === 0 ? (
                    <span className="text-xs text-slate-500">Chưa có gói duy trì đang bán.</span>
                  ) : (
                    plans.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        disabled={buying}
                        onClick={() => buy(p)}
                        className="rounded-xl border border-teal-600 px-3 py-2 text-left text-teal-900 hover:bg-teal-50 disabled:opacity-50"
                      >
                        <span className="block text-sm font-semibold">{p.name}</span>
                        <span className="block text-xs">{p.priceLand} LAND</span>
                      </button>
                    ))
                  )}
                </div>
              </>
            ) : !approved ? (
              <p className="text-xs text-slate-500">Mua gói duy trì sau khi hồ sơ được duyệt.</p>
            ) : null}
          </div>
        </section>
      ) : null}

      <form
        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <h2 className="text-base font-semibold text-slate-900">{partner ? 'Hồ sơ đối tác' : 'Đăng ký đối tác dịch vụ'}</h2>
        {approved ? (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
            Đổi tên, loại hình, mã số thuế hoặc giấy tờ sẽ cần duyệt lại (tạm ẩn tới khi duyệt). Sửa mô tả, số điện thoại,
            khu vực, loại dịch vụ, ảnh cửa hàng được cập nhật ngay.
          </p>
        ) : null}

        <fieldset disabled={suspended} className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-slate-700">Tên cửa hàng / đơn vị</span>
              <input value={businessName} maxLength={160} onChange={(e) => setBusinessName(e.target.value)} className={inputClass} />
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-slate-700">Loại hình</span>
              <select value={partnerType} onChange={(e) => setPartnerType(e.target.value as PartnerType)} className={inputClass}>
                {PARTNER_TYPE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-slate-700">Số điện thoại liên hệ</span>
              <input value={phone} maxLength={20} inputMode="tel" onChange={(e) => setPhone(e.target.value)} className={inputClass} />
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-slate-700">Zalo (không bắt buộc)</span>
              <input value={zalo} maxLength={20} inputMode="tel" onChange={(e) => setZalo(e.target.value)} className={inputClass} />
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-slate-700">Địa chỉ cửa hàng</span>
              <input value={address} maxLength={300} onChange={(e) => setAddress(e.target.value)} className={inputClass} />
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-slate-700">Mã số thuế / số GPKD (nếu có)</span>
              <input value={taxCode} maxLength={40} onChange={(e) => setTaxCode(e.target.value)} className={inputClass} />
            </label>
          </div>

          <label className="block space-y-1.5 text-sm">
            <span className="font-medium text-slate-700">Giới thiệu dịch vụ</span>
            <textarea
              value={description}
              maxLength={2000}
              rows={3}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="VD: Nhận chuyển trọ trọn gói nội thành, có xe tải nhỏ, báo giá trước…"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-100"
            />
          </label>

          <div className="space-y-2 text-sm">
            <span className="font-medium text-slate-700">
              Loại dịch vụ ({categoryIds.length}/{PARTNER_LIMITS.CATEGORIES_MAX})
            </span>
            <div className="flex flex-wrap gap-2">
              {categories.map((c) => {
                const on = categoryIds.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => toggleCategory(c.id)}
                    className={`rounded-full border px-3 py-1.5 text-sm ${
                      on ? 'border-teal-600 bg-teal-50 font-semibold text-teal-900' : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {c.icon ? `${c.icon} ` : ''}
                    {c.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2 text-sm">
            <span className="font-medium text-slate-700">Khu vực hoạt động (xã / phường)</span>
            <WardMultiSelect value={wardIds} onChange={setWardIds} max={PARTNER_LIMITS.WARDS_MAX} />
          </div>

          <div className="space-y-2 text-sm">
            <span className="font-medium text-slate-700">
              Ảnh cửa hàng / nơi làm việc / xe, dụng cụ ({photoCount}/{PARTNER_LIMITS.STORE_PHOTOS_MAX}) — hiển thị công khai
            </span>
            <div className="flex flex-wrap gap-2">
              {keepPhotos.map((url) => (
                <div key={url} className="relative h-24 w-32 overflow-hidden rounded-lg border border-slate-200">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt="Ảnh cửa hàng" className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setKeepPhotos((cur) => cur.filter((x) => x !== url))}
                    className="absolute right-1 top-1 rounded-full bg-white/90 px-1.5 text-xs font-bold text-rose-700 shadow"
                    aria-label="Gỡ ảnh"
                  >
                    ×
                  </button>
                </div>
              ))}
              {newPhotos.map((f, i) => (
                <FilePreview key={`${f.name}-${i}`} file={f} onRemove={() => setNewPhotos((cur) => cur.filter((_, j) => j !== i))} />
              ))}
            </div>
            {photoCount < PARTNER_LIMITS.STORE_PHOTOS_MAX ? (
              <input
                type="file"
                multiple
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  addPhotos(e.target.files);
                  e.target.value = '';
                }}
                className="block text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-teal-50 file:px-3 file:py-1.5 file:font-semibold file:text-teal-700"
              />
            ) : null}
          </div>

          {isPersonal ? (
            <div className="space-y-2 text-sm">
              <span className="font-medium text-slate-700">
                Căn cước công dân <span className="text-rose-600">*</span> — bắt buộc với cá nhân, chỉ quản trị viên xem
              </span>
              <p className="text-xs text-slate-500">Chụp rõ 4 góc, không loá, không che thông tin (ảnh hoặc PDF, ≤ 10MB).</p>
              <div className="flex flex-wrap gap-4">
                <SingleDocSlot
                  label="CCCD mặt trước"
                  keptKey={keepIdFront}
                  onClearKept={() => setKeepIdFront(null)}
                  file={idFront}
                  onFile={setIdFront}
                />
                <SingleDocSlot
                  label="CCCD mặt sau"
                  keptKey={keepIdBack}
                  onClearKept={() => setKeepIdBack(null)}
                  file={idBack}
                  onFile={setIdBack}
                />
              </div>
            </div>
          ) : (
            <div className="space-y-2 text-sm">
              <span className="font-medium text-slate-700">
                Giấy phép kinh doanh <span className="text-rose-600">*</span> ({licenseCount}/{PARTNER_LIMITS.LICENSE_DOCS_MAX}) —
                bắt buộc với cửa hàng / công ty, chỉ quản trị viên xem
              </span>
              <p className="text-xs text-slate-500">
                Giấy chứng nhận đăng ký doanh nghiệp hoặc giấy chứng nhận đăng ký hộ kinh doanh; nhiều trang thì tải từng trang
                (ảnh hoặc PDF, ≤ 10MB).
              </p>
              <MultiDocSlot
                keptKeys={keepLicenses}
                setKeptKeys={setKeepLicenses}
                files={newLicenses}
                setFiles={setNewLicenses}
                max={PARTNER_LIMITS.LICENSE_DOCS_MAX}
                keptLabel="Trang"
              />
            </div>
          )}

          <div className="space-y-2 text-sm">
            <span className="font-medium text-slate-700">
              Giấy tờ bổ sung ({docCount}/{PARTNER_LIMITS.PROOF_DOCS_MAX}) — không bắt buộc, chỉ quản trị viên xem
            </span>
            <p className="text-xs text-slate-500">
              Hợp đồng thuê mặt bằng, hoá đơn dịch vụ đã làm, ảnh biển hiệu có địa chỉ… giúp hồ sơ được duyệt nhanh hơn
              (ảnh hoặc PDF, ≤ 10MB).
            </p>
            <MultiDocSlot
              keptKeys={keepDocs}
              setKeptKeys={setKeepDocs}
              files={newDocs}
              setFiles={setNewDocs}
              max={PARTNER_LIMITS.PROOF_DOCS_MAX}
              keptLabel="Giấy tờ"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
          >
            {saving ? 'Đang gửi…' : partner ? 'Lưu hồ sơ' : 'Gửi hồ sơ đăng ký'}
          </button>
        </fieldset>
      </form>
    </div>
  );
}
