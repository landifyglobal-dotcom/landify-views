import { ListingRichDescription } from '@/components/listings/ListingRichDescription';
import {
  SPECIAL_AMENITIES,
  SPECIAL_AMENITY_NEWLY_BUILT,
  USER_LISTING_STATUS_LABEL,
  posterTypeLabel,
  type UserListing,
} from '@/lib/user-listings';
import { formatAvailableFromLabel, formatListingDate, formatVnd } from '@/lib/sample-room-listings';
import { DeleteListingDetailForm } from '@/components/dashboard/listings/DeleteListingDetailForm';
import { youtubeEmbedUrl } from '@/lib/listing-media';
import { ListingZonesManager } from '@/components/dashboard/listings/ListingZonesManager';
import { ListingContentAssistant } from '@/components/dashboard/listings/ListingContentAssistant';
import { ListingLocationVerifySection } from '@/components/dashboard/listings/ListingLocationVerifySection';
import { VerifiedLocationBadge } from '@/components/listings/VerifiedLocationBadge';
import Image from 'next/image';
import Link from 'next/link';
import { depositSummary, rentalTermRows } from '@/lib/rental-terms';

export function UserListingDetailPanel({ listing }: { listing: UserListing }) {
  const imageItems =
    listing.imageItems && listing.imageItems.length > 0
      ? [...listing.imageItems].sort((a, b) => a.priority - b.priority)
      : listing.images.map((url, priority) => ({ url, priority }));
  const cover = listing.coverImage || imageItems[0]?.url;
  const reviewLinks = listing.reviewLinks ?? [];
  const specialAmenities = SPECIAL_AMENITIES.filter((item) => listing.amenities.includes(item));
  const regularAmenities = listing.amenities.filter(
    (a) => !SPECIAL_AMENITIES.includes(a as (typeof SPECIAL_AMENITIES)[number]),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link href="/dashboard/tin-dang" className="text-sm font-medium text-teal-700 hover:underline">
            ← Danh sách tin đăng
          </Link>
          <h1 className="mt-2 text-2xl font-semibold text-slate-900">{listing.title}</h1>
          <p className="mt-1 text-sm text-slate-600">
            {listing.address} · {listing.area} m² · {formatVnd(listing.price)}/tháng
          </p>
          {listing.locationVerified ? (
            <div className="mt-2">
              <VerifiedLocationBadge verifiedAt={listing.locationVerifiedAt} />
            </div>
          ) : null}
          {specialAmenities.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {specialAmenities.map((item) => (
                <span
                  key={item}
                  className="inline-flex items-center rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800"
                >
                  {item}
                  {item === SPECIAL_AMENITY_NEWLY_BUILT ? (
                    <span className="ml-1 font-semibold text-amber-600">· maps</span>
                  ) : null}
                </span>
              ))}
            </div>
          ) : null}
        </div>
        <span className="rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-semibold text-slate-800">
          {USER_LISTING_STATUS_LABEL[listing.status]}
        </span>
      </div>

      {/* Trợ lý viết nội dung (AI tạo bản nháp; tin chỉ đổi khi chấp nhận) */}
      <ListingContentAssistant listingId={listing.id} />

      {/* Cơ sở nhiều khu / quản lý phòng — chỉ chủ nhà / môi giới bật được */}
      <ListingZonesManager
        listingId={listing.id}
        listingImages={imageItems.map((item) => item.url).filter(Boolean)}
        posterTypeLabel={posterTypeLabel(listing.posterType)}
      />

      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="space-y-5">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            {cover ? (
              <div className="relative aspect-[16/10] bg-slate-100">
                <Image src={cover} alt={listing.title} fill className="object-cover" unoptimized />
                <span className="absolute left-3 top-3 rounded bg-teal-700 px-2 py-1 text-[11px] font-bold text-white">
                  #0 · Ảnh đại diện
                </span>
              </div>
            ) : null}
            {imageItems.length > 1 ? (
              <div className="grid grid-cols-4 gap-2 p-3">
                {imageItems.map((item) => (
                  <div key={`${item.priority}-${item.url}`} className="relative aspect-video overflow-hidden rounded-md bg-slate-100">
                    <Image src={item.url} alt="" fill className="object-cover" unoptimized />
                    <span className="absolute bottom-1 left-1 rounded bg-slate-900/85 px-1.5 text-[10px] font-bold text-white">
                      #{item.priority}
                    </span>
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">Mô tả</h2>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-700"><ListingRichDescription source={listing.descriptionRich ?? listing.description} /></p>
          </section>

          {reviewLinks.length > 0 || listing.videoUrl ? (
            <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">Video</h2>
              {listing.videoUrl ? (
                <video
                  src={listing.videoUrl}
                  controls
                  preload="metadata"
                  playsInline
                  className="aspect-video w-full rounded-lg bg-black"
                />
              ) : null}
              {reviewLinks.map((item) => {
                if (item.platform === 'youtube') {
                  const embed = youtubeEmbedUrl(item.url);
                  return (
                    <div key={item.url} className="space-y-2">
                      <p className="text-xs font-semibold uppercase text-red-600">YouTube</p>
                      {embed ? (
                        <div className="aspect-video overflow-hidden rounded-lg bg-slate-100">
                          <iframe
                            src={embed}
                            title="YouTube review"
                            className="h-full w-full"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                          />
                        </div>
                      ) : (
                        <a href={item.url} target="_blank" rel="noreferrer" className="text-sm text-teal-700 hover:underline">
                          {item.url}
                        </a>
                      )}
                    </div>
                  );
                }
                return (
                  <div key={item.url} className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
                    <p className="text-xs font-semibold uppercase text-slate-900">TikTok</p>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 block truncate text-sm font-medium text-teal-700 hover:underline"
                    >
                      Mở video review trên TikTok →
                    </a>
                  </div>
                );
              })}
            </section>
          ) : null}

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">Tiện nghi</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {specialAmenities.map((a) => (
                <span
                  key={a}
                  className="rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800"
                >
                  {a}
                </span>
              ))}
              {regularAmenities.length === 0 && specialAmenities.length === 0 ? (
                <p className="text-sm text-slate-500">Chưa cập nhật</p>
              ) : (
                regularAmenities.map((a) => (
                  <span
                    key={a}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700"
                  >
                    {a}
                  </span>
                ))
              )}
            </div>
          </section>
        </div>

        <aside className="space-y-4">
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">Thông tin tin</h2>
            <dl className="mt-3 space-y-2.5 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Loại phòng</dt>
                <dd className="font-medium text-slate-900">{listing.roomType}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Người đăng</dt>
                <dd className="font-medium text-slate-900">{posterTypeLabel(listing.posterType)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Đặt cọc</dt>
                <dd className="font-medium text-slate-900">{depositSummary(listing, formatVnd)}</dd>
              </div>
              {rentalTermRows(listing, { omitDeposit: true }).map((row) => (
                <div key={row.key} className="flex justify-between gap-3">
                  <dt className="text-slate-500">{row.label}</dt>
                  <dd className="font-medium text-slate-900">{row.value}</dd>
                </div>
              ))}
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Điện</dt>
                <dd className="font-medium text-slate-900">{formatVnd(listing.electricPrice)}/kWh</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Nước</dt>
                <dd className="font-medium text-slate-900">{formatVnd(listing.waterPrice)}/m³</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Phí DV</dt>
                <dd className="font-medium text-slate-900">{formatVnd(listing.serviceFee)}/tháng</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Nhận phòng</dt>
                <dd className="text-right font-medium text-slate-900">
                  {formatAvailableFromLabel(listing.availableFrom)}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Đăng / hết hạn</dt>
                <dd className="text-right font-medium text-slate-900">
                  {formatListingDate(listing.postedAt)}
                  <br />
                  {formatListingDate(listing.expiresAt)}
                </dd>
              </div>
            </dl>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">Tọa độ GIS</h2>
            <p className="mt-2 font-mono text-sm text-slate-800">
              {listing.lat}, {listing.lng}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {listing.ward}, {listing.district}
            </p>
            <Link
              href={`/maps?lat=${listing.lat}&lng=${listing.lng}`}
              className="mt-3 inline-flex text-sm font-semibold text-teal-700 hover:underline"
            >
              Xem trên bản đồ công khai →
            </Link>
          </section>

          <ListingLocationVerifySection
            listingId={listing.id}
            target={Number.isFinite(listing.lat) && Number.isFinite(listing.lng) ? { lat: listing.lat, lng: listing.lng } : null}
          />

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">Liên hệ</h2>
            <p className="mt-2 text-sm font-medium text-slate-900">{listing.contactName}</p>
            <p className="text-sm text-slate-700">{listing.contactPhone || '—'}</p>
          </section>

          <div className="flex flex-wrap gap-2">
            <Link
              href={`/dashboard/tin-dang/${listing.id}/edit`}
              className="inline-flex rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
            >
              Chỉnh sửa tin
            </Link>
            <DeleteListingDetailForm id={listing.id} title={listing.title} />
          </div>
        </aside>
      </div>
    </div>
  );
}
