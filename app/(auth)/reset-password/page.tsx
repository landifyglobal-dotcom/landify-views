import { ResetPasswordForm } from '@/components/auth';
import { AuthShell } from '@/components/auth/layout/AuthShell';

export default function ResetPasswordPage({
  searchParams,
}: {
  searchParams?: { token?: string };
}) {
  const token = searchParams?.token ?? '';
  return (
    <AuthShell>
      <ResetPasswordForm token={token} />
    </AuthShell>
  );
}
