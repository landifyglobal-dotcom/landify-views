import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { BrokerProfilePage, brokerProfileMetadata } from '@/components/profile/BrokerProfilePage';

type PageProps = { params: { code: string } };

/** Link cũ — canonical trỏ về /moi-gioi/{ho-ten}-{ma} (middleware đã chuyển 301 khi hồ sơ tồn tại) */
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  return brokerProfileMetadata(params.code);
}

/** Hồ sơ cá nhân công khai theo mã cá nhân 20 ký tự — chỉ hiện khi chủ hồ sơ đã bật công khai */
export default async function PersonalProfilePublicPage({ params }: PageProps) {
  const page = await BrokerProfilePage({ code: params.code });
  if (!page) notFound();
  return page;
}
