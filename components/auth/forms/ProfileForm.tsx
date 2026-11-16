'use client';

import {
  ProfileFormState,
  updateProfileAction,
} from '@/app/actions/profile.actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { StatusAlert } from '@/components/ui/StatusAlert';
import { useEffect, useMemo, useState } from 'react';
import { useFormState } from 'react-dom';

const INITIAL_STATE: ProfileFormState = { error: null, message: null };

type ProfileFormProps = {
  email: string;
  fullname: string;
  phone: string;
  avatarUrl?: string | null;
  publicCode?: string | null;
};

function initialsFromName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase();
}

export function ProfileForm({
  email,
  fullname,
  phone,
  avatarUrl = null,
  publicCode = null,
}: ProfileFormProps) {
  const [state, formAction] = useFormState(updateProfileAction, INITIAL_STATE);
  const [previewUrl, setPreviewUrl] = useState<string | null>(avatarUrl || null);
  const [removeAvatar, setRemoveAvatar] = useState(false);

  useEffect(() => {
    if (!removeAvatar) setPreviewUrl(avatarUrl || null);
  }, [avatarUrl, removeAvatar]);

  const initials = useMemo(() => initialsFromName(fullname), [fullname]);

  return (
    <form action={formAction} className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="space-y-3 rounded-lg border border-slate-100 bg-slate-50/80 p-4">
        <Label>Ảnh đại diện</Label>
        <div className="flex flex-wrap items-center gap-4">
          <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full border-2 border-white bg-[#115E59] shadow-sm">
            {previewUrl && !removeAvatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={previewUrl} alt="Ảnh đại diện" className="h-full w-full object-cover" />
            ) : (
              <span className="flex h-full w-full items-center justify-center text-lg font-bold text-white">
                {initials}
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-2">
            <Input
              id="profile-avatar"
              name="avatar"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/jpg"
              className="cursor-pointer file:mr-3 file:rounded-md file:border-0 file:bg-[#115E59] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
              onChange={(event) => {
                const file = event.target.files?.[0];
                setRemoveAvatar(false);
                if (!file) {
                  setPreviewUrl(avatarUrl || null);
                  return;
                }
                const objectUrl = URL.createObjectURL(file);
                setPreviewUrl(objectUrl);
              }}
            />
            <p className="text-xs text-slate-500">
              JPG, PNG hoặc WebP · tối đa 5MB. Hiển thị trong phần liên hệ tin đăng để tăng uy tín.
            </p>
            {(avatarUrl || previewUrl) && !removeAvatar ? (
              <button
                type="button"
                className="text-xs font-semibold text-rose-600 hover:underline"
                onClick={() => {
                  setRemoveAvatar(true);
                  setPreviewUrl(null);
                  const input = document.getElementById('profile-avatar') as HTMLInputElement | null;
                  if (input) input.value = '';
                }}
              >
                Xóa ảnh đại diện
              </button>
            ) : null}
          </div>
        </div>
        <input type="hidden" name="currentAvatarUrl" value={avatarUrl || ''} />
        <input type="hidden" name="removeAvatar" value={removeAvatar ? '1' : '0'} />
      </div>

      {publicCode ? (
        <div className="space-y-1.5 rounded-lg border border-slate-100 bg-slate-50/80 px-4 py-3">
          <Label>Mã định danh</Label>
          <p className="font-mono text-sm font-semibold tracking-wide text-slate-800">{publicCode}</p>
          <p className="text-xs text-slate-500">
            Mã 20 ký tự duy nhất — dùng để nhận diện tài khoản và trang tin công khai của bạn.
          </p>
        </div>
      ) : null}

      <div className="space-y-1.5">
        <Label htmlFor="profile-email">Email</Label>
        <Input id="profile-email" name="email" defaultValue={email} type="email" required />
        <p className="text-xs text-slate-500">
          Khi đổi email, hệ thống sẽ gửi email xác thực cho địa chỉ mới.
        </p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="profile-fullname">Họ và tên</Label>
        <Input id="profile-fullname" name="fullname" defaultValue={fullname} required />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="profile-phone">Số điện thoại</Label>
        <Input id="profile-phone" name="phone" defaultValue={phone} type="tel" />
      </div>

      <Button type="submit" size="md">
        Lưu thay đổi
      </Button>

      {state.error ? (
        <StatusAlert status={false} message={state.error} />
      ) : state.message ? (
        <StatusAlert status message={state.message} />
      ) : null}
    </form>
  );
}
