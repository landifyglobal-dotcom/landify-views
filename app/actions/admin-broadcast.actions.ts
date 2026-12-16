'use server';

import { nestJson } from '@/lib/server/nest-json';

/** Người nhận — khớp apps/common/broadcast-audience.ts phía Nest */
export type BroadcastAudience =
  | { mode: 'all' }
  | {
      mode: 'filter';
      posterRoles?: string[];
      accountTypes?: string[];
      provinceIds?: string[];
      registeredWithinDays?: number;
      hasPushToken?: boolean;
    }
  | { mode: 'specific'; accountIds: number[] };

/** Đợt gửi thông báo toàn hệ thống — khớp notification_service BroadcastService.view() */
export type Broadcast = {
  id: number;
  title: string;
  body: string;
  deeplink: string | null;
  channels: Array<'in_app' | 'push' | 'email'>;
  /** Người nhận đã lưu cùng đợt (đợt cũ = mọi người dùng) */
  audience?: BroadcastAudience | null;
  status: 'QUEUED' | 'RUNNING' | 'DONE' | 'CANCELLED' | 'FAILED';
  /** urgent = "Gửi ngay": xử lý trước các đợt khác, nghỉ ngắn giữa các lô, FCM ưu tiên cao */
  priority?: 'normal' | 'urgent';
  /** Lúc chuyển sang "Gửi ngay" */
  expeditedAt?: string | null;
  totalRecipients: number;
  processedCount: number;
  percent: number;
  batchSize: number;
  batchesDone: number;
  totalBatches: number;
  inAppCreated: number;
  pushSent: number;
  pushFailed: number;
  pushTokensCleared: number;
  /** Email: gửi thành công / lỗi / bỏ qua (không có email đã xác thực hoặc đã tắt nhận email) */
  emailSent: number;
  emailFailed: number;
  emailSkipped: number;
  lastError: string | null;
  nextRunAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  createdAt: string;
};

export type BroadcastEstimate = {
  totalRecipients: number;
  batchSize: number;
  totalBatches: number;
  pushEnabled: boolean;
  /** SMTP đã cấu hình trên máy chủ */
  emailEnabled: boolean;
  /** Số người nhận đủ điều kiện nhận email (email đã xác thực, chưa tắt nhận email) */
  emailRecipients: number;
  /** Trần số người nhận email mỗi đợt */
  emailMaxRecipients: number;
  emailBatchSize: number;
  /** Tốc độ gửi email (thư / giây) */
  emailPerSecond: number;
};

const FORBIDDEN = 'Chỉ ADMIN được gửi thông báo toàn hệ thống.';
const BASE = '/admin/notifications/broadcasts';

/** Ước tính số người nhận theo audience (không truyền = mọi người dùng) */
export async function getBroadcastEstimateAction(
  audience?: BroadcastAudience,
): Promise<{ data: BroadcastEstimate | null; error: string | null }> {
  const res = await nestJson<BroadcastEstimate>(`${BASE}/estimate`, {
    method: 'POST',
    body: JSON.stringify({ audience: audience ?? { mode: 'all' } }),
    forbiddenMessage: FORBIDDEN,
  });
  return res.ok ? { data: res.data, error: null } : { data: null, error: res.error };
}

export type BroadcastUserOption = {
  id: number;
  fullname: string | null;
  email: string | null;
  phone: string | null;
  isActive: boolean;
};

