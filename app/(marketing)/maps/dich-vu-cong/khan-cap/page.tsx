import { parseTypeCodes, ServiceMapContent } from '@/components/sos/ServiceMapContent';
import { EMERGENCY_MAP_PATH } from '@/lib/support-contacts';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Bản đồ khẩn cấp Cần Thơ — Công an, cứu hộ gần bạn | LANDIFY',
  description:
    'Bản đồ khẩn cấp TP. Cần Thơ: các điểm Công an xã / phường và đội cứu hộ, cứu nạn. Tìm đơn vị gần bạn, gọi trực ban và chỉ đường nhanh.',
  alternates: { canonical: EMERGENCY_MAP_PATH },
};

/** Chế độ khẩn cấp: chỉ Công an + Cứu hộ */
export default function EmergencyMapPage({ searchParams }: { searchParams: { loai?: string; vitri?: string } }) {
  return (
    <ServiceMapContent
      variant="emergency"
      initialTypeCodes={parseTypeCodes(searchParams.loai)}
      autoLocate={searchParams.vitri === '1'}
    />
  );
}
