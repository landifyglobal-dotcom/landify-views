import {
  resolutionActionDescription,
  resolutionActionLabel,
} from '@/lib/report-resolution';
import { formatListingDate } from '@/lib/sample-room-listings';

export function ReportResolutionPlan({
  status,
  resolutionAction,
  resolutionNote,
  handledAt,
  compact = false,
}: {
  status: string;
  resolutionAction?: string | null;
  resolutionNote?: string | null;
  handledAt?: string | null;
  compact?: boolean;
}) {
  const isPending = status === 'pending';
  const label = resolutionActionLabel(resolutionAction);
  const description = resolutionActionDescription(resolutionAction);

  if (isPending) {
    return (
      <div
        className={
          compact
            ? 'mt-1 text-xs text-amber-700'
            : 'mt-2 rounded-lg border border-amber-100 bg-amber-50 px-3 py-2 text-xs text-amber-800'
        }
      >
        <span className="font-semibold">Phương án xử lý:</span> Đang chờ admin
      </div>
    );
  }

  if (!label && !resolutionNote) {
    return (
      <div
        className={
          compact
            ? 'mt-1 text-xs text-slate-500'
            : 'mt-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs text-slate-500'
        }
      >
        <span className="font-semibold text-slate-700">Phương án xử lý:</span>{' '}
        Chưa ghi nhận
      </div>
    );
  }

  return (
    <div
      className={
        compact
          ? 'mt-1 space-y-0.5 text-xs text-slate-700'
          : 'mt-2 rounded-lg border border-[#115E59]/15 bg-[#115E59]/5 px-3 py-2 text-xs text-slate-700'
      }
    >
      <p>
        <span className="font-semibold text-slate-900">Phương án xử lý:</span>{' '}
        <span className="font-medium text-slate-900">{label || '—'}</span>
      </p>
      {!compact && description ? (
        <p className="mt-0.5 leading-relaxed text-slate-500">{description}</p>
      ) : null}
      {resolutionNote ? (
        <p className={compact ? 'text-slate-600' : 'mt-1 text-slate-600'}>
          <span className="font-semibold text-slate-800">Ghi chú admin:</span>{' '}
          {resolutionNote}
        </p>
      ) : null}
      {handledAt ? (
        <p className={compact ? 'text-slate-500' : 'mt-1 text-slate-500'}>
          {formatListingDate(handledAt)}
        </p>
      ) : null}
    </div>
  );
}
