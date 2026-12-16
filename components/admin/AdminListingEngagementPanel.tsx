import type { AdminListingEngagementStats } from '@/app/actions/admin-listings.actions';
import { StatsDonut } from '@/components/admin/StatsDonut';
import { colorMapByTotal, STATS_OTHER_COLOR } from '@/lib/stats-palette';
import Link from 'next/link';

function BucketList({
  title,
  items,
  empty = 'Chưa có dữ liệu',
  limit = 6,
  barClass = 'bg-teal-600/80',
}: {
  title: string;
  items: Array<{ label: string; count: number }>;
  empty?: string;
  limit?: number;
  barClass?: string;
}) {
  const max = Math.max(1, ...items.map((item) => item.count));
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
        {title}
      </p>
      {items.length === 0 ? (
        <p className="mt-2 text-xs text-slate-400">{empty}</p>
      ) : (
        <ul className="mt-2 space-y-1.5">
          {items.slice(0, limit).map((item) => (
            <li key={`${title}-${item.label}`} className="space-y-0.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-medium text-slate-700">{item.label}</span>
                <span className="shrink-0 tabular-nums font-semibold text-slate-900">
                  {item.count.toLocaleString('vi-VN')}
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full ${barClass}`}
                  style={{ width: `${Math.max(6, (item.count / max) * 100)}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function mapBuckets(
  rows: AdminListingEngagementStats['views']['byRoomType'],
  kind: 'room' | 'price' | 'district' | 'poster' | 'area',
) {
  return rows.map((row) => ({
    label:
      kind === 'room'
        ? row.roomTypeName || row.label || 'Không rõ'
        : kind === 'district'
          ? row.districtName || row.label || 'Không rõ'
          : kind === 'poster'
            ? row.label || row.posterType || 'Không rõ'
            : row.label || row.key || 'Không rõ',
    count: row.count,
  }));
}

type Bucket = { label: string; count: number };

/** Dòng cho biểu đồ tròn; màu lấy theo nhãn từ bảng màu dùng chung giữa các biểu đồ cùng chiều dữ liệu */
function donutRows(items: Bucket[], colors: Map<string, string>) {
  return items.map((item) => ({
    key: item.label,
    label: item.label,
    value: item.count,
    color: colors.get(item.label) ?? STATS_OTHER_COLOR,
  }));
}

export function AdminListingEngagementPanel({
  stats,
  variant = 'full',
  showLinkToFull = false,
}: {
  stats: AdminListingEngagementStats;
  /** compact: dashboard; full: trang thống kê */
  variant?: 'compact' | 'full';
  showLinkToFull?: boolean;
}) {
  const isFull = variant === 'full';
  const limit = isFull ? 12 : 5;

  const viewRooms = mapBuckets(stats.views.byRoomType, 'room');
  const viewPrices = mapBuckets(stats.views.byPriceBand, 'price');
  const viewAreas = mapBuckets(stats.views.byAreaBand, 'area');
  const viewDistricts = mapBuckets(stats.views.byDistrict, 'district');
  const viewPosters = mapBuckets(stats.views.byPosterType, 'poster');
  const interestRooms = mapBuckets(stats.interest.byRoomType, 'room');
  const interestPrices = mapBuckets(stats.interest.byPriceBand, 'price');
  const interestDistricts = mapBuckets(stats.interest.byDistrict, 'district');
  const roomColors = colorMapByTotal(viewRooms, interestRooms);
  const priceColors = colorMapByTotal(viewPrices, interestPrices);
  const districtColors = colorMapByTotal(viewDistricts, interestDistricts);

  return (
    <section className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 shadow-sm">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 sm:text-base">
            Thống kê xem & quan tâm
          </h2>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {stats.days} ngày gần nhất · snapshot loại phòng / khoảng giá lúc xem hoặc lưu
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
          <span>
            <strong className="text-teal-800">
              {stats.views.total.toLocaleString('vi-VN')}
            </strong>{' '}
            lượt xem
          </span>
          <span className="text-slate-300">|</span>
          <span>
            <strong className="text-emerald-700">
              {stats.interest.total.toLocaleString('vi-VN')}
            </strong>{' '}
            lượt quan tâm
          </span>
          {showLinkToFull ? (
            <Link
              href="/admin/listing-stats"
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50"
            >
              Xem chi tiết →
            </Link>
          ) : null}
        </div>
      </div>

      <div
        className={[
          'mt-3 grid gap-3',
          isFull ? 'sm:grid-cols-2 xl:grid-cols-4' : 'sm:grid-cols-2 xl:grid-cols-4',
        ].join(' ')}
      >
        <BucketList
          title="Xem theo loại phòng"
          items={viewRooms}
          limit={limit}
          barClass="bg-teal-600/80"
        />
        <BucketList
          title="Xem theo khoảng giá"
          items={viewPrices}
          limit={limit}
          barClass="bg-teal-500/80"
        />
        <BucketList
          title="Quan tâm theo loại phòng"
          items={interestRooms}
          limit={limit}
          barClass="bg-emerald-500/80"
        />
        <BucketList
          title="Quan tâm theo khoảng giá"
          items={interestPrices}
          limit={limit}
          barClass="bg-teal-500/80"
        />
      </div>

      {isFull ? (
        <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <BucketList
            title="Xem theo diện tích"
            items={viewAreas}
            limit={limit}
            barClass="bg-teal-600/80"
          />
          <BucketList
            title="Xem theo khu vực"
            items={viewDistricts}
            limit={limit}
            barClass="bg-violet-500/80"
          />
          <BucketList
            title="Xem theo người đăng"
            items={viewPosters}
            limit={limit}
            barClass="bg-amber-500/80"
          />
          <BucketList
            title="Quan tâm theo khu vực"
            items={interestDistricts}
            limit={limit}
            barClass="bg-lime-600/80"
          />
        </div>
      ) : null}

      {isFull ? (
        <div className="mt-5">
          <h3 className="text-sm font-semibold text-slate-900">Biểu đồ tròn</h3>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Tỷ trọng lượt xem và lượt quan tâm theo từng nhóm; cùng một nhóm luôn cùng màu giữa các biểu đồ.
          </p>
          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            <StatsDonut
              title="Lượt xem theo loại phòng"
              unit="lượt"
              fallbackColor="#0d9488"
              rows={donutRows(viewRooms, roomColors)}
            />
            <StatsDonut
              title="Lượt quan tâm theo loại phòng"
              unit="lượt"
              fallbackColor="#10b981"
              rows={donutRows(interestRooms, roomColors)}
            />
            <StatsDonut
              title="Lượt xem theo khoảng giá"
              unit="lượt"
              fallbackColor="#0d9488"
              rows={donutRows(viewPrices, priceColors)}
            />
            <StatsDonut
              title="Lượt quan tâm theo khoảng giá"
              unit="lượt"
              fallbackColor="#10b981"
              rows={donutRows(interestPrices, priceColors)}
            />
            <StatsDonut
              title="Lượt xem theo khu vực"
              unit="lượt"
              fallbackColor="#0d9488"
              rows={donutRows(viewDistricts, districtColors)}
            />
            <StatsDonut
              title="Lượt quan tâm theo khu vực"
              unit="lượt"
              fallbackColor="#10b981"
              rows={donutRows(interestDistricts, districtColors)}
            />
            <StatsDonut
              title="Lượt xem theo diện tích"
              unit="lượt"
              fallbackColor="#0d9488"
              rows={donutRows(viewAreas, colorMapByTotal(viewAreas))}
            />
            <StatsDonut
              title="Lượt xem theo người đăng"
              unit="lượt"
              fallbackColor="#0d9488"
              rows={donutRows(viewPosters, colorMapByTotal(viewPosters))}
            />
          </div>
        </div>
      ) : null}
    </section>
  );
}
