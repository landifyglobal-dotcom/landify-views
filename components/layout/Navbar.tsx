import { AppLogo } from '@/components/layout/AppLogo';
import Link from 'next/link';

export function Navbar() {
  return (
    <header className="border-b bg-white">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <AppLogo variant="full" size="lg" />
        <div className="flex items-center gap-4 text-sm">
          <Link href="/pricing">Bảng giá</Link>
          <Link href="/docs">Tài liệu</Link>
          <Link href="/about">Giới thiệu</Link>
          <Link href="/login">Đăng nhập</Link>
          <Link
            href="/register"
            className="rounded bg-brand-600 px-3 py-1.5 text-white"
          >
            Đăng ký
          </Link>
        </div>
      </nav>
    </header>
  );
}
