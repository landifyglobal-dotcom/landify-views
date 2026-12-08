/**
 * Huy hiệu "Đã xác thực vị trí" — chủ tin đã check-in GPS tại phòng (≤ 50 m, hoặc ≤ 150 m khi GPS sai số lớn)
 * kèm ảnh chụp trực tiếp. Mất huy hiệu khi dời ghim > 50 m hoặc đổi địa chỉ.
 */
export function VerifiedLocationBadge({
  verifiedAt,
  size = 'sm',
  tone = 'light',
  className = '',
}: {
  verifiedAt?: string | null;
  size?: 'xs' | 'sm' | 'md';
  /** overlay: nền đặc trên ảnh bìa */
  tone?: 'light' | 'overlay';
  className?: string;
}) {
  const date = verifiedAt ? new Date(verifiedAt) : null;
  const when =
    date && Number.isFinite(date.getTime())
      ? ` ngày ${date.toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}`
      : '';
  const sizing =
    size === 'xs'
      ? 'px-2 py-0.5 text-[10px] gap-1'
      : size === 'md'
        ? 'px-3 py-1.5 text-xs gap-1.5'
        : 'px-2.5 py-1 text-[11px] gap-1';
  const colors =
    tone === 'overlay' ? 'bg-emerald-600 text-white shadow-sm' : 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200';
  const icon = size === 'md' ? 'h-3.5 w-3.5' : 'h-3 w-3';
  return (
    <span
      className={`inline-flex items-center rounded-full font-bold ${sizing} ${colors} ${className}`}
      title={`Chủ tin đã check-in GPS tại phòng${when} (kèm ảnh chụp trực tiếp)`}
    >
      <svg viewBox="0 0 16 16" className={icon} fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
        <path d="M8 14.5s-5-4.2-5-8.2a5 5 0 0 1 10 0c0 4-5 8.2-5 8.2Z" />
        <path d="m5.8 6.4 1.6 1.6 2.9-3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      Đã xác thực vị trí
    </span>
  );
}
