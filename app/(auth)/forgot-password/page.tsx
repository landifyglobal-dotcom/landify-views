import { ForgotPasswordForm } from '@/components/auth';
import { AuthShell } from '@/components/auth/layout/AuthShell';

export default function ForgotPasswordPage() {
  return (
    <AuthShell>
      <ForgotPasswordForm />
    </AuthShell>
  );
}
