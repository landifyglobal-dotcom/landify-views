'use server';

import { nestFetch } from '@/lib/server/nest-fetch';
import type { ComponentProps } from 'react';
import { getMyProfile } from '@/app/actions/profile.actions';
import { getMyPersonalProfileAction } from '@/app/actions/personal-profile.actions';
import { getPublicListingsByUser } from '@/app/actions/user-listings.actions';
import { getMyBrokerStatusAction } from '@/app/actions/broker-verification.actions';
import { getPublicPaymentMethods } from '@/app/actions/admin-payment-methods.actions';
import {
  getMyBillingAction,
  getMyLandTransactionsAction,
  getMyTopupOrdersAction,
  getTopupPackagesAction,
} from '@/app/actions/package-billing.actions';
import { toProfileListingCards } from '@/lib/profile-listings';
import type { MapAccount, MapAccountDataSection } from '@/lib/map-account';
import { loadMapAccount } from '@/lib/server/map-account';
import { getAccessToken } from '@/lib/cookies';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import {
  getMyNotificationsAction,
  getMyUnreadNotificationCountAction,
  type NotificationsPage,
} from '@/app/actions/notifications.actions';
import type { MyBrokerStatus } from '@/lib/broker-verification';
import type { ProfileForm } from '@/components/auth/forms/ProfileForm';
import type { PersonalProfileEditor } from '@/components/dashboard/PersonalProfileEditor';
import type { PackageBillingPanel } from '@/components/dashboard/PackageBillingPanel';

export type MapAccountSectionData =
  | { section: 'profile'; props: ComponentProps<typeof ProfileForm> }
  | {
      section: 'public-profile';
      /** Chưa đủ điều kiện (không phải môi giới đã xác thực) */
      lockedPosterRole: string | null | undefined;
      editor: ComponentProps<typeof PersonalProfileEditor> | null;
      error: string | null;
    }
  | { section: 'password'; hasPassword: boolean }
  | { section: 'billing'; props: Omit<ComponentProps<typeof PackageBillingPanel>, 'onPageChange'> }
  | { section: 'broker'; status: MyBrokerStatus | null; error: string | null };

export type MapAccountSectionResult =
  | { ok: true; data: MapAccountSectionData }
  | { ok: false; error: string; needLogin?: boolean };

/**
 * Nạp dữ liệu cho modal tài khoản trên /maps — cùng nguồn với các trang /dashboard tương ứng
 * (settings, billing, xac-thuc-moi-gioi) để dùng lại đúng component của dashboard.
 */
export async function loadMapAccountSectionAction(
  section: MapAccountDataSection,
  opts?: { page?: number },
): Promise<MapAccountSectionResult> {
  if (section === 'billing') {
    const page = Math.max(1, Math.floor(Number(opts?.page) || 1));
    const [billing, transactions, topupPackages, topupOrders, paymentMethods] = await Promise.all([
      getMyBillingAction(),
      getMyLandTransactionsAction(page),
      getTopupPackagesAction(),
      getMyTopupOrdersAction(),
      getPublicPaymentMethods(),
    ]);
    return {
      ok: true,
      data: {
        section,
        props: {
          billing: billing.data,
          loadError: billing.error,
          transactions: transactions.items,
          pagination: transactions.pagination,
          topupPackages,
          topupOrders,
          paymentMethods,
        },
      },
    };
  }

  if (section === 'broker') {
    const { status, error } = await getMyBrokerStatusAction();
    return { ok: true, data: { section, status, error } };
  }

  const profile = await getMyProfile();
  if (!profile) return { ok: false, error: 'Vui lòng đăng nhập để tiếp tục.', needLogin: true };

  if (section === 'password') {
    return { ok: true, data: { section, hasPassword: profile.hasPassword === true } };
  }

  if (section === 'public-profile') {
    const canUse = profile.posterRole === 'moi_gioi' && (profile.brokerLevel ?? 0) >= 1;
    const [personal, previewListings] = await Promise.all([
      getMyPersonalProfileAction(),
      canUse ? getPublicListingsByUser(profile.id, { limit: 24 }) : Promise.resolve(null),
    ]);
    if (personal.data && !personal.data.eligible) {
      return {
        ok: true,
        data: { section, lockedPosterRole: profile.posterRole ?? null, editor: null, error: null },
      };
    }
    if (!personal.data) {
      return {
        ok: true,
        data: {
          section,
          lockedPosterRole: undefined,
          editor: null,
          error: personal.error || 'Không tải được hồ sơ cá nhân.',
        },
      };
    }
    return {
      ok: true,
      data: {
        section,
        lockedPosterRole: undefined,
        error: null,
        editor: {
          initial: personal.data,
          account: {
            fullname: profile.fullname,
            avatarUrl: profile.avatarUrl ?? null,
            phone: profile.phone ?? null,
            email: profile.email,
            bio: profile.bio ?? null,
            brokerLevel: profile.brokerLevel ?? 0,
            brokerLevelLabel: profile.brokerLevelLabel ?? null,
            posterRole: profile.posterRole ?? null,
          },
          preview: {
            accountId: profile.id,
            memberSince: profile.createdAt ?? null,
            listings: toProfileListingCards(previewListings?.items ?? []),
            listingTotal: previewListings?.total ?? 0,
          },
          address: {
            provinceId: profile.provinceId ?? '',
            wardId: profile.wardId ?? '',
            addressDetail: profile.addressDetail ?? '',
          },
        },
      },
    };
  }

  return {
    ok: true,
    data: {
      section: 'profile',
      props: {
        email: profile.email,
        fullname: profile.fullname,
        phone: profile.phone ?? '',
        avatarUrl: profile.avatarUrl ?? null,
        publicCode: profile.publicCode ?? null,
        idNumberMasked: profile.idNumberMasked ?? null,
        gender: profile.gender ?? null,
      },
    },
  };
}

/** Thông tin thẻ tài khoản (ví, gói, thông báo…) — cập nhật panel bản đồ mà không dựng lại trang. */
export async function getMapAccountAction(): Promise<MapAccount | null> {
  return loadMapAccount();
}

/* ------------------------------------------------------------ thông báo */

/** Danh sách thông báo cho panel bản đồ (kèm số chưa đọc mới nhất). */
export async function getMapNotificationsAction(opts?: {
  page?: number;
  unreadOnly?: boolean;
}): Promise<NotificationsPage & { unread: number }> {
  const [list, unread] = await Promise.all([
    getMyNotificationsAction({
      page: Math.max(1, Math.floor(Number(opts?.page) || 1)),
      limit: 15,
      isRead: opts?.unreadOnly ? false : null,
    }),
    getMyUnreadNotificationCountAction(),
  ]);
  return { ...list, unread };
}

/**
 * Đánh dấu đã đọc — KHÔNG revalidatePath (khác action dashboard) để Next không dựng lại trang /maps.
 */
async function patchNotification(path: string): Promise<{ error: string | null }> {
  const token = getAccessToken();
  if (!token) return { error: 'Vui lòng đăng nhập lại.' };
  try {
    const response = await nestFetch(`${getNestApiBaseUrl()}${path}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      cache: 'no-store',
    });
    return response.ok ? { error: null } : { error: `Không cập nhật được thông báo (${response.status}).` };
  } catch {
    return { error: 'Không kết nối được máy chủ.' };
  }
}

export async function markMapNotificationReadAction(id: string) {
  return patchNotification(`/notifications/${encodeURIComponent(id)}/read`);
}

export async function markAllMapNotificationsReadAction() {
  return patchNotification('/notifications/me/read-all');
}
