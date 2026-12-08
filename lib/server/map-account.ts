import { nestFetch } from '@/lib/server/nest-fetch';
import { getAccessToken } from '@/lib/cookies';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import { normalizeEntitlement, normalizeWallet } from '@/lib/billing';
import type { MyProfile } from '@/app/actions/profile.actions';
import type { MapAccount } from '@/lib/map-account';
import { isSelectablePosterRole } from '@/lib/poster-role';
import { buildPosterPublicPath } from '@/lib/poster-public-path';
import { brokerProfilePath } from '@/lib/broker-profile';

const ADMIN_ROLES = new Set(['ADMIN', 'MANAGER']);

/**
 * GET API Nest kèm token — KHÔNG xoá cookie / redirect khi 401
 * (khác nestJson / getMyProfile), vì trang /maps công khai render trong Server Component.
 */
async function softGet<T>(token: string, path: string): Promise<T | null> {
  try {
    const response = await nestFetch(`${getNestApiBaseUrl()}${path}`, {
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      cache: 'no-store',
    });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

function roleLabelOf(profile: MyProfile, role: string) {
  if (role === 'ADMIN') return 'Quản trị viên';
  if (role === 'MANAGER') return 'Quản lý';
  return profile.posterRoleLabel?.trim() || 'Thành viên';
}

/**
 * Trang tin công khai của chính người đăng: ưu tiên hồ sơ /moi-gioi/{ho-ten}-{ma20}
 * (hiện cả tin đăng); chưa có mã công khai thì rơi về /nguoi-dang/{id}.
 */
function posterPagePathOf(profile: MyProfile) {
  const code = String(profile.publicCode || '').trim();
  if (/^[A-Za-z0-9]{20}$/.test(code)) {
    return brokerProfilePath({ fullname: profile.fullname, publicCode: code });
  }
  return buildPosterPublicPath({ accountId: profile.id });
}

/** Hồ sơ + ví LAND + gói + số thông báo chưa đọc cho panel tài khoản trên bản đồ. */
export async function loadMapAccount(): Promise<MapAccount | null> {
  const token = getAccessToken();
  if (!token) return null;

  const [profile, billing, unread] = await Promise.all([
    softGet<MyProfile>(token, '/auth/profile-me'),
    softGet<Record<string, unknown>>(token, '/billing/me'),
    softGet<{ unread?: number }>(token, '/notifications/me/unread-count'),
  ]);
  if (!profile) return null;

  const role = String(profile.role || '').trim().toUpperCase();
  const isAdmin = ADMIN_ROLES.has(role);
  const canManageListings = isAdmin || isSelectablePosterRole(profile.posterRole);
  // Người dùng bình thường: không đưa dữ liệu ví / gói xuống client
  const wallet = billing && canManageListings ? normalizeWallet(billing.wallet) : null;
  const entitlement = billing && canManageListings ? normalizeEntitlement(billing.entitlement) : null;

  return {
    name: profile.fullname?.trim() || profile.email,
    email: profile.email,
    phone: profile.phone?.trim() || null,
    avatarUrl: profile.avatarUrl || null,
    roleLabel: roleLabelOf(profile, role),
    isAdmin,
    isEmailVerified: profile.isEmailVerified !== false,
    isBroker: (profile.brokerLevel ?? 0) > 0,
    brokerLevelLabel: (profile.brokerLevel ?? 0) > 0 ? profile.brokerLevelLabel || null : null,
    canManageOrganization: profile.canManageOrganization === true,
    canManageListings,
    landBalance: wallet ? wallet.balance : null,
    packageName: entitlement?.packageName ?? null,
    isFreePackage: entitlement?.isFree ?? true,
    packageExpiresAt: entitlement?.expiresAt ?? null,
    usedListings: billing && canManageListings ? Number(billing.usedListings ?? 0) : null,
    maxListings: entitlement ? entitlement.maxListings : null,
    unreadNotifications: Number(unread?.unread) || 0,
    posterPagePath: canManageListings ? posterPagePathOf(profile) : null,
  };
}
