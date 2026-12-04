'use server';

import { redirect } from 'next/navigation';
import { getAccessToken } from '@/lib/cookies';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import { nestFetch } from '@/lib/server/nest-fetch';
import type { MyReputation } from '@/lib/reputation';

/** Điểm uy tín + luật đang áp dụng + lịch sử biến động (NestJS GET /users/me/reputation-logs) */
export async function getMyReputationAction(
  page = 1,
  limit = 20,
): Promise<{ data: MyReputation | null; error: string | null }> {
  const token = getAccessToken();
  if (!token) redirect('/login?next=/dashboard/uy-tin');

  const qs = new URLSearchParams({ page: String(Math.max(1, page)), limit: String(limit) });
  try {
    const res = await nestFetch(`${getNestApiBaseUrl()}/users/me/reputation-logs?${qs}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
    // Gọi khi render trang (server component) → không sửa cookie được ở đây; trang đăng nhập sẽ ghi đè token
    if (res.status === 401) redirect('/login?next=/dashboard/uy-tin');
    if (!res.ok) return { data: null, error: 'Không tải được điểm uy tín — vui lòng thử lại sau.' };
    return { data: (await res.json()) as MyReputation, error: null };
  } catch (err) {
    // redirect() ném lỗi đặc biệt — phải để Next xử lý
    if (err && typeof err === 'object' && 'digest' in err) throw err;
    return { data: null, error: 'Không kết nối được máy chủ — vui lòng thử lại sau.' };
  }
}
