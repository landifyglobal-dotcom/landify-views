'use server';

import type {
  AdminBrokerDetail,
  AdminBrokerRow,
  MyBrokerRequest,
  MyBrokerStatus,
} from '@/lib/broker-verification';
import { nestJson } from '@/lib/server/nest-json';
import { revalidatePath } from 'next/cache';

const FORBIDDEN = 'Chỉ quản trị viên được duyệt hồ sơ môi giới.';

// ---------- Người dùng ----------

export async function getMyBrokerStatusAction(): Promise<{
  status: MyBrokerStatus | null;
  error: string | null;
}> {
  const res = await nestJson<MyBrokerStatus>('/broker-verification/me');
  return res.ok ? { status: res.data, error: null } : { status: null, error: res.error };
}

export async function cancelMyBrokerRequestAction(): Promise<{
  request: MyBrokerRequest | null;
  error: string | null;
}> {
  const res = await nestJson<MyBrokerRequest>('/broker-verification/me/pending', {
    method: 'DELETE',
  });
  if (!res.ok) return { request: null, error: res.error };
  revalidatePath('/dashboard/xac-thuc-moi-gioi');
  return { request: res.data, error: null };
}

// ---------- Admin ----------

export async function getAdminBrokerVerificationsAction(query: {
  status?: string;
  /** 'moi_gioi' | 'chu_nha' */
  targetRole?: string;
  q?: string;
  page?: number;
}): Promise<{
  items: AdminBrokerRow[];
  total: number;
  page: number;
  limit: number;
  error: string | null;
}> {
  const params = new URLSearchParams();
  if (query.status) params.set('status', query.status);
  if (query.targetRole === 'moi_gioi' || query.targetRole === 'chu_nha') params.set('targetRole', query.targetRole);
  if (query.q) params.set('q', query.q);
  params.set('page', String(Math.max(1, Number(query.page) || 1)));
  params.set('limit', '20');
  const res = await nestJson<{ items: AdminBrokerRow[]; total: number; page: number; limit: number }>(
    `/admin/broker-verifications?${params.toString()}`,
    { forbiddenMessage: FORBIDDEN },
  );
  if (!res.ok) return { items: [], total: 0, page: 1, limit: 20, error: res.error };
  return { ...res.data, error: null };
}

export async function getAdminBrokerVerificationAction(
  id: number,
): Promise<{ item: AdminBrokerDetail | null; error: string | null }> {
  const res = await nestJson<AdminBrokerDetail>(`/admin/broker-verifications/${Math.trunc(id)}`, {
    forbiddenMessage: FORBIDDEN,
  });
  return res.ok ? { item: res.data, error: null } : { item: null, error: res.error };
}

type ReviewResult = { ok: boolean; error: string | null; message: string | null };

function afterReview(id: number) {
  revalidatePath('/admin/broker-verifications');
  revalidatePath(`/admin/broker-verifications/${id}`);
}

export async function approveBrokerVerificationAction(id: number, note?: string): Promise<ReviewResult> {
  const res = await nestJson<{ brokerLevelLabel: string; listingsShown: number }>(
    `/admin/broker-verifications/${Math.trunc(id)}/approve`,
    { method: 'POST', body: JSON.stringify({ note: note?.trim() || undefined }), forbiddenMessage: FORBIDDEN },
  );
  if (!res.ok) return { ok: false, error: res.error, message: null };
  afterReview(id);
  const shown = Number(res.data?.listingsShown) || 0;
  return {
    ok: true,
    error: null,
    message: `Đã duyệt: ${res.data?.brokerLevelLabel ?? 'môi giới'}.${shown ? ` Hiện lại ${shown} tin đã tạm ẩn.` : ''}`,
  };
}

export async function rejectBrokerVerificationAction(id: number, reason: string): Promise<ReviewResult> {
  if (!reason.trim()) return { ok: false, error: 'Cần nhập lý do từ chối.', message: null };
  const res = await nestJson<unknown>(`/admin/broker-verifications/${Math.trunc(id)}/reject`, {
    method: 'POST',
    body: JSON.stringify({ reason: reason.trim() }),
    forbiddenMessage: FORBIDDEN,
  });
  if (!res.ok) return { ok: false, error: res.error, message: null };
  afterReview(id);
  return { ok: true, error: null, message: 'Đã từ chối hồ sơ và báo cho người dùng.' };
}

export async function revokeBrokerVerificationAction(
  accountId: number,
  reason: string,
  verificationId: number,
): Promise<ReviewResult> {
  if (!reason.trim()) return { ok: false, error: 'Cần nhập lý do thu hồi.', message: null };
  const res = await nestJson<{ listingsHidden: number }>(
    `/admin/broker-verifications/accounts/${Math.trunc(accountId)}/revoke`,
    { method: 'POST', body: JSON.stringify({ reason: reason.trim() }), forbiddenMessage: FORBIDDEN },
  );
  if (!res.ok) return { ok: false, error: res.error, message: null };
  afterReview(verificationId);
  const hidden = Number(res.data?.listingsHidden) || 0;
  return {
    ok: true,
    error: null,
    message: `Đã thu hồi xác thực.${hidden ? ` Tạm ẩn ${hidden} tin đang hiển thị.` : ''}`,
  };
}

// ---------- Thống kê (admin) ----------

export type BrokerVerificationStats = {
  from: string;
  to: string;
  submitted: number;
  submittedLevel1: number;
  submittedLevel2: number;
  approved: number;
  rejected: number;
  cancelled: number;
  /** 0–1, trên số hồ sơ đã xử lý trong khoảng */
  approvalRate: number;
  avgReviewHours: number | null;
  /** Đang chờ duyệt — toàn bộ, không theo khoảng thời gian */
  pendingNow: number;
  oldestPendingAt: string | null;
  /** Môi giới đang hiệu lực (theo account.broker_level) */
  activeBrokers: number;
  advancedBrokers: number;
  unverifiedBrokers: number;
};

/** Thống kê hồ sơ xác thực môi giới; không truyền from/to → 7 ngày gần nhất (mặc định của API). */
export async function getAdminBrokerVerificationStatsAction(range: {
  from?: string;
  to?: string;
}): Promise<{ stats: BrokerVerificationStats | null; error: string | null }> {
  const params = new URLSearchParams();
  if (range.from) params.set('from', range.from);
  if (range.to) params.set('to', range.to);
  const res = await nestJson<Record<string, unknown>>(
    `/admin/broker-verifications/stats${params.toString() ? `?${params.toString()}` : ''}`,
    { forbiddenMessage: FORBIDDEN },
  );
  if (!res.ok) return { stats: null, error: res.error };
  const d = res.data ?? {};
  const n = (k: string) => (Number.isFinite(Number(d[k])) ? Number(d[k]) : 0);
  return {
    error: null,
    stats: {
      from: String(d.from ?? ''),
      to: String(d.to ?? ''),
      submitted: n('submitted'),
      submittedLevel1: n('submittedLevel1'),
      submittedLevel2: n('submittedLevel2'),
      approved: n('approved'),
      rejected: n('rejected'),
      cancelled: n('cancelled'),
      approvalRate: n('approvalRate'),
      avgReviewHours: d.avgReviewHours == null ? null : n('avgReviewHours'),
      pendingNow: n('pendingNow'),
      oldestPendingAt: d.oldestPendingAt ? String(d.oldestPendingAt) : null,
      activeBrokers: n('activeBrokers'),
      advancedBrokers: n('advancedBrokers'),
      unverifiedBrokers: n('unverifiedBrokers'),
    },
  };
}
