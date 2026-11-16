'use client';

type TopProgressBarProps = {
  active: boolean;
};

/** Thanh progress mỏng ở đỉnh trang khi đang chuyển route hoặc gọi API. */
export function TopProgressBar({ active }: TopProgressBarProps) {
  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-[300] h-[3px] overflow-hidden"
      aria-hidden={!active}
    >
      <div
        className={[
          'h-full w-full origin-left bg-gradient-to-r from-[#0f4f44] via-[#0F766E] to-[#7dd3c0] shadow-[0_0_10px_rgba(26,122,104,0.45)] transition-opacity duration-200',
          active ? 'opacity-100 animate-app-progress' : 'opacity-0',
        ].join(' ')}
      />
    </div>
  );
}
