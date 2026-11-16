import { LoginForm } from '@/components/auth';
import { sanitizeNextPath } from '@/lib/post-listing';

export default function LoginPage({
  searchParams,
}: {
  searchParams?: {
    verified?: string;
    reset?: string;
    next?: string;
    openNew?: string;
  };
}) {
  const verified = searchParams?.verified === '1';
  const passwordReset = searchParams?.reset === '1';
  const nextPath = sanitizeNextPath(searchParams?.next);
  const openNew = searchParams?.openNew === '1';

  return (
    <LoginForm
      verified={verified}
      passwordReset={passwordReset}
      nextPath={nextPath}
      openNew={openNew}
    />
  );
}
