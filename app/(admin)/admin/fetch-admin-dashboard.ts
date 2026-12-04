import { nestFetch } from '@/lib/server/nest-fetch';
import { getAccessToken } from '@/lib/cookies';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import { redirect } from 'next/navigation';

const API_BASE_URL = getNestApiBaseUrl();

type Pagination = { total: number };

type DashboardPoint = { label: string; value: number };

type AdminDashboardData = {
  totalUsers: number;
  newUsers7Days: number;
  activeUsers: number;
  totalUploadBytes: number;
  totalUploadFiles: number;
  usersByDay: DashboardPoint[];
};

async function shouldForceRelogin(response: Response) {
  if (response.status !== 401) return false;
  try {
    const payload = await response.clone().json();
    const msg = Array.isArray(payload?.message)
      ? String(payload.message[0] ?? '')
      : String(payload?.message ?? '');
    const normalized = msg.toLowerCase();
    return normalized.includes('access token expired') || normalized.includes('unauthorized');
  } catch {
    return response.statusText.toLowerCase().includes('unauthorized');
  }
}

async function authedGet(path: string, token: string) {
  const response = await nestFetch(`${API_BASE_URL}${path}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    cache: 'no-store',
  });
  if (await shouldForceRelogin(response)) {
    redirect('/login');
  }
  return response;
}

async function getTotalFromList(path: string, token: string): Promise<number> {
  const res = await authedGet(path, token);
  if (!res.ok) return 0;
  try {
    const payload = (await res.json()) as { pagination?: Pagination };
    return Number(payload?.pagination?.total || 0);
  } catch {
    return 0;
  }
}

async function getUploadStorage(token: string): Promise<{ bytes: number; files: number }> {
  const res = await authedGet('/files', token);
  if (!res.ok) return { bytes: 0, files: 0 };
  try {
    const data = (await res.json()) as unknown;
    const rawItems = Array.isArray(data)
      ? data
      : typeof data === 'object' && data !== null && 'items' in data
        ? (data as { items: unknown[] }).items
        : typeof data === 'object' && data !== null && 'data' in data
          ? (data as { data: unknown[] }).data
          : [];

    if (!Array.isArray(rawItems)) return { bytes: 0, files: 0 };
    let totalBytes = 0;
    for (const it of rawItems) {
      if (!it || typeof it !== 'object') continue;
      const row = it as Record<string, unknown>;
      const size = row.size ?? row.fileSize ?? row.bytes ?? row.length ?? 0;
      totalBytes += Number(size) || 0;
    }
    return { bytes: totalBytes, files: rawItems.length };
  } catch {
    return { bytes: 0, files: 0 };
  }
}

function dayRange(offset: number) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - offset);
  const start = new Date(d);
  const end = new Date(d);
  end.setHours(23, 59, 59, 999);
  const label = d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
  return { start: start.toISOString(), end: end.toISOString(), label };
}

export async function fetchAdminDashboardData(): Promise<AdminDashboardData | null> {
  const token = getAccessToken();
  if (!token) return null;

  const usersTotalP = getTotalFromList('/account/admin/users?page=1&limit=1', token);
  const usersActiveP = getTotalFromList(
    '/account/admin/users?page=1&limit=1&status=ACTIVE',
    token,
  );
  const usersNew7P = getTotalFromList(
    '/account/admin/users?page=1&limit=1&newWithinDays=7',
    token,
  );
  const uploadsP = getUploadStorage(token);

  const dayQueries = Array.from({ length: 7 }, (_, idx) => dayRange(6 - idx));
  const usersByDayTotalsP = Promise.all(
    dayQueries.map((d) =>
      getTotalFromList(
        `/account/admin/users?page=1&limit=1&registeredFrom=${encodeURIComponent(
          d.start,
        )}&registeredTo=${encodeURIComponent(d.end)}`,
        token,
      ),
    ),
  );

  const [totalUsers, activeUsers, newUsers7Days, uploads, usersByDayTotals] = await Promise.all([
    usersTotalP,
    usersActiveP,
    usersNew7P,
    uploadsP,
    usersByDayTotalsP,
  ]);

  return {
    totalUsers,
    newUsers7Days,
    activeUsers,
    totalUploadBytes: uploads.bytes,
    totalUploadFiles: uploads.files,
    usersByDay: dayQueries.map((d, i) => ({ label: d.label, value: usersByDayTotals[i] || 0 })),
  };
}
