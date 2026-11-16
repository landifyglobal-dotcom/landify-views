'use client';

export function NearbyListingCardsSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }, (_, i) => (
        <div
          key={`nearby-skel-${i}`}
          className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
          aria-hidden
        >
          <div className="h-36 animate-pulse bg-slate-200/80" />
          <div className="space-y-2 p-3">
            <div className="h-4 w-4/5 animate-pulse rounded bg-slate-100" />
            <div className="h-4 w-1/3 animate-pulse rounded bg-slate-100" />
            <div className="h-3 w-2/3 animate-pulse rounded bg-slate-100" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function PriceChartSkeleton() {
  return (
    <div className="mt-4 h-[280px] animate-pulse rounded-xl border border-slate-100 bg-slate-50/80 p-4" aria-hidden>
      <div className="mb-4 h-4 w-48 rounded bg-slate-100" />
      <div className="flex h-[200px] items-end justify-between gap-2 px-2">
        {[42, 68, 55, 80, 48, 72].map((h, i) => (
          <div
            key={`bar-skel-${i}`}
            className="w-full max-w-[40px] rounded-t-md bg-slate-200/90"
            style={{ height: `${h}%` }}
          />
        ))}
      </div>
    </div>
  );
}
