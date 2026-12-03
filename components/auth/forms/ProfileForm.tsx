'use client';

import { ProfileFormState, updateProfileAction } from '@/app/actions/profile.actions';
import { StatusAlert } from '@/components/ui/StatusAlert';
import { cn } from '@/lib/cn';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFormState, useFormStatus } from 'react-dom';

const INITIAL_STATE: ProfileFormState = { error: null, message: null };

type ProfileFormProps = {
  email: string;
  fullname: string;
  phone: string;
  avatarUrl?: string | null;
  publicCode?: string | null;
  /** CCCD/CMND đã che — API không trả số đầy đủ */
  idNumberMasked?: string | null;
  gender?: string | null;
};


const inputClass =
  'h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-100 disabled:cursor-not-allowed disabled:bg-slate-100';
const labelClass = 'mb-1 block text-xs font-semibold text-slate-700';

function Req() {
  return <span className="text-rose-600"> *</span>;
}

function initialsFromName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase();
}

function PhoneIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={className} aria-hidden="true">
      <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z" />
    </svg>
  );
}

function MailIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M2 6.5A2.5 2.5 0 0 1 4.5 4h15A2.5 2.5 0 0 1 22 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 17.5v-11Zm2.3-.3 7.1 5.2a1 1 0 0 0 1.2 0l7.1-5.2a.5.5 0 0 0-.2-.2h-15a.5.5 0 0 0-.2.2Z" />
    </svg>
  );
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="h-9 min-w-[140px] rounded-lg bg-amber-400 px-6 text-sm font-bold text-white shadow-sm transition hover:bg-amber-500 disabled:opacity-60"
    >
      {pending ? 'Đang lưu…' : 'Lưu thay đổi'}
    </button>
  );
}

