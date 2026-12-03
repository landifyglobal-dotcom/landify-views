'use client';

import {
  approveServicePartnerAction,
  reinstateServicePartnerAction,
  rejectServicePartnerAction,
  setServicePartnerFreeAction,
  suspendServicePartnerAction,
} from '@/app/actions/service-partners.actions';
import { NotificationBanner } from '@/components/ui/NotificationToast';
import {
  categoryLabel,
  formatDate,
  partnerDocUrl,
  partnerRequiresIdCard,
  PARTNER_STATUS_LABEL,
  PARTNER_STATUS_TONE,
  wardName,
  type AdminServicePartner,
  type ServiceCategory,
} from '@/lib/service-partners';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

const inputClass = 'h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-teal-600 focus:outline-none';

/** Ảnh / PDF giấy tờ riêng tư — mở qua route kiểm quyền admin */
function DocThumb({ docKey, label }: { docKey: string; label: string }) {
  const url = partnerDocUrl(docKey);
  return (
    <figure className="space-y-1">
      <a href={url} target="_blank" rel="noreferrer" title="Mở file gốc">
        {docKey.endsWith('.pdf') ? (
          <span className="flex aspect-[4/3] items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-teal-700 hover:bg-slate-100">
            📄 Mở PDF
          </span>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={url}
            alt={label}
            referrerPolicy="no-referrer"
            className="aspect-[4/3] w-full rounded-lg border border-slate-200 bg-slate-50 object-contain"
          />
        )}
      </a>
      <figcaption className="text-[11px] text-slate-600">{label}</figcaption>
    </figure>
  );
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="font-medium text-slate-900">{value || '—'}</dd>
    </div>
  );
}

/**
 * Ô cấu hình miễn phí hiển thị — dùng khi duyệt và khi chỉnh sau.
 * Admin chọn dịch vụ nào (trong số đối tác đăng ký) được hiển thị miễn phí;
 * dịch vụ không chọn chỉ hiển thị khi đối tác mua gói duy trì.
 */
