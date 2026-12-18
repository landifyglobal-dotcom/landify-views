import { nestJson } from '@/lib/server/nest-json';

export type PlanningAdminCheck = { ok: true } | { ok: false; error: string; status: number };

/**
 * Chỉ ADMIN được dùng chức năng dữ liệu quy hoạch / địa chính.
 * Dịch vụ quy hoạch (cổng 4444) được coi là dịch vụ ngoài, KHÔNG xác thực → lớp chặn quyền nằm hoàn toàn ở Next:
 * mọi server action và route handler gọi dịch vụ đó phải qua hàm này trước.
 * Cách kiểm tra: gọi thử một API quản trị của Nest (RolesGuard trả 403 nếu không phải ADMIN).
 */
export async function requirePlanningAdmin(): Promise<PlanningAdminCheck> {
  const res = await nestJson<unknown>('/admin/payment-methods', {
    forbiddenMessage: 'Chỉ tài khoản ADMIN được dùng chức năng dữ liệu quy hoạch / địa chính.',
  });
  return res.ok ? { ok: true } : { ok: false, error: res.error, status: res.status || 403 };
}
