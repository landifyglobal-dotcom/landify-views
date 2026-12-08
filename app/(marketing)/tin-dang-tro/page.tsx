import type { Metadata } from 'next';
import { RoomListingsBrowse } from '@/components/listings/RoomListingsBrowse';
import { getAmenityFilterGroupsForPublic } from '@/app/actions/admin-amenities.actions';
import { getPublicListings } from '@/app/actions/user-listings.actions';
import { getPublicBrokerDirectory } from '@/app/actions/personal-profile.actions';
import { BrokerProfilesSection } from '@/components/listings/BrokerProfilesSection';
import { getAccessToken } from '@/lib/cookies';
import { describeBrowseQuery, parseBrowseUrlQuery } from '@/lib/listing-keywords';

type PageProps = { searchParams: Record<string, string | string[] | undefined> };

const DEFAULT_TITLE = 'Tin đăng trọ Cần Thơ | LANDIFI';
const DEFAULT_DESCRIPTION =
  'Danh sách tin đăng phòng trọ tại Cần Thơ: tìm kiếm theo từ khóa, lọc giá, diện tích, loại phòng, khu vực và tiện nghi.';

export function generateMetadata({ searchParams }: PageProps): Metadata {
  // Danh sách đã lọc từ từ khoá tin đăng (vd ?phuong=Ninh Kiều&gia=2000000-3000000) → tiêu đề theo bộ lọc
  const query = parseBrowseUrlQuery(searchParams);
  const label = query ? describeBrowseQuery(query) : null;
  if (!label) return { title: DEFAULT_TITLE, description: DEFAULT_DESCRIPTION };
  return {
    title: `${label} — Tin đăng trọ Cần Thơ | LANDIFI`,
    description: `Tin đăng ${label.toLocaleLowerCase('vi')} tại Cần Thơ. ${DEFAULT_DESCRIPTION}`,
  };
}

export default async function TinDangTroPage({ searchParams }: PageProps) {
  const [listings, amenityFilters, brokers] = await Promise.all([
    getPublicListings({ limit: 100 }),
    getAmenityFilterGroupsForPublic(),
    getPublicBrokerDirectory(),
  ]);
  const isLoggedIn = Boolean(getAccessToken());
  const samples = listings.map((item) => {
    const {
      ownerAccountId: _o,
      status: _s,
      createdAt: _c,
      updatedAt: _u,
      coverImage: _ci,
      imageItems: _ii,
      reviewLinks: _rl,
      videoUrl: _vu,
      isNewlyBuilt: _nb,
      mapPriority: _mp,
      street: _st,
      houseNumber: _hn,
      ...sample
    } = item;
    return sample;
  });

  return (
    <>
      <RoomListingsBrowse
        listings={samples}
        isLoggedIn={isLoggedIn}
        amenityFilterGroups={amenityFilters.groups}
        specialAmenityLabels={amenityFilters.specialLabels}
        urlQuery={parseBrowseUrlQuery(searchParams)}
        afterListings={<BrokerProfilesSection brokers={brokers} />}
      />
    </>
  );
}
