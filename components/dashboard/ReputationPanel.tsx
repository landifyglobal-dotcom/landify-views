import Link from 'next/link';
import {
  eventLimitText,
  formatDateTime,
  formatPoints,
  LIVE_EVENTS,
  ROLE_LABELS,
  SYSTEM_EVENT_LABELS,
  type MyReputation,
  type ReputationEventRule,
  type ReputationLogItem,
} from '@/lib/reputation';


/** Class màu đặt trong components/ để Tailwind quét được (tailwind.config chỉ quét app/ và components/) */
function reputationTier(score: number): { label: string; text: string; bar: string; chip: string } {
  if (score >= 85) return { label: 'Rất uy tín', text: 'text-emerald-700', bar: 'bg-emerald-500', chip: 'bg-emerald-50 text-emerald-700 ring-emerald-200' };
  if (score >= 70) return { label: 'Uy tín', text: 'text-teal-700', bar: 'bg-teal-500', chip: 'bg-teal-50 text-teal-700 ring-teal-200' };
  if (score >= 50) return { label: 'Tiêu chuẩn', text: 'text-slate-700', bar: 'bg-slate-500', chip: 'bg-slate-100 text-slate-700 ring-slate-200' };
  if (score >= 30) return { label: 'Cần cải thiện', text: 'text-amber-700', bar: 'bg-amber-500', chip: 'bg-amber-50 text-amber-700 ring-amber-200' };
  return { label: 'Thấp', text: 'text-rose-700', bar: 'bg-rose-500', chip: 'bg-rose-50 text-rose-700 ring-rose-200' };
}

const cardCls = 'rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5';
const legendCls = 'text-[11px] font-bold uppercase tracking-[0.08em] text-slate-500';

function pageHref(page: number) {
  return page > 1 ? `/dashboard/uy-tin?page=${page}` : '/dashboard/uy-tin';
}

/** Lời nhắc hành động cho các sự kiện cộng điểm đã có nguồn dữ liệu */
function EventAction({ code, rules }: { code: string; rules: MyReputation['rules'] }) {
  if (code === 'KYC_VERIFIED') {
    return (
      <Link href="/dashboard/xac-thuc-moi-gioi" className="font-semibold text-teal-700 hover:underline">
        Xác thực tài khoản
      </Link>
    );
  }
  if (code === 'HIGH_QUALITY_LISTING') {
    return (
      <span>
        Tin đạt từ {formatPoints(rules.highQualityThreshold)} điểm chất lượng ·{' '}
        <Link href="/dashboard/tin-dang?tab=dang-tin" className="font-semibold text-teal-700 hover:underline">
          Đăng tin
        </Link>
      </span>
    );
  }
  return null;
}

function EventRow({ e, rules }: { e: ReputationEventRule; rules: MyReputation['rules'] }) {
  const live = LIVE_EVENTS.has(e.code);
  const positive = e.points > 0;
  const limit = eventLimitText(e);
  return (
    <li className="flex items-start gap-3 py-2.5">
      <span
        className={`mt-0.5 w-12 shrink-0 rounded-md px-1.5 py-0.5 text-center text-[12px] font-bold tabular-nums ${
          positive ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
        } ${live ? '' : 'opacity-60'}`}
      >
        {formatPoints(e.points, true)}
      </span>
      <div className="min-w-0 flex-1 text-[13px] leading-snug">
        <p className={live ? 'text-slate-800' : 'text-slate-500'}>
          {e.label}
          {!live ? (
            <span className="ml-1.5 whitespace-nowrap rounded bg-slate-100 px-1.5 py-px text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              Sắp có
            </span>
          ) : null}
        </p>
        {limit ? <p className="mt-0.5 text-[11px] text-slate-400">{limit}</p> : null}
        {live && positive ? (
          <p className="mt-0.5 text-[11px] text-slate-500">
            <EventAction code={e.code} rules={rules} />
          </p>
        ) : null}
      </div>
    </li>
  );
}

