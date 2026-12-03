import Link from 'next/link';

/**
 * Hồ sơ cá nhân bị khoá: chỉ môi giới đã xác thực thành công mới được tạo / công khai.
 * Thu hồi xác thực → trang công khai tự ẩn.
 */
export function PersonalProfileLocked({ posterRole }: { posterRole: string | null }) {
  const isBroker = posterRole === 'moi_gioi';
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm sm:p-8">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-50 text-amber-600">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-7 w-7" aria-hidden="true">
          <rect x="5" y="11" width="14" height="10" rx="2" />
          <path d="M8 11V8a4 4 0 0 1 8 0v3" />
        </svg>
      </div>
      <h2 className="mt-4 text-lg font-bold text-slate-900">Hồ sơ cá nhân dành cho môi giới đã xác thực</h2>
      <p className="mx-auto mt-2 max-w-lg text-sm text-slate-600">
        Trang hồ sơ công khai (danh thiếp số + toàn bộ tin đăng theo mã cá nhân) chỉ mở sau khi bạn{' '}
        <strong>xác thực môi giới thành công</strong>. Huy hiệu xác thực giúp khách hàng tin tưởng hơn khi liên hệ.
      </p>
      <ol className="mx-auto mt-5 max-w-md space-y-2 text-left text-sm text-slate-700">
        <li className="flex gap-2">
          <span className={isBroker ? 'text-emerald-600' : 'text-slate-400'}>{isBroker ? '✓' : '1.'}</span>
          <span>
            Vai trò đăng tin là <strong>Môi giới</strong>
            {isBroker ? '' : ' (chọn khi đăng tin lần đầu)'}
          </span>
        </li>
        <li className="flex gap-2">
          <span className="text-slate-400">2.</span>
          <span>
            Gửi hồ sơ <strong>Xác thực môi giới</strong> (CCCD, chứng chỉ hành nghề nếu có) và chờ duyệt
          </span>
        </li>
        <li className="flex gap-2">
          <span className="text-slate-400">3.</span>
          <span>Quay lại đây để soạn và công khai hồ sơ cá nhân</span>
        </li>
      </ol>
      <Link
        href="/dashboard/xac-thuc-moi-gioi"
        className="mt-6 inline-flex h-10 items-center rounded-lg bg-amber-500 px-5 text-sm font-bold text-white hover:bg-amber-600"
      >
        Xác thực môi giới →
      </Link>
    </section>
  );
}
