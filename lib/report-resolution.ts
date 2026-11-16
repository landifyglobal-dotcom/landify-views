/**
 * Phương án xử lý báo cáo — wording theo thao tác admin thực tế.
 * User + admin cùng xem nhãn này.
 */
export const REPORT_RESOLUTION_ACTIONS = [
  {
    value: 'hide_for_review',
    label: 'Tạm ẩn kiểm tra',
    description:
      'Admin tạm ẩn tin để kiểm tra nội dung. Tin chưa kết luận vi phạm.',
    preferHide: true,
    forResolve: true,
  },
  {
    value: 'hide_request_owner',
    label: 'Tạm ẩn — yêu cầu người đăng tin kiểm tra',
    description:
      'Tin được tạm ẩn; người đăng cần kiểm tra / chỉnh sửa trước khi mở lại.',
    preferHide: true,
    forResolve: true,
  },
  {
    value: 'request_owner',
    label: 'Yêu cầu người đăng tin kiểm tra',
    description:
      'Admin yêu cầu người đăng tự kiểm tra / chỉnh sửa. Tin vẫn có thể hiển thị.',
    preferHide: false,
    forResolve: true,
  },
  {
    value: 'ban_owner',
    label: 'Ẩn tin và chặn người đăng',
    description: 'Kết luận vi phạm nghiêm trọng: ẩn tin và khóa tài khoản người đăng.',
    preferHide: true,
    forResolve: true,
  },
  {
    value: 'no_violation',
    label: 'Không phát hiện vi phạm',
    description: 'Đã kiểm tra — không thấy vi phạm. Tin giữ trạng thái hiển thị.',
    preferHide: false,
    forResolve: false,
  },
  {
    value: 'invalid_report',
    label: 'Báo cáo không hợp lệ',
    description: 'Báo cáo thiếu cơ sở hoặc không đúng thực tế — bỏ qua.',
    preferHide: false,
    forResolve: false,
  },
  {
    value: 'other',
    label: 'Phương án khác',
    description: 'Xử lý khác — xem ghi chú admin kèm theo.',
    preferHide: false,
    forResolve: true,
  },
  {
    value: 'cancelled_by_user',
    label: 'Người dùng tự hủy báo cáo',
    description: 'Người gửi báo cáo đã hủy yêu cầu.',
    preferHide: false,
    forResolve: false,
  },
] as const;

/** Map mã cũ → mã mới (báo cáo đã lưu trước khi đổi catalog) */
const LEGACY_ACTION_ALIASES: Record<string, string> = {
  hide_listing: 'hide_for_review',
  contact_owner: 'request_owner',
};

export type ReportResolutionAction =
  (typeof REPORT_RESOLUTION_ACTIONS)[number]['value'];

const BY_VALUE = Object.fromEntries(
  REPORT_RESOLUTION_ACTIONS.map((item) => [item.value, item]),
) as Record<
  string,
  (typeof REPORT_RESOLUTION_ACTIONS)[number]
>;

function resolveActionKey(action: string | null | undefined): string | null {
  if (!action) return null;
  return LEGACY_ACTION_ALIASES[action] || action;
}

export function resolutionActionMeta(action: string | null | undefined) {
  const key = resolveActionKey(action);
  if (!key) return null;
  return BY_VALUE[key] ?? null;
}

export function resolutionActionLabel(
  action: string | null | undefined,
): string | null {
  const meta = resolutionActionMeta(action);
  if (meta) return meta.label;
  if (!action) return null;
  return action;
}

export function resolutionActionDescription(
  action: string | null | undefined,
): string | null {
  return resolutionActionMeta(action)?.description ?? null;
}

/** Phương án khi admin bấm “Xử lý” */
export const RESOLVE_RESOLUTION_ACTIONS = REPORT_RESOLUTION_ACTIONS.filter(
  (a) => a.forResolve && a.value !== 'cancelled_by_user',
);

/** Phương án khi admin bấm “Bỏ qua” */
export const DISMISS_RESOLUTION_ACTIONS = REPORT_RESOLUTION_ACTIONS.filter(
  (a) => !a.forResolve && a.value !== 'cancelled_by_user',
);

export const DEFAULT_RESOLVE_ACTION = 'hide_for_review';
export const DEFAULT_DISMISS_ACTION = 'no_violation';
