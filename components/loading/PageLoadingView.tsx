type PageLoadingViewProps = {
  /** Nhãn ngắn dưới spinner */
  label?: string;
  /** Chiếm toàn màn hình (route loading) hay chỉ vùng content */
  fullScreen?: boolean;
};

export function PageLoadingView({
  label = 'Đang tải…',
  fullScreen = true,
}: PageLoadingViewProps) {
  return (
    <div
      className={
        fullScreen
          ? 'flex min-h-[50vh] w-full flex-col items-center justify-center gap-4 px-6 py-16'
          : 'flex w-full flex-col items-center justify-center gap-3 px-4 py-12'
      }
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div
        className="h-10 w-10 animate-spin rounded-full border-[3px] border-slate-200 border-t-teal-700"
        aria-hidden
      />
      <p className="text-sm font-medium text-slate-600">{label}</p>
    </div>
  );
}