function HistoryRow({ item, labels }: { item: ReputationLogItem; labels: Record<string, string> }) {
  const up = item.pointsDelta > 0;
  const down = item.pointsDelta < 0;
  const title = labels[item.actionCode] ?? SYSTEM_EVENT_LABELS[item.actionCode] ?? item.actionCode;
  // Lý do backend = "Nhãn · chi tiết…" → bỏ phần nhãn trùng tiêu đề
  const detail = item.reason
    .replace(/^Quản trị điều chỉnh:\s*/, '')
    .replace(new RegExp(`^${title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*(·\\s*)?`), '');
  return (
    <li className="flex items-start gap-3 py-3">
      <span
        aria-hidden
        className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-bold ${
          up ? 'bg-emerald-50 text-emerald-700' : down ? 'bg-rose-50 text-rose-700' : 'bg-slate-100 text-slate-500'
        }`}
      >
        {up ? '↑' : down ? '↓' : '·'}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-medium text-slate-800">{title}</p>
        {detail ? <p className="mt-0.5 text-[12px] leading-snug text-slate-500">{detail}</p> : null}
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400">
          <time dateTime={item.createdAt}>{formatDateTime(item.createdAt)}</time>
          {item.byAdmin ? <span>· bởi quản trị viên</span> : null}
          {item.listingId ? (
            <Link href={`/dashboard/tin-dang/${item.listingId}`} className="font-medium text-teal-700 hover:underline">
              · Xem tin #{item.listingId}
            </Link>
          ) : null}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p
          className={`text-[14px] font-bold tabular-nums ${up ? 'text-emerald-700' : down ? 'text-rose-700' : 'text-slate-500'}`}
        >
          {formatPoints(item.pointsDelta, true)}
        </p>
        <p className="text-[11px] tabular-nums text-slate-400">
          còn {formatPoints(item.scoreAfter)}
        </p>
      </div>
    </li>
  );
}

export function ReputationPanel({ data, error }: { data: MyReputation | null; error: string | null }) {
  if (!data) {
    return (
      <div className="mx-auto w-full max-w-5xl">
        <h1 className="text-xl font-semibold tracking-tight text-[var(--dash-fg)]">Điểm uy tín</h1>
        <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error ?? 'Không tải được điểm uy tín.'}
        </p>
      </div>
    );
  }

  const { score, rules, events, items } = data;
  const tier = reputationTier(score);
  const gains = events.filter((e) => e.points > 0).sort((a, b) => Number(LIVE_EVENTS.has(b.code)) - Number(LIVE_EVENTS.has(a.code)));
  const losses = events.filter((e) => e.points < 0).sort((a, b) => a.points - b.points);
  const labels = Object.fromEntries(events.map((e) => [e.code, e.label]));
  const lockedUntil = data.postingLockedUntil && new Date(data.postingLockedUntil) > new Date() ? data.postingLockedUntil : null;
  const pct = Math.max(0, Math.min(100, score));

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
      <header>
        <h1 className="text-xl font-semibold tracking-tight text-[var(--dash-fg)]">Điểm uy tín</h1>
        <p className="mt-1 text-sm text-[var(--dash-muted)]">
          Mức độ đáng tin cậy của bạn khi đăng tin — được cộng khi xác thực và đăng tin chất lượng, bị trừ khi vi phạm.
        </p>
      </header>

      {lockedUntil ? (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <p className="font-semibold">Tài khoản đang bị khoá quyền đăng tin</p>
          <p className="mt-0.5">
            Do vi phạm quy định, bạn chưa thể đăng hoặc gửi duyệt tin tới {formatDateTime(lockedUntil)}. Xem chi tiết trong
            lịch sử bên dưới.
          </p>
        </div>
      ) : null}

      {!rules.enabled ? (
        <p className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
          Hệ thống đang tạm dừng cộng / trừ điểm uy tín. Điểm hiện tại được giữ nguyên.
        </p>
      ) : null}

      {/* Điểm hiện tại */}
      <section className={cardCls} aria-labelledby="rep-score">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
          <div>
            <p id="rep-score" className={legendCls}>
              Điểm hiện tại
            </p>
            <p className="mt-1 flex items-baseline gap-1.5">
              <span className={`text-4xl font-bold tabular-nums ${tier.text}`}>{formatPoints(score)}</span>
              <span className="text-sm text-slate-400">/ 100</span>
            </p>
            <span className={`mt-1.5 inline-block rounded-full px-2.5 py-0.5 text-[12px] font-semibold ring-1 ${tier.chip}`}>
              {tier.label}
            </span>
          </div>

          <div className="min-w-[220px] flex-1">
            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={score}
              aria-label={`Điểm uy tín ${formatPoints(score)} trên 100`}
              className="relative h-2.5 rounded-full bg-slate-100"
            >
              <div className={`h-full rounded-full ${tier.bar}`} style={{ width: `${pct}%` }} />
              {/* Mốc khởi tạo và mốc co giãn */}
              {[rules.initialScore, rules.elasticityThreshold].map((m) => (
                <span
                  key={m}
                  aria-hidden
                  className="absolute top-1/2 h-4 w-px -translate-y-1/2 bg-slate-400"
                  style={{ left: `${Math.max(0, Math.min(100, m))}%` }}
                />
              ))}
            </div>
            <div className="relative mt-1 h-4 text-[10px] text-slate-400">
              <span className="absolute -translate-x-1/2" style={{ left: `${rules.initialScore}%` }}>
                Khởi đầu {formatPoints(rules.initialScore)}
              </span>
              <span className="absolute -translate-x-1/2" style={{ left: `${rules.elasticityThreshold}%` }}>
                {formatPoints(rules.elasticityThreshold)}
              </span>
            </div>
            <ul className="mt-2 space-y-1 text-[12px] leading-snug text-slate-500">
              <li>
                Tính theo bảng điểm <b className="font-semibold text-slate-700">{ROLE_LABELS[data.role]}</b>.
              </li>
              <li>
                Từ {formatPoints(rules.elasticityThreshold)} điểm trở lên, điểm cộng chỉ còn{' '}
                {Math.round(rules.elasticityFactor * 100)}% — càng lên cao càng khó tăng.
              </li>
              {rules.timeDecayEnabled && rules.decayDailyPoints > 0 ? (
                <li>
                  Không đăng nhập quá {formatPoints(rules.decayInactiveDays)} ngày: trừ{' '}
                  {formatPoints(rules.decayDailyPoints)} điểm mỗi ngày (không thấp hơn {formatPoints(rules.decayFloor)}).
                </li>
              ) : null}
            </ul>
          </div>
        </div>
      </section>

      {/* Bảng điểm */}
      <div className="grid gap-4 md:grid-cols-2">
        <section className={cardCls} aria-labelledby="rep-gain">
          <h2 id="rep-gain" className={legendCls}>
            Cách tăng điểm
          </h2>
          <ul className="mt-1 divide-y divide-slate-100">
            {gains.map((e) => (
              <EventRow key={e.code} e={e} rules={rules} />
            ))}
          </ul>
        </section>
        <section className={cardCls} aria-labelledby="rep-loss">
          <h2 id="rep-loss" className={legendCls}>
            Bị trừ điểm khi
          </h2>
          <ul className="mt-1 divide-y divide-slate-100">
            {losses.map((e) => (
              <EventRow key={e.code} e={e} rules={rules} />
            ))}
          </ul>
          <p className="mt-2 text-[11px] leading-snug text-slate-400">
            Điểm chỉ bị trừ sau khi quản trị viên xác minh báo cáo vi phạm.
          </p>
        </section>
      </div>

      {/* Lịch sử */}
      <section className={cardCls} aria-labelledby="rep-history">
        <div className="flex items-baseline justify-between gap-2">
          <h2 id="rep-history" className={legendCls}>
            Lịch sử biến động
          </h2>
          <p className="text-[12px] text-slate-400">{data.total} lần thay đổi</p>
        </div>
        {items.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">
            Chưa có thay đổi nào — bạn đang ở mức khởi đầu {formatPoints(rules.initialScore)} điểm.
          </p>
        ) : (
          <ul className="mt-1 divide-y divide-slate-100">
            {items.map((item) => (
              <HistoryRow key={item.id} item={item} labels={labels} />
            ))}
          </ul>
        )}

        {data.totalPages > 1 ? (
          <nav aria-label="Phân trang lịch sử" className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-sm">
            <p className="text-slate-500">
              Trang {data.page}/{data.totalPages}
            </p>
            <div className="flex gap-1">
              <Link
                href={pageHref(Math.max(1, data.page - 1))}
                aria-disabled={data.page <= 1}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                  data.page <= 1 ? 'pointer-events-none border-slate-100 text-slate-300' : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                ← Trước
              </Link>
              <Link
                href={pageHref(Math.min(data.totalPages, data.page + 1))}
                aria-disabled={data.page >= data.totalPages}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                  data.page >= data.totalPages
                    ? 'pointer-events-none border-slate-100 text-slate-300'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                Sau →
              </Link>
            </div>
          </nav>
        ) : null}
      </section>
    </div>
  );
}
