'use client';

export function BellIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 1.5h-15L6 16.5Z" />
      <path d="M10 20.5a2 2 0 0 0 4 0" />
    </svg>
  );
}

/** Nút chuông trên rail trái (máy tính) — đặt cùng cụm với nút tài khoản. */
export function MapNotificationRailButton({
  unread,
  active,
  onClick,
}: {
  unread: number;
  active: boolean;
  onClick: () => void;
}) {
  const label = unread > 0 ? `Thông báo (${unread} chưa đọc)` : 'Thông báo';
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative inline-flex h-10 w-10 items-center justify-center rounded-xl transition ${
        active ? 'bg-amber-50 text-amber-600 ring-1 ring-amber-200' : 'text-slate-500 hover:bg-slate-100'
      }`}
      title={label}
      aria-label={label}
      aria-pressed={active}
    >
      <BellIcon />
      {unread > 0 ? (
        <span className="absolute -top-0.5 -right-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white ring-2 ring-white">
          {unread > 99 ? '99+' : unread}
        </span>
      ) : null}
    </button>
  );
}
