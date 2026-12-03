import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { BrokerProfilePage, brokerProfileMetadata } from '@/components/profile/BrokerProfilePage';
import { brokerCodeFromSlug } from '@/lib/broker-profile';

type PageProps = { params: { slug: string } };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const code = brokerCodeFromSlug(params.slug);
  return code ? brokerProfileMetadata(code) : { title: 'Hồ sơ môi giới | LANDIFI' };
}

/**
 * Hồ sơ môi giới công khai: /moi-gioi/{ho-ten-khong-dau}-{maCaNhan20}
 * (slug tên sai / link cũ /ho-so/{ma} được middleware chuyển 301 về URL chuẩn)
 */
export default async function BrokerProfileRoute({ params }: PageProps) {
  const code = brokerCodeFromSlug(params.slug);
  if (!code) notFound();
  const page = await BrokerProfilePage({ code });
  if (!page) notFound();
  return page;
}
