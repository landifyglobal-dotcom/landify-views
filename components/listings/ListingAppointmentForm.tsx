'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState, useTransition } from 'react';

import {
  createAppointmentAction,
  getAppointmentFormDataAction,
  type AppointmentFormData,
} from '@/app/actions/listing-appointments.actions';
import { TurnstileWidget, type TurnstileHandle } from '@/components/security/TurnstileWidget';
import { TURNSTILE_ACTION_BOOK_VIEWING, TURNSTILE_SITE_KEY } from '@/lib/turnstile';

const VN_TZ = 'Asia/Ho_Chi_Minh';
const MIN_LEAD_MS = 30 * 60 * 1000;
const MAX_DAYS_AHEAD = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

const inputClass =
  'h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-[#115E59] focus:ring-1 focus:ring-[#115E59] disabled:bg-slate-100';
const labelClass = 'block text-xs font-semibold text-slate-700';

/** Khung giờ 08:00–20:00, mỗi 30 phút. */
const ALL_SLOTS = Array.from({ length: 25 }, (_, i) => {
  const minutes = 8 * 60 + i * 30;
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
});

function vnDateString(date: Date) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: VN_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function toIso(date: string, time: string) {
  return `${date}T${time}:00+07:00`;
}

function availableSlots(date: string) {
  const earliest = Date.now() + MIN_LEAD_MS;
  return ALL_SLOTS.filter((slot) => new Date(toIso(date, slot)).getTime() >= earliest);
}

function formatWhen(date: string, time: string) {
  const [y, m, d] = date.split('-');
  return `${time} ngày ${d}/${m}/${y}`;
}

