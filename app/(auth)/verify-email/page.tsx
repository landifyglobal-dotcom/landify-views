import { VerifyEmailNotice } from '@/components/auth';
import { AuthShell } from '@/components/auth/layout/AuthShell';

export default function VerifyEmailPage({
  searchParams,
}: {
  searchParams?: { email?: string; status?: string };
}) {
  const email = searchParams?.email ?? '';
  const status = searchParams?.status ?? '';

  return (
    <AuthShell>
      <VerifyEmailNotice email={email} status={status} />
    </AuthShell>
  );
}
