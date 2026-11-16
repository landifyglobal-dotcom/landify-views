import { AuthContinueClient } from '@/components/auth/AuthContinueClient';
import { sanitizeNextPath } from '@/lib/post-listing';

export default function AuthContinuePage({
  searchParams,
}: {
  searchParams?: { to?: string; openNew?: string; fallback?: string };
}) {
  const to = sanitizeNextPath(searchParams?.to) || '/dashboard';
  const openNew = searchParams?.openNew === '1';
  const fallback =
    sanitizeNextPath(searchParams?.fallback) ||
    (to.startsWith('/admin') ? '/admin' : '/dashboard');

  return <AuthContinueClient to={to} openNew={openNew} fallback={fallback} />;
}
