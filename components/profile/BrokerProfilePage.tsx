import type { Metadata } from 'next';

import {
  getPublicPersonalProfile,
  resolveAreaNames,
  type PublicPersonalProfile,
} from '@/app/actions/personal-profile.actions';
import { getAmenityFilterGroupsForPublic } from '@/app/actions/admin-amenities.actions';
import { getPublicListingsByUser } from '@/app/actions/user-listings.actions';
import { PersonalProfileView } from '@/components/profile/PersonalProfileView';
import { siteUrl } from '@/lib/articles';
import { brokerLevelText, brokerProfilePath, BROKER_DIRECTORY_PATH } from '@/lib/broker-profile';
import { getAccessToken } from '@/lib/cookies';
import { toProfileListingCards } from '@/lib/profile-listings';

/** Hồ sơ + khu vực hiển thị (khu vực hoạt động tự khai, không có thì phường/tỉnh của tài khoản) */
async function loadProfile(code: string) {
  const profile = await getPublicPersonalProfile(code);
  if (!profile) return null;
  const area = profile.serviceArea
    ? { province: null, ward: null }
    : await resolveAreaNames(profile.provinceId, profile.wardId);
  const serviceArea = profile.serviceArea || [area.ward, area.province].filter(Boolean).join(', ') || '';
  return { profile, serviceArea };
}

function roleText(p: PublicPersonalProfile) {
  return p.posterRole === 'moi_gioi' && p.brokerLevel >= 1 ? brokerLevelText(p.brokerLevel) : 'Hồ sơ cá nhân';
}

/**
 * SEO hồ sơ: tiêu đề "Môi giới {Họ tên} – {chức danh}", mô tả có khu vực / kinh nghiệm / số tin,
 * canonical /moi-gioi/{ho-ten}-{ma}. Hồ sơ chưa hoàn thiện → noindex (vẫn xem được qua link).
 */
export async function brokerProfileMetadata(code: string): Promise<Metadata> {
  const loaded = await loadProfile(code);
  if (!loaded) return { title: 'Hồ sơ môi giới | LANDIFI', robots: { index: false, follow: true } };
  const { profile: p, serviceArea } = loaded;
  const { total } = await getPublicListingsByUser(p.accountId, { limit: 1 });
  const path = brokerProfilePath({ fullname: p.fullname, publicCode: p.publicCode });
  const isBroker = p.posterRole === 'moi_gioi';
  const title = `${isBroker ? 'Môi giới ' : ''}${p.fullname}${p.headline ? ` – ${p.headline}` : ''} | LANDIFI`;
  const parts = [
    `${p.fullname} – ${roleText(p).toLowerCase()}${serviceArea ? ` tại ${serviceArea}` : ''}`,
    p.yearsExperience ? `${p.yearsExperience} năm kinh nghiệm` : '',
    total > 0 ? `${total} tin cho thuê đang hiển thị` : '',
  ].filter(Boolean);
  const description = `${parts.join(' · ')}. ${p.bio ? `${p.bio.replace(/\s+/g, ' ').slice(0, 90)}… ` : ''}Xem hồ sơ, tin đăng và liên hệ trực tiếp trên LANDIFI.`.slice(0, 300);
  return {
    title,
    description,
    alternates: { canonical: path },
    robots: p.complete ? undefined : { index: false, follow: true },
    openGraph: {
      type: 'profile',
      title,
      description,
      url: path,
      images: p.avatarUrl ? [{ url: p.avatarUrl, alt: p.fullname }] : undefined,
    },
  };
}

/** Dữ liệu có cấu trúc: Person (môi giới) + BreadcrumbList */
function jsonLd(p: PublicPersonalProfile, serviceArea: string, url: string) {
  const base = siteUrl();
  const person: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: p.fullname,
    url,
    jobTitle: p.headline || roleText(p),
    ...(p.avatarUrl ? { image: p.avatarUrl.startsWith('/') ? `${base}${p.avatarUrl}` : p.avatarUrl } : {}),
    ...(p.bio ? { description: p.bio.slice(0, 500) } : {}),
    ...(p.phone ? { telephone: p.phone } : {}),
    ...(serviceArea ? { areaServed: serviceArea } : {}),
    ...(p.officeAddress
      ? { workLocation: { '@type': 'Place', address: { '@type': 'PostalAddress', streetAddress: p.officeAddress, addressCountry: 'VN' } } }
      : {}),
    ...(p.brokerCertificateNumber
      ? {
          hasCredential: {
            '@type': 'EducationalOccupationalCredential',
            credentialCategory: 'Chứng chỉ hành nghề môi giới bất động sản',
            identifier: p.brokerCertificateNumber,
          },
        }
      : {}),
    knowsAbout: ['Cho thuê phòng trọ', 'Nhà cho thuê', 'Bất động sản Cần Thơ'],
  };
  const breadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: `${base}/` },
      { '@type': 'ListItem', position: 2, name: 'Môi giới', item: `${base}${BROKER_DIRECTORY_PATH}` },
      { '@type': 'ListItem', position: 3, name: p.fullname, item: url },
    ],
  };
  return [person, breadcrumb];
}

/** Trang hồ sơ cá nhân công khai (dùng cho /moi-gioi/{ho-ten}-{ma} và link cũ /ho-so/{ma}) */
export async function BrokerProfilePage({ code }: { code: string }) {
  const loaded = await loadProfile(code);
  if (!loaded) return null;
  const { profile, serviceArea } = loaded;
  const [{ items, total }, amenityFilters] = await Promise.all([
    getPublicListingsByUser(profile.accountId, { limit: 100 }),
    getAmenityFilterGroupsForPublic(),
  ]);
  const listings = toProfileListingCards(items);
  const url = `${siteUrl()}${brokerProfilePath({ fullname: profile.fullname, publicCode: profile.publicCode })}`;

  return (
    <>
      {jsonLd(profile, serviceArea, url).map((data, i) => (
        <script
          key={i}
          type="application/ld+json"
          // JSON-LD: thoát "<" để không đóng thẻ script sớm
          dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
        />
      ))}
      <PersonalProfileView
        profile={{ ...profile, serviceArea }}
        listings={listings}
        listingTotal={total || listings.length}
        amenityFilterGroups={amenityFilters.groups}
        specialAmenityLabels={amenityFilters.specialLabels}
        isLoggedIn={Boolean(getAccessToken())}
      />
    </>
  );
}