export function ListingAppointmentForm({
  listingId,
  zoneCode,
  isLoggedIn,
}: {
  listingId: string;
  /** Tin đang hiển thị theo khu trên bản đồ → chọn sẵn khu này */
  zoneCode?: string;
  isLoggedIn: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<AppointmentFormData | null>(null);
  const [loading, startLoading] = useTransition();
  const [submitting, startSubmit] = useTransition();

  const [bounds, setBounds] = useState({ minDate: '', maxDate: '' });
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [zoneId, setZoneId] = useState('');
  const [roomId, setRoomId] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [token, setToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [booked, setBooked] = useState<string | null>(null);
  const turnstileRef = useRef<TurnstileHandle>(null);

  useEffect(() => {
    setOpen(false);
    setData(null);
    setBooked(null);
    setError(null);
  }, [listingId]);

  const slots = useMemo(() => (date ? availableSlots(date) : []), [date]);
  const ready = data?.ok ? data : null;
  const zones = ready?.zones ?? [];
  const rooms = zones.find((zone) => zone.id === zoneId)?.rooms ?? [];
  const noRooms = Boolean(ready?.isMultiZone && zones.length === 0);

  const openForm = () => {
    // Tính khi mở form để không giữ ngày cũ nếu trang đã mở lâu
    const now = new Date();
    const today = vnDateString(now);
    const earliest =
      availableSlots(today).length > 0 ? today : vnDateString(new Date(now.getTime() + DAY_MS));
    setBounds({
      minDate: earliest,
      maxDate: vnDateString(new Date(now.getTime() + (MAX_DAYS_AHEAD - 1) * DAY_MS)),
    });
    setOpen(true);
    setError(null);
    setBooked(null);
    setDate(earliest);
    setTime('');
    setRoomId('');
    setToken(null);
    startLoading(async () => {
      const res = await getAppointmentFormDataAction(listingId);
      setData(res);
      if (!res.ok) return;
      setFullName((v) => v || res.fullName);
      setPhone((v) => v || res.phone);
      const preset = res.zones.find((zone) => zone.code === zoneCode) ?? res.zones[0];
      setZoneId(preset?.id ?? '');
    });
  };

  const changeDate = (next: string) => {
    setDate(next);
    if (next && !availableSlots(next).includes(time)) setTime('');
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!date || !time) return setError('Vui lòng chọn ngày và giờ đến.');
    if (ready?.isMultiZone && !roomId) return setError('Vui lòng chọn phòng muốn xem.');
    if (fullName.trim().length < 2) return setError('Vui lòng nhập họ tên.');
    if (!phone.trim()) return setError('Vui lòng nhập số điện thoại.');
    if (!token) return setError('Vui lòng xác minh bạn không phải robot.');
    setError(null);
    startSubmit(async () => {
      const res = await createAppointmentAction(
        {
          listingId,
          roomId: ready?.isMultiZone ? roomId : null,
          fullName: fullName.trim(),
          phone: phone.trim(),
          scheduledAt: toIso(date, time),
        },
        token,
      );
      if (res.ok) {
        setBooked(formatWhen(date, time));
        setOpen(false);
        return;
      }
      setError(res.error);
      turnstileRef.current?.reset(); // token chỉ dùng được 1 lần
    });
  };

  if (booked) {
    return (
      <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
        <p className="font-semibold">Đã gửi yêu cầu đặt lịch</p>
        <p className="mt-1 text-xs leading-relaxed">
          {isLoggedIn
            ? `Lịch hẹn lúc ${booked} đang chờ chủ nhà xác nhận. Bạn sẽ nhận thông báo khi có phản hồi.`
            : `Lịch hẹn lúc ${booked} đã được gửi. Chủ nhà sẽ liên hệ qua số điện thoại bạn đã nhập để xác nhận.`}
        </p>
        {isLoggedIn ? (
          <Link
            href="/dashboard/lich-hen?tab=mine"
            className="mt-2 inline-block text-xs font-semibold underline-offset-2 hover:underline"
          >
            Xem lịch hẹn của tôi
          </Link>
        ) : null}
      </div>
    );
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={openForm}
        className="mt-2 flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-[#115E59]/40 bg-white px-3 text-[13px] font-semibold text-[#115E59] transition hover:border-[#115E59] hover:bg-[#F0FDFA]"
      >
        <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0" fill="none" aria-hidden>
          <rect x="3" y="4.5" width="14" height="12.5" rx="2" stroke="currentColor" strokeWidth="1.6" />
          <path d="M3 8.5h14M7 2.8v3.2M13 2.8v3.2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
        Đặt lịch xem phòng
      </button>
    );
  }

  const closeButton = (
    <button
      type="button"
      onClick={() => setOpen(false)}
      className="text-xs font-semibold text-slate-500 hover:underline"
    >
      Đóng
    </button>
  );

  if (loading || !data) {
    return (
      <p className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
        Đang tải thông tin đặt lịch…
      </p>
    );
  }

  if (!data.ok || data.isOwner || noRooms) {
    const message = !data.ok
      ? data.error
      : data.isOwner
        ? 'Đây là tin của bạn nên không thể đặt lịch.'
        : 'Hiện không còn phòng trống để đặt lịch xem.';
    return (
      <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
        <p className="text-xs text-slate-700">{message}</p>
        <div className="mt-1">{closeButton}</div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mt-3 space-y-3 rounded-xl border border-teal-100 bg-[#F0FDFA] p-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-bold text-[#115E59]">Đặt lịch xem phòng</p>
        {closeButton}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <label className={labelClass}>
          Ngày đến
          <input
            type="date"
            required
            min={bounds.minDate}
            max={bounds.maxDate}
            value={date}
            onChange={(e) => changeDate(e.target.value)}
            className={`${inputClass} mt-1`}
          />
        </label>
        <label className={labelClass}>
          Giờ đến
          <select
            required
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className={`${inputClass} mt-1`}
          >
            <option value="">Chọn giờ</option>
            {slots.map((slot) => (
              <option key={slot} value={slot}>
                {slot}
              </option>
            ))}
          </select>
        </label>
      </div>

      {data.isMultiZone ? (
        <div className="grid grid-cols-2 gap-2">
          <label className={labelClass}>
            Khu
            <select
              value={zoneId}
              onChange={(e) => {
                setZoneId(e.target.value);
                setRoomId('');
              }}
              className={`${inputClass} mt-1`}
            >
              {zones.map((zone) => (
                <option key={zone.id} value={zone.id}>
                  {`Khu ${zone.code}${zone.name ? ` · ${zone.name}` : ''}`}
                </option>
              ))}
            </select>
          </label>
          <label className={labelClass}>
            Phòng còn trống
            <select
              required
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              className={`${inputClass} mt-1`}
            >
              <option value="">Chọn phòng</option>
              {rooms.map((room) => (
                <option key={room.id} value={room.id}>
                  {room.floor != null ? `${room.code} · Tầng ${room.floor}` : room.code}
                </option>
              ))}
            </select>
          </label>
        </div>
      ) : null}

      <label className={labelClass}>
        Họ tên
        <input
          required
          maxLength={100}
          autoComplete="name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          className={`${inputClass} mt-1`}
        />
      </label>
      <label className={labelClass}>
        Số điện thoại
        <input
          required
          type="tel"
          inputMode="tel"
          maxLength={20}
          autoComplete="tel"
          placeholder="0912345678"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className={`${inputClass} mt-1`}
        />
      </label>

      <TurnstileWidget
        ref={turnstileRef}
        siteKey={TURNSTILE_SITE_KEY}
        action={TURNSTILE_ACTION_BOOK_VIEWING}
        onToken={setToken}
        appearance="interaction-only"
      />

      {error ? <p className="text-xs font-medium text-rose-600">{error}</p> : null}

      <button
        type="submit"
        disabled={submitting || !token}
        className="flex h-9 w-full items-center justify-center rounded-lg bg-[#115E59] px-3 text-[13px] font-semibold text-white transition hover:brightness-110 disabled:opacity-60"
      >
        {submitting ? 'Đang gửi…' : token ? 'Gửi yêu cầu đặt lịch' : 'Đang xác minh…'}
      </button>
    </form>
  );
}
