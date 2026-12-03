'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import {
  getMarketPriceStatsAction,
  type MarketPriceGroup,
  type MarketPriceStats,
} from '@/app/actions/user-listings.actions';
import { formatVnd } from '@/lib/sample-room-listings';
import type { SampleRoomListing } from '@/lib/sample-room-listings';
import { useDetailAsyncLoading } from '@/components/loading/useDetailAsyncLoading';
import { PriceChartSkeleton } from '@/components/listings/ListingDetailSkeletons';
import { ListingNoticeBox } from '@/components/listings/ListingNoticeBox';
import type { ListingPriceInsightsData } from '@/lib/listing-detail-prefetch';

type TabKey = 'roomType' | 'area' | 'road';

function formatPriceAxis(value: number) {
  const n = Number(value) || 0;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)} tr`;
  if (n >= 1000) return `${Math.round(n / 1000)}k`;
  return String(n);
}

function priceDeltaLabel(current: number, baseline: number) {
  if (!baseline || !current) return null;
  const pct = Math.round(((current - baseline) / baseline) * 100);
  if (pct === 0) return 'Bằng mức trung bình';
  if (pct > 0) return `Cao hơn TB ${pct}%`;
  return `Thấp hơn TB ${Math.abs(pct)}%`;
}

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ payload?: ChartRow }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  if (!row) return null;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-md">
      <p className="font-semibold text-slate-900">{label}</p>
      <p className="mt-1 text-slate-600">
        TB: <span className="font-bold text-[#115E59]">{formatVnd(row.avgPrice)}</span>
      </p>
      <p className="text-slate-500">Trung vị: {formatVnd(row.medianPrice)}</p>
      <p className="text-slate-500">
        {formatVnd(row.minPrice)} – {formatVnd(row.maxPrice)}
      </p>
      <p className="mt-0.5 text-slate-400">{row.listingCount} tin</p>
    </div>
  );
}

type ChartRow = MarketPriceGroup & {
  name: string;
  isCurrent: boolean;
};

function RoomTypeRangeChart({
  group,
  roomTypeLabel,
  currentPrice,
}: {
  group: MarketPriceGroup;
  roomTypeLabel: string;
  currentPrice: number;
}) {
  const chartData = useMemo(
    () => [
      { name: 'Thấp nhất', price: group.minPrice, kind: 'min' as const },
      { name: 'Trung bình', price: group.avgPrice, kind: 'avg' as const },
      { name: 'Cao nhất', price: group.maxPrice, kind: 'max' as const },
    ],
    [group.avgPrice, group.maxPrice, group.minPrice],
  );

  const yAxisMax = useMemo(() => {
    const top = Math.max(group.maxPrice, group.avgPrice, group.minPrice, currentPrice);
    return Math.ceil(top * 1.12);
  }, [currentPrice, group.avgPrice, group.maxPrice, group.minPrice]);

  const isCurrentAtMin = currentPrice > 0 && currentPrice <= group.minPrice;

  const barColor = (kind: 'min' | 'avg' | 'max') => {
    if (kind === 'avg') return '#115E59';
    if (kind === 'min') return '#a7e8d8';
    return '#3d9b87';
  };

  return (
    <div>
      {currentPrice > 0 && group.avgPrice > 0 ? (
        <p className="mb-3 text-sm text-slate-600">
          Giá tin này:{' '}
          <span className="font-bold text-[#115E59]">{formatVnd(currentPrice)}</span>
          {' · '}
          <span className="font-medium text-slate-700">
            {priceDeltaLabel(currentPrice, group.avgPrice)}
          </span>
        </p>
      ) : null}
      <div className="mb-4 grid grid-cols-3 gap-2 sm:gap-3">
        {chartData.map((item) => (
          <div
            key={item.kind}
            className="rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2.5 text-center"
          >
            <p className="text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
              {item.name}
            </p>
            <p className="mt-1 text-sm font-bold text-[#115E59] sm:text-base">
              {formatVnd(item.price)}
            </p>
          </div>
        ))}
      </div>
      <div className="h-[240px] w-full min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
            <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="#94a3b8" />
            <YAxis
              tick={{ fontSize: 10 }}
              stroke="#94a3b8"
              width={44}
              tickFormatter={formatPriceAxis}
              domain={[0, yAxisMax]}
            />
            <Tooltip
              formatter={(value: number) => formatVnd(value)}
              labelFormatter={() => roomTypeLabel}
            />
            {currentPrice > 0 ? (
              <ReferenceLine
                y={currentPrice}
                stroke="#e11d48"
                strokeDasharray="4 4"
                label={{
                  value: 'Tin này',
                  position: 'insideTopRight',
                  fill: '#e11d48',
                  fontSize: 10,
                }}
              />
            ) : null}
            <Bar dataKey="price" radius={[4, 4, 0, 0]} maxBarSize={56}>
              {chartData.map((entry) => (
                <Cell key={entry.kind} fill={barColor(entry.kind)} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-2 text-[11px] text-slate-400">
        {group.listingCount} tin {roomTypeLabel} còn hạn (gồm tin đang xem) · Cột: thấp nhất / trung
        bình / cao nhất
        {currentPrice > 0 ? ' · Đường đỏ: giá tin đang xem' : ''}
        {isCurrentAtMin ? ' · Tin này đang ở mức thấp nhất' : ''}
      </p>
    </div>
  );
}

function PriceBarChart({
  groups,
  currentPrice,
  highlightKey,
  highlightBy,
}: {
  groups: MarketPriceGroup[];
  currentPrice: number;
  highlightKey?: string | number | null;
  highlightBy: 'groupId' | 'groupLabel';
}) {
  const chartData = useMemo<ChartRow[]>(() => {
    return groups.map((g) => {
      const isCurrent =
        highlightBy === 'groupId'
          ? highlightKey != null && String(g.groupId) === String(highlightKey)
          : highlightKey != null &&
            String(g.groupLabel).trim().toLowerCase() ===
              String(highlightKey).trim().toLowerCase();
      return {
        ...g,
        name: g.groupLabel.length > 14 ? `${g.groupLabel.slice(0, 13)}…` : g.groupLabel,
        isCurrent,
      };
    });
  }, [groups, highlightBy, highlightKey]);

  const currentGroup = chartData.find((g) => g.isCurrent);
  const baseline = currentGroup?.medianPrice || currentGroup?.avgPrice || 0;

  if (!chartData.length) {
    return (
      <p className="py-10 text-center text-sm text-slate-500">
        Chưa đủ dữ liệu để phân tích giá trong khu vực này.
      </p>
    );
  }

  return (
    <div>
      {currentPrice > 0 && baseline > 0 ? (
        <p className="mb-3 text-sm text-slate-600">
          Giá tin này:{' '}
          <span className="font-bold text-[#115E59]">{formatVnd(currentPrice)}</span>
          {' · '}
          <span className="font-medium text-slate-700">{priceDeltaLabel(currentPrice, baseline)}</span>
        </p>
      ) : null}
      <div className="h-[280px] w-full min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
            <XAxis
              dataKey="name"
              tick={{ fontSize: 10 }}
              stroke="#94a3b8"
              interval={0}
              angle={chartData.length > 5 ? -28 : 0}
              textAnchor={chartData.length > 5 ? 'end' : 'middle'}
              height={chartData.length > 5 ? 52 : 32}
            />
            <YAxis
              tick={{ fontSize: 10 }}
              stroke="#94a3b8"
              width={44}
              tickFormatter={formatPriceAxis}
            />
            <Tooltip content={<ChartTooltip />} />
            {currentPrice > 0 ? (
              <ReferenceLine
                y={currentPrice}
                stroke="#e11d48"
                strokeDasharray="4 4"
                label={{
                  value: 'Tin này',
                  position: 'insideTopRight',
                  fill: '#e11d48',
                  fontSize: 10,
                }}
              />
            ) : null}
            <Bar dataKey="avgPrice" radius={[4, 4, 0, 0]} maxBarSize={40}>
              {chartData.map((entry) => (
                <Cell
                  key={`${entry.groupId}-${entry.groupLabel}`}
                  fill={entry.isCurrent ? '#115E59' : '#7dd3c0'}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-2 text-[11px] text-slate-400">
        Cột: giá trung bình/tháng · Đường đỏ: giá tin đang xem · Dữ liệu tin còn hạn trên Landify
      </p>
    </div>
  );
}

export function ListingPriceInsights({
  listing,
  initial = null,
}: {
  listing: SampleRoomListing;
  /** Lấy sẵn trên server (trang chi tiết) — có thì không gọi lại khi mở trang */
  initial?: ListingPriceInsightsData | null;
}) {
  const [tab, setTab] = useState<TabKey>('roomType');
  const [roomTypeStats, setRoomTypeStats] = useState<MarketPriceStats | null>(initial?.roomType ?? null);
  const [areaStats, setAreaStats] = useState<MarketPriceStats | null>(initial?.area ?? null);
  const [roadStats, setRoadStats] = useState<MarketPriceStats | null>(initial?.road ?? null);
  const [loading, setLoading] = useState(!initial);
  const { track } = useDetailAsyncLoading();
  // Tin đã có dữ liệu lấy sẵn → bỏ qua lượt tải đầu (không reset ref: StrictMode chạy effect 2 lần)
  const prefetchedFor = useRef<string | null>(initial ? String(listing.id) : null);

  useEffect(() => {
    if (prefetchedFor.current === String(listing.id)) return;
    let cancelled = false;
    setLoading(true);

    void track(async () => {
      try {
        const [byRoom, byArea, byRoad] = await Promise.all([
          getMarketPriceStatsAction({
            groupBy: 'roomType',
            wardId: listing.wardId,
            wardName: listing.ward,
            districtId: listing.districtId,
            roomTypeId: listing.roomTypeId,
          }).then(async (primary) => {
            if (primary?.groups?.length) return primary;
            return getMarketPriceStatsAction({
              groupBy: 'roomType',
              districtId: listing.districtId,
              roomTypeId: listing.roomTypeId,
            });
          }).then(async (secondary) => {
            if (secondary?.groups?.length) return secondary;
            return getMarketPriceStatsAction({
              groupBy: 'roomType',
              roomTypeId: listing.roomTypeId,
            });
          }),
          getMarketPriceStatsAction({
            groupBy: 'ward',
            roomTypeId: listing.roomTypeId,
            districtId: listing.districtId,
            excludeListingId: listing.id,
          }),
          getMarketPriceStatsAction({
            groupBy: 'road',
            wardId: listing.wardId,
            wardName: listing.ward,
            roomTypeId: listing.roomTypeId,
            roadNameId: listing.roadNameId,
            excludeListingId: listing.id,
          }),
        ]);
        if (cancelled) return;
        setRoomTypeStats(byRoom);
        setAreaStats(byArea);
        setRoadStats(byRoad);
      } finally {
        if (!cancelled) setLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    listing.districtId,
    listing.id,
    listing.roomTypeId,
    listing.roomType,
    listing.roadNameId,
    listing.ward,
    listing.wardId,
    track,
  ]);

  const roomTypeGroup = useMemo(() => {
    const groups = roomTypeStats?.groups || [];
    if (!groups.length) return null;
    if (listing.roomTypeId) {
      return groups.find((g) => String(g.groupId) === String(listing.roomTypeId)) || groups[0];
    }
    const label = listing.roomType?.trim().toLowerCase();
    if (label) {
      return (
        groups.find((g) => g.groupLabel.trim().toLowerCase() === label) || groups[0]
      );
    }
    return groups[0];
  }, [listing.roomType, listing.roomTypeId, roomTypeStats?.groups]);

  const activeStats =
    tab === 'roomType' ? roomTypeStats : tab === 'area' ? areaStats : roadStats;
  const scopeLabel =
    tab === 'roomType'
      ? listing.ward && listing.ward !== '—'
        ? `phường ${listing.ward}`
        : listing.district || 'khu vực'
      : tab === 'area'
        ? listing.roomType
          ? `loại ${listing.roomType}`
          : 'cùng loại phòng'
        : listing.ward && listing.ward !== '—'
          ? `phường ${listing.ward}`
          : listing.district || 'khu vực';

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_2px_14px_rgba(15,23,42,0.04)] sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-wide text-[#115E59] uppercase">
            Phân tích giá
          </p>
          <h2 className="detail-h2">
            So sánh thị trường
          </h2>
        </div>
        <div className="flex flex-wrap rounded-xl border border-slate-200 bg-slate-50 p-1">
          <button
            type="button"
            onClick={() => setTab('roomType')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              tab === 'roomType'
                ? 'bg-white text-[#115E59] shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Theo loại phòng
          </button>
          <button
            type="button"
            onClick={() => setTab('area')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              tab === 'area'
                ? 'bg-white text-[#115E59] shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Theo khu vực
          </button>
          <button
            type="button"
            onClick={() => setTab('road')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              tab === 'road'
                ? 'bg-white text-[#115E59] shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Theo cung đường
          </button>
        </div>
      </div>

      <p className="mt-2 text-sm text-slate-500">
        {tab === 'roomType'
          ? `Biên độ giá ${listing.roomType || 'cùng loại'} tại ${scopeLabel} — thấp nhất, trung bình và cao nhất.`
          : tab === 'area'
            ? `Giá trung bình ${scopeLabel} theo từng phường/xã — tin đang ở ${listing.ward || '—'}.`
            : `Giá trung bình theo cung đường tại ${scopeLabel}${
                listing.roadName || listing.street
                  ? ` — tin gắn “${listing.roadName || listing.street}”.`
                  : ' — tin chưa gắn cung đường catalog.'
              }`}
      </p>

      {loading ? (
        <PriceChartSkeleton />
      ) : tab === 'roomType' ? (
        <div className="mt-4">
          {roomTypeGroup ? (
            <RoomTypeRangeChart
              group={roomTypeGroup}
              roomTypeLabel={listing.roomType || roomTypeGroup.groupLabel}
              currentPrice={listing.price}
            />
          ) : (
            <p className="py-10 text-center text-sm text-slate-500">
              Chưa đủ dữ liệu {listing.roomType ? `${listing.roomType} ` : ''}
              trong khu vực này để phân tích giá.
            </p>
          )}
        </div>
      ) : tab === 'area' ? (
        <div className="mt-4">
          <PriceBarChart
            groups={activeStats?.groups || []}
            currentPrice={listing.price}
            highlightKey={listing.wardId ?? listing.ward}
            highlightBy={listing.wardId ? 'groupId' : 'groupLabel'}
          />
        </div>
      ) : (
        <div className="mt-4">
          <PriceBarChart
            groups={activeStats?.groups || []}
            currentPrice={listing.price}
            highlightKey={listing.roadNameId ?? listing.roadName ?? listing.street}
            highlightBy={listing.roadNameId ? 'groupId' : 'groupLabel'}
          />
        </div>
      )}

      <div className="mt-4">
        <ListingNoticeBox>
          <span className="font-semibold">Lưu ý:</span> Các phân tích được dựa theo dữ liệu tin đăng trên
          Landify, chỉ có giá trị tham khảo, không có yếu tố quyết định hay đánh giá chất lượng tin.
        </ListingNoticeBox>
      </div>
    </section>
  );
}
