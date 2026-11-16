import { MaintenanceGate } from '@/components/layout/MaintenanceGate';

export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen">
      <MaintenanceGate>{children}</MaintenanceGate>
    </div>
  );
}