export function ProfileForm({
  email,
  fullname,
  phone,
  avatarUrl = null,
  publicCode = null,
  idNumberMasked = null,
  gender = null,
}: ProfileFormProps) {
  const [state, formAction] = useFormState(updateProfileAction, INITIAL_STATE);
  const fileRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(avatarUrl || null);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [clearIdNumber, setClearIdNumber] = useState(false);

  useEffect(() => {
    if (!removeAvatar) setPreviewUrl(avatarUrl || null);
  }, [avatarUrl, removeAvatar]);


  const initials = useMemo(() => initialsFromName(fullname), [fullname]);
  const phoneLocked = Boolean(phone);

  return (
    <form action={formAction} className="space-y-4">
      {/* ---------- Thẻ đầu: ảnh đại diện + liên hệ ---------- */}
      <section className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="relative h-16 w-16 shrink-0">
          <div className="h-16 w-16 overflow-hidden rounded-full bg-slate-100 ring-2 ring-white">
            {previewUrl && !removeAvatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={previewUrl} alt="Ảnh đại diện" className="h-full w-full object-cover" />
            ) : (
              <span className="flex h-full w-full items-center justify-center text-lg font-bold text-slate-400">
                {initials}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            aria-label="Đổi ảnh đại diện"
            className="absolute -bottom-1 -right-1 inline-flex h-7 w-7 items-center justify-center rounded-full bg-amber-400 text-slate-800 shadow ring-2 ring-white hover:bg-amber-500"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4" aria-hidden="true">
              <path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.6l1.2-1.8A1.5 1.5 0 0 1 10.6 3.5h2.8a1.5 1.5 0 0 1 1.3.7L15.9 6h1.6A2.5 2.5 0 0 1 20 8.5v8a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5v-8Z" />
              <circle cx="12" cy="12.5" r="3.2" />
            </svg>
          </button>
          <input
            ref={fileRef}
            id="profile-avatar"
            name="avatar"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/jpg"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              setRemoveAvatar(false);
              if (!file) {
                setPreviewUrl(avatarUrl || null);
                return;
              }
              setPreviewUrl(URL.createObjectURL(file));
            }}
          />
          <input type="hidden" name="currentAvatarUrl" value={avatarUrl || ''} />
          <input type="hidden" name="removeAvatar" value={removeAvatar ? '1' : '0'} />
        </div>

        <div className="min-w-0 flex-1 space-y-0.5">
          <p className="truncate text-base font-bold text-slate-900">{fullname || 'Chưa có tên'}</p>
          {phone ? (
            <p className="flex items-center gap-2 text-sm text-slate-600">
              <PhoneIcon className="h-4 w-4 text-slate-500" /> {phone}
            </p>
          ) : null}
          <p className="flex items-center gap-2 text-sm text-slate-600">
            <MailIcon className="h-4 w-4 text-slate-500" /> {email}
          </p>
          {publicCode ? (
            <p className="text-xs text-slate-400" title="Mã định danh công khai 20 ký tự">
              Mã định danh: <span className="font-mono font-semibold text-slate-600">{publicCode}</span>
            </p>
          ) : null}
        </div>

        <div className="flex flex-col items-end gap-1.5">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400 px-3 py-1.5 text-xs font-semibold text-amber-600 hover:bg-amber-50"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4" aria-hidden="true">
              <rect x="3" y="4" width="18" height="16" rx="2" />
              <circle cx="9" cy="10" r="2" />
              <path d="m21 16-5-5-9 9" />
            </svg>
            Đổi ảnh
          </button>
          {previewUrl && !removeAvatar ? (
            <button
              type="button"
              onClick={() => {
                setRemoveAvatar(true);
                setPreviewUrl(null);
                if (fileRef.current) fileRef.current.value = '';
              }}
              className="text-xs font-semibold text-rose-600 hover:underline"
            >
              Xoá ảnh
            </button>
          ) : null}
        </div>
      </section>

      {/* ---------- Thông tin cá nhân (địa chỉ & giới thiệu nằm ở tab Hồ sơ cá nhân) ---------- */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <h2 className="text-base font-bold text-slate-900">Thông tin cá nhân</h2>
        <p className="mt-0.5 text-xs text-slate-500">Các thông tin có dấu * là thông tin bắt buộc.</p>

        <div className="mt-4 grid gap-x-4 gap-y-3 md:grid-cols-2">
          <div>
            <label htmlFor="profile-fullname" className={labelClass}>
              Họ tên
              <Req />
            </label>
            <input
              id="profile-fullname"
              name="fullname"
              defaultValue={fullname}
              required
              maxLength={120}
              placeholder="Nhập họ tên"
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="profile-id-number" className={labelClass}>
              CCCD/CMND
            </label>
            <input
              id="profile-id-number"
              name="idNumber"
              inputMode="numeric"
              autoComplete="off"
              maxLength={12}
              pattern="\d{9}|\d{12}"
              title="12 chữ số (CCCD) hoặc 9 chữ số (CMND)"
              placeholder={
                idNumberMasked && !clearIdNumber ? `Đã lưu: ${idNumberMasked} — nhập số mới để thay` : 'Nhập số CCCD/CMND'
              }
              onChange={(e) => {
                e.currentTarget.value = e.currentTarget.value.replace(/\D/g, '');
                if (e.currentTarget.value) setClearIdNumber(false);
              }}
              className={inputClass}
            />
            <input type="hidden" name="clearIdNumber" value={clearIdNumber ? '1' : '0'} />
            {idNumberMasked ? (
              <p className="mt-1 text-[11px] text-slate-500">
                {clearIdNumber ? (
                  <>
                    Số đã lưu sẽ bị xoá khi bấm Lưu.{' '}
                    <button type="button" onClick={() => setClearIdNumber(false)} className="font-semibold text-teal-700 hover:underline">
                      Hoàn tác
                    </button>
                  </>
                ) : (
                  <>
                    Để trống để giữ số đã lưu ·{' '}
                    <button type="button" onClick={() => setClearIdNumber(true)} className="font-semibold text-rose-600 hover:underline">
                      Xoá số đã lưu
                    </button>
                  </>
                )}
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor="profile-email" className={labelClass}>
              Email
              <Req />
            </label>
            <input id="profile-email" name="email" type="email" defaultValue={email} required className={inputClass} />
          </div>

          <div>
            <label htmlFor="profile-phone" className={labelClass}>
              Số điện thoại
              <Req />
            </label>
            <div className="relative">
              <PhoneIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                id="profile-phone"
                name="phone"
                type="tel"
                defaultValue={phone}
                required
                readOnly={phoneLocked}
                placeholder="Nhập số điện thoại"
                title={phoneLocked ? 'Số điện thoại đăng ký — không đổi tại đây' : undefined}
                className={cn(inputClass, 'pl-9', phoneLocked && 'cursor-not-allowed bg-slate-100 text-slate-700')}
              />
            </div>
          </div>

          <fieldset className="md:col-span-2">
            <legend className={labelClass}>Giới tính</legend>
            <div className="flex gap-2">
              {[
                { value: 'male', label: 'Nam' },
                { value: 'female', label: 'Nữ' },
              ].map((g) => (
                <label
                  key={g.value}
                  className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-slate-300 px-3 text-sm text-slate-700 has-[:checked]:border-amber-400 has-[:checked]:bg-amber-50"
                >
                  <input
                    type="radio"
                    name="gender"
                    value={g.value}
                    defaultChecked={gender === g.value}
                    className="h-4 w-4 accent-amber-500"
                  />
                  {g.label}
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        {state.error ? (
          <div className="mt-4">
            <StatusAlert status={false} message={state.error} />
          </div>
        ) : state.message ? (
          <div className="mt-4">
            <StatusAlert status message={state.message} />
          </div>
        ) : null}

        <div className="mt-5 flex justify-end">
          <SubmitButton />
        </div>
      </section>
    </form>
  );
}
