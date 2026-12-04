import { getAmenityFilterGroupsForPublic } from '@/app/actions/admin-amenities.actions';
import { getPublicNearbyPlacesForMap } from '@/app/actions/nearby-places.actions';
import { getSupportContactsAction, getSupportContactTypesAction } from '@/app/actions/support-contacts.actions';
import { RoomListingsMap } from '@/components/maps/RoomListingsMap';
import { getAccessToken } from '@/lib/cookies';
import { loadMapAccount } from '@/lib/server/map-account';
import { EMERGENCY_MAP_TYPE_CODES } from '@/lib/support-contacts';
import { Suspense } from 'react';

const NO_LISTINGS: never[] = [];

/** ?loai=cong_an,cuu_ho → mã phân loại lọc sẵn */
export function parseTypeCodes(raw: string | string[] | undefined): string[] {
  return String((Array.isArray(raw) ? raw[0] : raw) ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Bản đồ dịch vụ công dùng chung bản đồ tin đăng (nền, thanh công cụ, panel) — dữ liệu tin đăng thay bằng
 * điểm Công an, cứu hộ, UBND…
 * - `all`: mọi loại đơn vị đang bật (/maps/dich-vu-cong)
 * - `emergency`: chỉ Công an + Cứu hộ (/maps/dich-vu-cong/khan-cap)
 */
async function ServiceMapData({
  variant,
  initialTypeCodes,
  autoLocate,
}: {
  variant: 'all' | 'emergency';
  initialTypeCodes: string[];
  autoLocate: boolean;
}) {
  const isLoggedIn = Boolean(getAccessToken());
  const [allTypes, { items }, utilities, amenityFilters, account] = await Promise.all([
    getSupportContactTypesAction(),
    getSupportContactsAction({}),
    getPublicNearbyPlacesForMap({ maxItems: 2000 }),
    getAmenityFilterGroupsForPublic(),
    isLoggedIn ? loadMapAccount() : Promise.resolve(null),
  ]);
  const types = variant === 'emergency' ? allTypes.filter((t) => EMERGENCY_MAP_TYPE_CODES.includes(t.code)) : allTypes;
  const typeIds = new Set(types.map((t) => t.id));
  const contacts = variant === 'emergency' ? items.filter((c) => typeIds.has(c.typeId)) : items;
  return (
    <RoomListingsMap
      listings={NO_LISTINGS}
      utilities={utilities}
      isLoggedIn={isLoggedIn}
      amenityFilterGroups={amenityFilters.groups}
      specialAmenityLabels={amenityFilters.specialLabels}
      account={account}
      emergency={{ variant, contacts, types, initialTypeCodes, autoLocate }}
    />
  );
}

export function ServiceMapContent({
  variant,
  initialTypeCodes,
  autoLocate = false,
}: {
  variant: 'all' | 'emergency';
  initialTypeCodes: string[];
  /** ?vitri=1 → tự định vị người dùng và zoom tới */
  autoLocate?: boolean;
}) {
  return (
    <Suspense
      key={`${variant}:${initialTypeCodes.join(',')}`}
      fallback={
        <div className="flex min-h-[100svh] items-center justify-center bg-[#f4f8f6] text-sm font-medium text-slate-600">
          {variant === 'emergency' ? 'Đang tải bản đồ khẩn cấp…' : 'Đang tải bản đồ dịch vụ công…'}
        </div>
      }
    >
      <ServiceMapData variant={variant} initialTypeCodes={initialTypeCodes} autoLocate={autoLocate} />
    </Suspense>
  );
}
