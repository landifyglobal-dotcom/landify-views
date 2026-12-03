'use client';

import {
  isNotificationSoundEnabled,
  onNotificationSoundPrefChange,
  playNotificationSound,
  setNotificationSoundEnabled,
  type NotificationSoundKind,
} from '@/lib/notification-sound';
import { cn } from '@/lib/cn';
import { useEffect, useState } from 'react';

/** Bật / tắt âm thanh khi có thông báo trong lúc đang mở trang (lưu theo trình duyệt này) + nghe thử */
export function NotificationSoundSetting() {
  const [on, setOn] = useState(true);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    setOn(isNotificationSoundEnabled());
    return onNotificationSoundPrefChange(setOn);
  }, []);

  const toggle = () => {
    const next = !on;
    setOn(next);
    setNotificationSoundEnabled(next);
    setNote(null);
    // Bật lên → phát luôn 1 lần để người dùng nghe (cũng là lần mở khoá âm thanh của trình duyệt)
    if (next) void playNotificationSound('default', true);
  };

  const preview = async (kind: NotificationSoundKind) => {
    const ok = await playNotificationSound(kind, true);
    setNote(ok ? null : 'Trình duyệt chưa cho phát âm thanh — kiểm tra âm lượng / tab có bị tắt tiếng không.');
  };

  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-800">🔊 Âm thanh thông báo</p>
        <p className="text-xs text-slate-500">
          Phát tiếng chuông khi có thông báo lúc đang mở LANDIFY. Thông báo quan trọng (⚡ Gửi ngay) có âm riêng.
        </p>
        {note ? <p className="mt-1 text-xs text-amber-700">{note}</p> : null}
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => void preview('default')}
          className="h-8 rounded-lg px-2 text-xs font-semibold text-teal-700 hover:bg-teal-50"
        >
          ▶ Nghe thử
        </button>
        <button
          type="button"
          onClick={() => void preview('urgent')}
          className="h-8 rounded-lg px-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"
        >
          ▶ Quan trọng
        </button>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label="Âm thanh thông báo"
          onClick={toggle}
          className={cn(
            'relative h-6 w-11 shrink-0 rounded-full transition focus-visible:ring-2 focus-visible:ring-teal-300 focus-visible:outline-none',
            on ? 'bg-teal-700' : 'bg-slate-300',
          )}
        >
          <span
            className={cn(
              'absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all',
              on ? 'left-[22px]' : 'left-0.5',
            )}
          />
        </button>
      </div>
    </div>
  );
}
