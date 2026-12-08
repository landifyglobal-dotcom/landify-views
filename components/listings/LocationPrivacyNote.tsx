import { PRIVACY_NOTE_BODY, PRIVACY_NOTE_TITLE } from '@/lib/location-privacy';

/**
 * Ghi chú tin ẩn vị trí (thông tin phụ): "Toạ độ ngẫu nhiên (~N m). Liên hệ môi giới để được xem phòng trực tiếp."
 * Dùng chung panel bản đồ và trang chi tiết tin.
 */
export function LocationPrivacyNote({ radiusM, className = '' }: { radiusM?: number | null; className?: string }) {
  return (
    <p
      role="note"
      className={`flex items-start gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11.5px] leading-snug text-amber-900/90 ${className}`}
    >
      <svg viewBox="0 0 20 20" className="mt-px h-3.5 w-3.5 shrink-0 text-amber-600" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden>
        <circle cx="10" cy="10" r="6.5" strokeDasharray="2.6 2.2" />
        <circle cx="10" cy="10" r="1.6" fill="currentColor" stroke="none" />
      </svg>
      <span className="min-w-0">
        <strong className="font-bold text-amber-950">{PRIVACY_NOTE_TITLE}</strong>
        {radiusM ? ` (~${radiusM} m)` : ''}. {PRIVACY_NOTE_BODY}
      </span>
    </p>
  );
}
