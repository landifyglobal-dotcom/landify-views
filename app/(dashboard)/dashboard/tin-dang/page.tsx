import { CreateListingForm } from "@/components/dashboard/listings/CreateListingForm";
import { UserListingsBrowser } from "@/components/dashboard/listings/UserListingsBrowser";
import {
  ListingFilterProvider,
  ListingFilterToggleButton,
} from "@/components/dashboard/listings/ListingFilterContext";
import {
  getAmenityGroupsForListingForm,
  getRentalConditionsForListingForm,
  getSpecialAmenitiesForListingForm,
} from "@/app/actions/admin-amenities.actions";
import { getRoomTypesForListingForm } from "@/app/actions/admin-room-types.actions";
import {
  getListingRenewalConfigAction,
  getMyUserListings,
} from "@/app/actions/user-listings.actions";
import { getMyBillingAction } from "@/app/actions/package-billing.actions";
import { getMyProfile } from "@/app/actions/profile.actions";
import { NotificationBanner } from "@/components/ui/NotificationToast";
import { describeEntitlement } from "@/lib/billing";
import Link from "next/link";
import { redirect } from "next/navigation";

/** `ma`: mã tin cần tô sáng — link trong thông báo / email trỏ về `?ma=CODE#tin-CODE` */
type SearchParams = { tab?: string; loi?: string; tb?: string; ma?: string };

export default async function UserListingsPage({
  searchParams,
}: {
  searchParams?: SearchParams;
}) {
  const profile = await getMyProfile();
  if (!profile) redirect("/login");

  // Tin đã xoá không có tab riêng: chủ tin không xem lại / khôi phục được (chỉ quản trị viên)
  const tab = searchParams?.tab === "dang-tin" ? "dang-tin" : "danh-sach";

  const [listings, billing, renewalConfig] = await Promise.all([
    tab === "danh-sach" ? getMyUserListings() : Promise.resolve([]),
    getMyBillingAction(),
    getListingRenewalConfigAction(),
  ]);
  const ent = billing.data?.entitlement ?? null;
  const used = billing.data?.usedListings ?? 0;
  // Gia hạn tính phí: N ngày / X LAND trừ thẳng ví — số dư để báo thiếu LAND trước khi bấm
  const renewal = {
    ...renewalConfig,
    balance: billing.data ? billing.data.wallet.balance : null,
  };
  const quotaFull = ent ? used >= ent.maxListings : false;
  const renewError = String(searchParams?.loi ?? "")
    .trim()
    .slice(0, 300);
  const renewDone = String(searchParams?.tb ?? "")
    .trim()
    .slice(0, 300);
  const [amenityGroups, specialAmenities, rentalConditions, roomTypeOptions] =
    tab === "dang-tin"
      ? await Promise.all([
          getAmenityGroupsForListingForm(),
          getSpecialAmenitiesForListingForm(),
          getRentalConditionsForListingForm(),
          getRoomTypesForListingForm(),
        ])
      : [[], [], { pairs: [], preferences: [] }, []];

  return (
    <ListingFilterProvider>
      <div className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-[var(--dash-fg)]">
              Danh sách tin đăng
            </h1>
            {/* Gói đang dùng + hạn mức: ngay dưới tiêu đề */}
            {ent ? (
              <div
                className={`mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border px-3 py-1.5 text-sm ${
                  quotaFull
                    ? "border-amber-200 bg-amber-50 text-amber-900"
                    : "border-slate-200 bg-white text-slate-700"
                }`}
              >
                <span>
                  <strong>
                    {used}/{ent.maxListings} tin
                  </strong>{" "}
                  · {describeEntitlement(ent)}
                  {quotaFull
                    ? " — đã dùng hết suất, mua / nâng gói để đăng thêm."
                    : ""}
                </span>
                <Link
                  href="/dashboard/billing"
                  className="font-semibold whitespace-nowrap text-teal-700 hover:underline"
                >
                  {ent.isFree ? "Mua gói" : "Gia hạn / đổi gói"}
                </Link>
              </div>
            ) : null}
          </div>
          {tab === "danh-sach" ? (
            <div className="flex items-center gap-2">
              {listings.length > 0 ? <ListingFilterToggleButton /> : null}
              <Link
                href="/dashboard/tin-dang?tab=dang-tin"
                className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
              >
                + Đăng tin
              </Link>
            </div>
          ) : null}
        </div>

        {renewError ? (
          <NotificationBanner tone="error" message={renewError} />
        ) : null}
        {renewDone ? (
          <NotificationBanner tone="success" message={renewDone} />
        ) : null}
        <nav className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-2 shadow-sm">
          <Link
            href="/dashboard/tin-dang"
            className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
              tab === "danh-sach"
                ? "bg-teal-700 text-white"
                : "text-slate-700 hover:bg-slate-100"
            }`}
          >
            Danh sách tin
          </Link>
          <Link
            href="/dashboard/tin-dang?tab=dang-tin"
            className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
              tab === "dang-tin"
                ? "bg-teal-700 text-white"
                : "text-slate-700 hover:bg-slate-100"
            }`}
          >
            Đăng tin mới
          </Link>
        </nav>

        {tab === "dang-tin" ? (
          <CreateListingForm
            defaultContactName={profile.fullname}
            defaultContactPhone={profile.phone}
            amenityGroups={amenityGroups}
            specialAmenities={specialAmenities}
            rentalConditions={rentalConditions}
            roomTypeOptions={roomTypeOptions}
            needsPosterRoleSelection={Boolean(profile.needsPosterRoleSelection)}
            lockedPosterRole={profile.posterRole ?? null}
            brokerLevel={profile.brokerLevel ?? 0}
          />
        ) : (
          <UserListingsBrowser
            listings={listings}
            renewal={renewal}
            focusCode={String(searchParams?.ma ?? "")
              .trim()
              .slice(0, 40)}
          />
        )}
      </div>
    </ListingFilterProvider>
  );
}