function FreeFields({
  isFree,
  setIsFree,
  freeCats,
  setFreeCats,
  registered,
  categories,
  freeUntil,
  setFreeUntil,
  freeNote,
  setFreeNote,
}: {
  isFree: boolean;
  setIsFree: (v: boolean) => void;
  freeCats: number[];
  setFreeCats: (v: number[]) => void;
  registered: number[];
  categories: ServiceCategory[];
  freeUntil: string;
  setFreeUntil: (v: string) => void;
  freeNote: string;
  setFreeNote: (v: string) => void;
}) {
  const toggle = (id: number) =>
    setFreeCats(freeCats.includes(id) ? freeCats.filter((x) => x !== id) : [...freeCats, id]);
  return (
    <div className="space-y-2 rounded-xl bg-emerald-50 p-3">
      <label className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
        <input
          type="checkbox"
          checked={isFree}
          onChange={(e) => {
            setIsFree(e.target.checked);
            // Lần đầu bật: chọn sẵn mọi dịch vụ, admin bỏ bớt nếu chỉ miễn phí một phần
            if (e.target.checked && freeCats.length === 0) setFreeCats(registered);
          }}
          className="accent-emerald-700"
        />
        Miễn phí hiển thị (không cần mua gói)
      </label>
      {isFree ? (
        <>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-900">
              <span className="font-semibold">
                Dịch vụ được miễn phí ({freeCats.length}/{registered.length})
              </span>
              <span className="space-x-2">
                <button type="button" onClick={() => setFreeCats(registered)} className="font-semibold underline">
                  Chọn hết
                </button>
                <button type="button" onClick={() => setFreeCats([])} className="font-semibold underline">
                  Bỏ hết
                </button>
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {registered.map((id) => {
                const on = freeCats.includes(id);
                return (
                  <label
                    key={id}
                    className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${
                      on ? 'border-emerald-600 bg-white font-semibold text-emerald-900' : 'border-emerald-200 text-slate-600'
                    }`}
                  >
                    <input type="checkbox" checked={on} onChange={() => toggle(id)} className="accent-emerald-700" />
                    {categoryLabel(categories, id)}
                  </label>
                );
              })}
            </div>
            <p className="text-[11px] text-emerald-800">
              Dịch vụ không chọn chỉ được giới thiệu khi đối tác còn hạn gói duy trì.
            </p>
          </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="block space-y-1 text-xs">
            <span className="text-emerald-900">Miễn phí đến ngày (trống = không thời hạn)</span>
            <input
              type="date"
              value={freeUntil}
              min={new Date().toISOString().slice(0, 10)}
              onChange={(e) => setFreeUntil(e.target.value)}
              className={inputClass}
            />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="text-emerald-900">Lý do (nội bộ)</span>
            <input value={freeNote} maxLength={500} onChange={(e) => setFreeNote(e.target.value)} placeholder="VD: Công ty liên kết" className={inputClass} />
          </label>
        </div>
        </>
      ) : null}
    </div>
  );
}

export function AdminServicePartnerDetail({
  item,
  categories,
}: {
  item: AdminServicePartner;
  categories: ServiceCategory[];
}) {
  const router = useRouter();
  const [note, setNote] = useState('');
  const [reason, setReason] = useState('');
  const [isFree, setIsFree] = useState(item.isFree);
  const [freeCats, setFreeCats] = useState<number[]>(item.freeCategoryIds ?? []);
  const [freeUntil, setFreeUntil] = useState(item.freeUntil ? item.freeUntil.slice(0, 10) : '');
  const [freeNote, setFreeNote] = useState(item.freeNote ?? '');
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const run = (fn: () => Promise<{ ok: boolean; error: string | null }>, ok: string) => {
    setError(null);
    setMessage(null);
    start(async () => {
      const r = await fn();
      if (!r.ok) setError(r.error);
      else {
        setMessage(ok);
        setReason('');
        router.refresh();
      }
    });
  };
  const free = { isFree, freeCategoryIds: freeCats, freeUntil: freeUntil || null, freeNote };
  const freeProps = {
    isFree,
    setIsFree,
    freeCats,
    setFreeCats,
    registered: item.categoryIds,
    categories,
    freeUntil,
    setFreeUntil,
    freeNote,
    setFreeNote,
  };
  const freeInvalid = isFree && freeCats.length === 0;
  /** Giấy tờ bắt buộc theo loại hình — khớp missingRequiredDocs() phía Nest */
  const missingDocs = partnerRequiresIdCard(item.partnerType)
    ? !item.idCardFrontKey || !item.idCardBackKey
    : item.licenseKeys.length === 0;

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center gap-2">
        <h1 className="text-xl font-semibold text-slate-900">
          #{item.id} — {item.businessName}
        </h1>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${PARTNER_STATUS_TONE[item.status]}`}>
          {PARTNER_STATUS_LABEL[item.status]}
        </span>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${item.visible ? 'bg-teal-100 text-teal-800' : 'bg-slate-100 text-slate-600'}`}>
          {item.visible ? 'Đang hiển thị' : 'Không hiển thị'}
        </span>
      </header>

      <NotificationBanner tone="error" message={error} />
      <NotificationBanner tone="success" message={message} />

      <section className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:grid-cols-3">
        <dl className="grid content-start gap-3 text-sm">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Thông tin</h2>
          <Field label="Loại hình" value={item.partnerTypeLabel} />
          <Field label="Điện thoại / Zalo" value={[item.phone, item.zalo].filter(Boolean).join(' · ')} />
          <Field label="Địa chỉ" value={item.address} />
          <Field label="MST / GPKD" value={item.taxCode} />
          <Field
            label="Tài khoản"
            value={item.account ? `${item.account.fullname ?? ''} (#${item.account.id}) · ${item.account.email ?? item.account.phone ?? ''}` : `#${item.accountId}`}
          />
          <Field label="Gửi / cập nhật" value={`${formatDate(item.createdAt, true)} / ${formatDate(item.updatedAt, true)}`} />
          <Field
            label="Phí duy trì"
            value={
              [
                item.freeActive
                  ? `Miễn phí ${item.freeCategoryIds.length}/${item.categoryIds.length} dịch vụ${item.freeUntil ? ` đến ${formatDate(item.freeUntil)}` : ' (không thời hạn)'}`
                  : null,
                item.paidUntil ? `Gói hạn ${formatDate(item.paidUntil)}` : !item.freeActive ? 'Chưa mua gói' : null,
              ]
                .filter(Boolean)
                .join(' · ')
            }
          />
          {item.reviewNote ? <Field label="Ghi chú duyệt" value={item.reviewNote} /> : null}
        </dl>

        <div className="space-y-3 text-sm lg:col-span-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Dịch vụ & khu vực</h2>
          <div className="flex flex-wrap gap-1">
            {item.categoryIds.map((id) => (
              <span
                key={id}
                className={`rounded-full px-2 py-0.5 text-xs ${
                  item.visibleCategoryIds.includes(id) ? 'bg-teal-100 text-teal-900' : 'bg-slate-100 text-slate-600'
                }`}
                title={item.visibleCategoryIds.includes(id) ? 'Đang hiển thị' : 'Chưa hiển thị'}
              >
                {categoryLabel(categories, id)}
                {item.freeActive && item.freeCategoryIds.includes(id) ? ' · miễn phí' : ''}
              </span>
            ))}
          </div>
          <p className="text-xs text-slate-600">
            {item.wardIds.length} xã / phường: {item.wardIds.map(wardName).join(', ')}
          </p>
          {item.description ? <p className="whitespace-pre-line text-slate-700">{item.description}</p> : null}

          <h2 className="pt-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Ảnh cửa hàng (công khai)</h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {item.storePhotoUrls.map((url) => (
              <a key={url} href={url} target="_blank" rel="noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt="Ảnh cửa hàng" className="aspect-[4/3] w-full rounded-lg border border-slate-200 object-cover" />
              </a>
            ))}
          </div>

          {partnerRequiresIdCard(item.partnerType) ? (
            <>
              <h2 className="pt-2 text-sm font-semibold uppercase tracking-wide text-slate-500">
                Căn cước công dân (bắt buộc với cá nhân)
              </h2>
              {!item.idCardFrontKey || !item.idCardBackKey ? (
                <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
                  Thiếu ảnh CCCD {!item.idCardFrontKey ? 'mặt trước' : ''}
                  {!item.idCardFrontKey && !item.idCardBackKey ? ' và ' : ''}
                  {!item.idCardBackKey ? 'mặt sau' : ''} — yêu cầu đối tác bổ sung trước khi duyệt.
                </p>
              ) : null}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {item.idCardFrontKey ? <DocThumb docKey={item.idCardFrontKey} label="CCCD mặt trước" /> : null}
                {item.idCardBackKey ? <DocThumb docKey={item.idCardBackKey} label="CCCD mặt sau" /> : null}
              </div>
            </>
          ) : (
            <>
              <h2 className="pt-2 text-sm font-semibold uppercase tracking-wide text-slate-500">
                Giấy phép kinh doanh (bắt buộc với cửa hàng / công ty)
              </h2>
              {item.licenseKeys.length === 0 ? (
                <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
                  Thiếu giấy phép kinh doanh / GCN đăng ký hộ kinh doanh — yêu cầu đối tác bổ sung trước khi duyệt.
                </p>
              ) : null}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {item.licenseKeys.map((key, i) => (
                  <DocThumb key={key} docKey={key} label={`Giấy phép — trang ${i + 1}`} />
                ))}
              </div>
            </>
          )}

          <h2 className="pt-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Giấy tờ bổ sung</h2>
          {item.proofDocKeys.length === 0 ? <p className="text-xs text-slate-500">Không có.</p> : null}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {item.proofDocKeys.map((key, i) => (
              <DocThumb key={key} docKey={key} label={`Giấy tờ ${i + 1}`} />
            ))}
          </div>
        </div>
      </section>

      {item.status === 'PENDING' || item.status === 'REJECTED' ? (
        <section className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:grid-cols-2">
          <div className="space-y-2">
            <h2 className="font-semibold text-slate-900">Duyệt hồ sơ</h2>
            <FreeFields {...freeProps} />
            <input value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} placeholder="Ghi chú duyệt (không bắt buộc)" className={inputClass} />
            <button
              type="button"
              disabled={pending || freeInvalid || missingDocs}
              title={
                missingDocs
                  ? 'Hồ sơ thiếu giấy tờ bắt buộc — từ chối kèm lý do để đối tác bổ sung'
                  : freeInvalid
                    ? 'Chọn ít nhất 1 dịch vụ được miễn phí'
                    : undefined
              }
              onClick={() => run(() => approveServicePartnerAction(item.id, { note, ...free }), 'Đã duyệt hồ sơ.')}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              Duyệt
              {isFree
                ? freeCats.length === item.categoryIds.length
                  ? ' + miễn phí'
                  : ` + miễn phí ${freeCats.length}/${item.categoryIds.length} dịch vụ`
                : ''}
            </button>
          </div>
          {item.status === 'PENDING' ? (
            <div className="space-y-2">
              <h2 className="font-semibold text-slate-900">Từ chối</h2>
              <textarea
                value={reason}
                maxLength={1000}
                rows={3}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Lý do gửi cho đối tác (VD: ảnh cửa hàng không rõ, giấy tờ không khớp tên)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none"
              />
              <button
                type="button"
                disabled={pending || !reason.trim()}
                onClick={() => run(() => rejectServicePartnerAction(item.id, reason), 'Đã từ chối và báo cho đối tác.')}
                className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                Từ chối
              </button>
            </div>
          ) : null}
        </section>
      ) : null}

      {item.status === 'APPROVED' ? (
        <section className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="font-semibold text-slate-900">Miễn phí hiển thị</h2>
            <FreeFields {...freeProps} />
            <button
              type="button"
              disabled={pending || freeInvalid}
              onClick={() => run(() => setServicePartnerFreeAction(item.id, free), 'Đã cập nhật miễn phí hiển thị.')}
              className="rounded-lg bg-slate-800 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              Lưu
            </button>
          </div>
          <div className="space-y-2 rounded-2xl border border-rose-200 bg-rose-50 p-5">
            <h2 className="font-semibold text-rose-900">Tạm ngưng đối tác</h2>
            <p className="text-xs text-rose-800">Ẩn khỏi gợi ý và danh bạ, đối tác không gia hạn / sửa hồ sơ được. Hạn gói giữ nguyên.</p>
            <textarea
              value={reason}
              maxLength={1000}
              rows={2}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Lý do (gửi cho đối tác)"
              className="w-full rounded-lg border border-rose-300 bg-white px-3 py-2 text-sm focus:outline-none"
            />
            <button
              type="button"
              disabled={pending || !reason.trim()}
              onClick={() => {
                if (window.confirm('Tạm ngưng đối tác này?')) {
                  run(() => suspendServicePartnerAction(item.id, reason), 'Đã tạm ngưng đối tác.');
                }
              }}
              className="rounded-lg bg-rose-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              Tạm ngưng
            </button>
          </div>
        </section>
      ) : null}

      {item.status === 'SUSPENDED' ? (
        <button
          type="button"
          disabled={pending}
          onClick={() => run(() => reinstateServicePartnerAction(item.id), 'Đã bỏ tạm ngưng.')}
          className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
        >
          Bỏ tạm ngưng
        </button>
      ) : null}
    </div>
  );
}
