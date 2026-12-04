import { nestFetch } from '@/lib/server/nest-fetch';
import { getAccessToken } from '@/lib/cookies';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import { redirect } from 'next/navigation';

/**
 * Gọi GET /statistical-account/item-file-uploads để lấy tổng dung lượng
 * theo `item_file_uploads.fileSize` (toàn bộ lịch sử trong scope hiện tại).
 * Không dùng cookies().set — chỉ redirect khi 401 (RSC).
 */
export async function fetchUserFilesStorage(): Promise<{ totalBytes: number; fileCount: number } | null> {
  const token = getAccessToken();
  if (!token) return null;

  try {
    const now = new Date();
    const toDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate(),
    ).padStart(2, '0')}`;
    const params = new URLSearchParams({
      fromDate: '1970-01-01',
      toDate,
    });
    const response = await nestFetch(`${getNestApiBaseUrl()}/statistical-account/item-file-uploads?${params.toString()}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      cache: 'no-store',
    });

    if (response.status === 401) {
      redirect('/login');
    }
    if (!response.ok) return null;

    const data = (await response.json()) as {
      totalUploadBytes?: unknown;
      totalItemFileUploads?: unknown;
    };
    const totalBytesRaw = data?.totalUploadBytes;
    const totalBytes =
      typeof totalBytesRaw === 'string'
        ? Number(totalBytesRaw)
        : typeof totalBytesRaw === 'number'
          ? totalBytesRaw
          : 0;
    const fileCountRaw = data?.totalItemFileUploads;
    const fileCount = typeof fileCountRaw === 'number' ? fileCountRaw : Number(fileCountRaw) || 0;

    return {
      totalBytes: Number.isFinite(totalBytes) ? totalBytes : 0,
      fileCount: Number.isFinite(fileCount) ? fileCount : 0,
    };
  } catch {
    return null;
  }
}
