'use server';

import { nestJson } from '@/lib/server/nest-json';

export type TestPushResult = {
  ok: boolean;
  sent: number;
  failed: number;
  skippedReason: string | null;
  hint: string | null;
};

/** Gửi thử thông báo đẩy (FCM) tới mọi thiết bị đã bật thông báo của chính tài khoản đang đăng nhập */
export async function sendMyTestPushAction(): Promise<{ result: TestPushResult | null; error: string | null }> {
  const res = await nestJson<TestPushResult>('/notifications/me/test-push', {
    method: 'POST',
    body: JSON.stringify({}),
  });
  return res.ok ? { result: res.data, error: null } : { result: null, error: res.error };
}
