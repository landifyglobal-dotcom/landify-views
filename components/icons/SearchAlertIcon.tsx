/** Icon "Tìm trọ / Đăng ký tìm trọ" (radar) — dùng chung cho bản đồ /maps và nút nổi /tin-dang-tro */
export const SEARCH_ALERT_ICON_PATH = 'M12 12 19 5M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5';

export function SearchAlertIcon({ className = 'h-5 w-5', strokeWidth = 1.8 }: { className?: string; strokeWidth?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      aria-hidden
    >
      <path d={SEARCH_ALERT_ICON_PATH} />
    </svg>
  );
}
