import { parseTypeCodes, ServiceMapContent } from '@/components/sos/ServiceMapContent';
import { PUBLIC_SERVICE_MAP_PATH } from '@/lib/support-contacts';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Bản đồ dịch vụ công Cần Thơ — Công an, cứu hộ, UBND, cơ quan nhà nước | LANDIFY',
  description:
    'Bản đồ dịch vụ công TP. Cần Thơ: Công an, cứu hộ, UBND xã / phường, cơ quan nhà nước, công chứng… Tìm đơn vị gần bạn, xem giờ làm việc, gọi điện và chỉ đường.',
  alternates: { canonical: PUBLIC_SERVICE_MAP_PATH },
};

/** Bản đồ dịch vụ công: mọi loại đơn vị */
export default function PublicServiceMapPage({ searchParams }: { searchParams: { loai?: string } }) {
  return <ServiceMapContent variant="all" initialTypeCodes={parseTypeCodes(searchParams.loai)} />;
}