/** Tìm tài khoản để chọn tay người nhận (tên / email / SĐT, hoặc #id) */
export async function searchBroadcastUsersAction(
  keyword: string,
): Promise<{ items: BroadcastUserOption[]; error: string | null }> {
  const q = keyword.trim();
  if (q.length < 2) return { items: [], error: null };
  const params = new URLSearchParams({ page: '1', limit: '10', keyword: q.replace(/^#/, '') });
  const res = await nestJson<{ items?: Array<Record<string, unknown>> }>(`/account/admin/users?${params.toString()}`, {
    forbiddenMessage: FORBIDDEN,
  });
  if (!res.ok) return { items: [], error: res.error };
  const items = (res.data?.items ?? []).map((r) => ({
    id: Number(r.id) || 0,
    fullname: (r.fullname as string | null) ?? null,
    email: (r.email as string | null) ?? null,
    phone: (r.phone as string | null) ?? null,
    isActive: r.isActive !== false,
  }));
  return { items: items.filter((u) => u.id > 0), error: null };
}

export type BroadcastStatus = Broadcast['status'];
export type BroadcastListResult = {
  items: Broadcast[];
  total: number;
  page: number;
  limit: number;
  /** Số đợt theo trạng thái (+ ALL) — cho tab lọc */
  counts: Record<BroadcastStatus | 'ALL', number>;
  error: string | null;
};

/** Danh sách đợt gửi: lọc trạng thái, tìm tiêu đề / nội dung, phân trang (mặc định 20 đợt mới nhất) */
export async function listBroadcastsAction(
  query: { status?: string; q?: string; page?: number; limit?: number } = {},
): Promise<BroadcastListResult> {
  const params = new URLSearchParams();
  if (query.status) params.set('status', query.status);
  if (query.q?.trim()) params.set('q', query.q.trim());
  params.set('page', String(Math.max(1, query.page ?? 1)));
  params.set('limit', String(Math.min(50, Math.max(1, query.limit ?? 20))));
  const res = await nestJson<Partial<BroadcastListResult>>(`${BASE}?${params.toString()}`, {
    forbiddenMessage: FORBIDDEN,
  });
  const empty = { QUEUED: 0, RUNNING: 0, DONE: 0, CANCELLED: 0, FAILED: 0, ALL: 0 };
  if (!res.ok) return { items: [], total: 0, page: 1, limit: 20, counts: empty, error: res.error };
  const items = res.data.items ?? [];
  return {
    items,
    total: Number(res.data.total ?? items.length) || 0,
    page: Number(res.data.page ?? 1) || 1,
    limit: Number(res.data.limit ?? 20) || 20,
    counts: { ...empty, ...(res.data.counts ?? {}) },
    error: null,
  };
}

export type BroadcastDetail = Broadcast & {
  createdBy?: number | null;
  /** Thông báo trong ứng dụng của đợt: đã tạo / đã xem */
  readStats: { inAppTotal: number; inAppRead: number; readRate: number };
  durationSeconds: number | null;
};

/** Chi tiết 1 đợt gửi (tiến độ, thống kê đã xem, thời lượng) */
export async function getBroadcastAction(id: number): Promise<{ item: BroadcastDetail | null; error: string | null }> {
  const res = await nestJson<BroadcastDetail>(`${BASE}/${Math.trunc(id)}`, { forbiddenMessage: FORBIDDEN });
  if (!res.ok) return { item: null, error: res.error };
  const d = res.data;
  return {
    item: {
      ...d,
      readStats: {
        inAppTotal: Number(d.readStats?.inAppTotal ?? 0) || 0,
        inAppRead: Number(d.readStats?.inAppRead ?? 0) || 0,
        readRate: Number(d.readStats?.readRate ?? 0) || 0,
      },
      durationSeconds: d.durationSeconds == null ? null : Number(d.durationSeconds),
    },
    error: null,
  };
}

export async function createBroadcastAction(input: {
  title: string;
  body: string;
  deeplink?: string;
  channels: Array<'in_app' | 'push' | 'email'>;
  audience?: BroadcastAudience;
  /** "Gửi ngay" — thông báo quan trọng */
  urgent?: boolean;
}): Promise<{ item: Broadcast | null; error: string | null }> {
  const res = await nestJson<Broadcast>(BASE, {
    method: 'POST',
    body: JSON.stringify({
      title: input.title.trim(),
      body: input.body.trim(),
      deeplink: input.deeplink?.trim() || undefined,
      channels: input.channels,
      audience: input.audience ?? { mode: 'all' },
      urgent: input.urgent === true,
    }),
    forbiddenMessage: FORBIDDEN,
  });
  return res.ok ? { item: res.data, error: null } : { item: null, error: res.error };
}

/** "Gửi ngay": chuyển đợt đang chờ / đang gửi sang ưu tiên */
export async function expediteBroadcastAction(id: number): Promise<{ item: Broadcast | null; error: string | null }> {
  const res = await nestJson<Broadcast>(`${BASE}/${Math.trunc(id)}/expedite`, {
    method: 'POST',
    forbiddenMessage: FORBIDDEN,
  });
  return res.ok ? { item: res.data, error: null } : { item: null, error: res.error };
}

export async function cancelBroadcastAction(id: number): Promise<{ error: string | null }> {
  const res = await nestJson<Broadcast>(`${BASE}/${Math.trunc(id)}/cancel`, {
    method: 'POST',
    forbiddenMessage: FORBIDDEN,
  });
  return { error: res.ok ? null : res.error };
}
