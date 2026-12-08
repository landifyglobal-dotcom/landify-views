'use server';

import { nestFetch } from '@/lib/server/nest-fetch';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import { nestJson } from '@/lib/server/nest-json';
import { normalizeProfileTheme, type ProfileThemeId } from '@/lib/profile-themes';
import { revalidatePath } from 'next/cache';
import { brokerProfilePath, BROKER_DIRECTORY_PATH } from '@/lib/broker-profile';

/** Phần người dùng tự soạn cho trang /ho-so/{publicCode} */
export type PersonalProfileInput = {
  isPublished: boolean;
  headline: string;
  /** Văn bản khu vực — tự dựng từ danh sách xã/phường đã chọn (hoặc nội dung cũ tự gõ) */
  serviceArea: string;
  /** Mã xã/phường (Cần Thơ) môi giới hoạt động — tối đa 30 */
  serviceWardIds: string[];
  /** Số năm làm việc — số liệu nổi bật duy nhất người dùng tự khai */
  yearsExperience: number | null;
  zaloPhone: string;
  officeAddress: string;
  workingHours: string;
  commitment: string;
  showPhone: boolean;
  showEmail: boolean;
  /** Màu chủ đạo trang hồ sơ */
  themeColor: ProfileThemeId;
};

export type MyPersonalProfile = {
  /** Chỉ môi giới đã xác thực mới được soạn / công khai hồ sơ */
  eligible: boolean;
  exists: boolean;
  publicCode: string | null;
  /** Họ tên tài khoản — dựng URL /moi-gioi/{ho-ten}-{ma} */
  fullname: string | null;
  profile: PersonalProfileInput & { updatedAt: string | null };
  /** Đủ thông tin để lên Google / danh bạ môi giới (khi đã công khai) */
  complete: boolean;
  /** Mục còn thiếu: fullname | avatar | headline | serviceArea | contact */
  missing: string[];
};

/** Hồ sơ công khai: phần tự soạn + dữ liệu tài khoản (không có CCCD / địa chỉ nhà riêng) */
export type PublicPersonalProfile = Omit<PersonalProfileInput, 'isPublished' | 'showPhone' | 'showEmail'> & {
  accountId: number;
  publicCode: string;
  fullname: string;
  avatarUrl: string | null;
  bio: string | null;
  provinceId: string | null;
  wardId: string | null;
  posterRole: string;
  /** 0 chưa xác thực, 1 Môi giới (CCCD), 2 Môi giới chuyên nghiệp */
  brokerLevel: number;
  /** Số chứng chỉ hành nghề — từ hồ sơ Xác thực môi giới đã duyệt (cấp 2) */
  brokerCertificateNumber: string | null;
  memberSince: string | null;
  phone: string | null;
  email: string | null;
  updatedAt: string | null;
  /** Hồ sơ hoàn thiện → cho Google lập chỉ mục */
  complete: boolean;
};

/** Thẻ danh bạ môi giới (/moi-gioi) — không có SĐT / email */
export type PublicBrokerCard = {
  publicCode: string;
  fullname: string;
  avatarUrl: string | null;
  wardId: string | null;
  brokerLevel: number;
  headline: string;
  serviceArea: string;
  /** Xã/phường khai báo + phường của tài khoản */
  serviceWardIds: string[];
  /** Địa chỉ chi tiết = văn phòng giao dịch (số nhà, đường…) */
  officeAddress: string;
  yearsExperience: number | null;
  /** Tổng tin đang hiển thị công khai của môi giới */
  listingCount: number;
  updatedAt: string | null;
};

const str = (v: unknown) => (v == null ? '' : String(v));
const strOrNull = (v: unknown) => (v == null || v === '' ? null : String(v));
const wardIdList = (v: unknown): string[] =>
  Array.isArray(v) ? [...new Set(v.map((x) => String(x).trim()).filter((x) => /^\d{5}$/.test(x)))] : [];
const numOrNull = (v: unknown) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));

function normalizeEditable(p: Record<string, unknown>): MyPersonalProfile['profile'] {
  return {
    isPublished: p.isPublished === true,
    headline: str(p.headline),
    serviceArea: str(p.serviceArea),
    serviceWardIds: wardIdList(p.serviceWardIds),
    yearsExperience: numOrNull(p.yearsExperience),
    zaloPhone: str(p.zaloPhone),
    officeAddress: str(p.officeAddress),
    workingHours: str(p.workingHours),
    commitment: str(p.commitment),
    showPhone: p.showPhone !== false,
    showEmail: p.showEmail !== false,
    themeColor: normalizeProfileTheme(p.themeColor),
    updatedAt: strOrNull(p.updatedAt),
  };
}

export async function getMyPersonalProfileAction(): Promise<{ data: MyPersonalProfile | null; error: string | null }> {
  const result = await nestJson<Record<string, unknown>>('/personal-profile/me');
  if (!result.ok) return { data: null, error: result.error };
  const d = result.data ?? {};
  return {
    error: null,
    data: {
      eligible: d.eligible === true,
      exists: d.exists === true,
      publicCode: strOrNull(d.publicCode),
      fullname: strOrNull(d.fullname),
      profile: normalizeEditable((d.profile ?? {}) as Record<string, unknown>),
      complete: d.complete === true,
      missing: Array.isArray(d.missing) ? d.missing.map(String) : [],
    },
  };
}

export async function saveMyPersonalProfileAction(
  input: PersonalProfileInput,
): Promise<{ data: MyPersonalProfile | null; error: string | null; message: string | null }> {
  const body = { ...input };
  const result = await nestJson<Record<string, unknown>>('/personal-profile/me', {
    method: 'PUT',
    body: JSON.stringify(body),
  });
  if (!result.ok) return { data: null, error: result.error, message: null };
  const d = result.data ?? {};
  const data: MyPersonalProfile = {
    eligible: true,
    exists: true,
    publicCode: strOrNull(d.publicCode),
    fullname: strOrNull(d.fullname),
    profile: normalizeEditable((d.profile ?? {}) as Record<string, unknown>),
    complete: d.complete === true,
    missing: Array.isArray(d.missing) ? d.missing.map(String) : [],
  };
  revalidatePath('/dashboard/settings');
  if (data.publicCode) {
    revalidatePath(brokerProfilePath({ fullname: data.fullname, publicCode: data.publicCode }));
    revalidatePath(BROKER_DIRECTORY_PATH);
  }
  return {
    data,
    error: null,
    message: data.profile.isPublished ? 'Đã lưu và công khai hồ sơ.' : 'Đã lưu hồ sơ (chưa công khai).',
  };
}

/** Công khai — không cần đăng nhập */
export async function getPublicPersonalProfile(code: string): Promise<PublicPersonalProfile | null> {
  const raw = String(code || '').trim();
  if (!/^[A-Za-z0-9]{20}$/.test(raw)) return null;
  try {
    const res = await nestFetch(`${getNestApiBaseUrl()}/personal-profile/public/${encodeURIComponent(raw)}`, {
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const d = (await res.json()) as { found?: boolean; profile?: Record<string, unknown> };
    if (!d?.found || !d.profile) return null;
    const p = d.profile;
    const e = normalizeEditable(p);
    return {
      headline: e.headline,
      serviceArea: e.serviceArea,
      serviceWardIds: e.serviceWardIds,
      yearsExperience: e.yearsExperience,
      zaloPhone: e.zaloPhone,
      officeAddress: e.officeAddress,
      workingHours: e.workingHours,
      commitment: e.commitment,
      themeColor: e.themeColor,
      updatedAt: e.updatedAt,
      accountId: Number(p.accountId) || 0,
      publicCode: str(p.publicCode) || raw,
      fullname: str(p.fullname),
      avatarUrl: strOrNull(p.avatarUrl),
      bio: strOrNull(p.bio),
      provinceId: strOrNull(p.provinceId),
      wardId: strOrNull(p.wardId),
      posterRole: str(p.posterRole) || 'khach',
      brokerLevel: Number(p.brokerLevel) || 0,
      brokerCertificateNumber: strOrNull(p.brokerCertificateNumber),
      memberSince: strOrNull(p.memberSince),
      phone: strOrNull(p.phone),
      email: strOrNull(p.email),
      complete: p.complete === true,
    };
  } catch {
    return null;
  }
}

/**
 * Danh bạ môi giới: hồ sơ đã công khai + đã xác thực + hoàn thiện (trang /moi-gioi, trang chủ, sitemap).
 * Backend đã xếp sẵn: điểm uy tín cao → Môi giới chuyên nghiệp → Môi giới xác thực → hồ sơ cập nhật gần nhất;
 * nơi hiển thị giữ nguyên thứ tự này, không sắp xếp lại.
 */
export async function getPublicBrokerDirectory(): Promise<PublicBrokerCard[]> {
  try {
    const res = await nestFetch(`${getNestApiBaseUrl()}/personal-profile/public`, { cache: 'no-store' });
    if (!res.ok) return [];
    const rows = (await res.json()) as Array<Record<string, unknown>>;
    return (Array.isArray(rows) ? rows : [])
      .map((r) => ({
        publicCode: str(r.publicCode),
        fullname: str(r.fullname),
        avatarUrl: strOrNull(r.avatarUrl),
        wardId: strOrNull(r.wardId),
        brokerLevel: Number(r.brokerLevel) || 0,
        headline: str(r.headline),
        serviceArea: str(r.serviceArea),
        serviceWardIds: wardIdList(r.serviceWardIds),
        officeAddress: str(r.officeAddress).trim(),
        yearsExperience: numOrNull(r.yearsExperience),
        listingCount: Number(r.listingCount) || 0,
        updatedAt: strOrNull(r.updatedAt),
      }))
      .filter((r) => /^[A-Za-z0-9]{20}$/.test(r.publicCode) && r.fullname);
  } catch {
    return [];
  }
}

/** Tên tỉnh / phường theo địa giới mới — hiển thị khu vực khi chưa nhập "khu vực hoạt động" */
export async function resolveAreaNames(
  provinceId: string | null,
  wardId: string | null,
): Promise<{ province: string | null; ward: string | null }> {
  if (!provinceId) return { province: null, ward: null };
  const base = getNestApiBaseUrl();
  try {
    const [pRes, wRes] = await Promise.all([
      nestFetch(`${base}/location-data/new/list-all-province`, { next: { revalidate: 86400 } }),
      wardId
        ? nestFetch(`${base}/location-data/new/list-ward/${encodeURIComponent(provinceId)}`, {
            next: { revalidate: 86400 },
          })
        : Promise.resolve(null),
    ]);
    const pJson = pRes.ok ? ((await pRes.json()) as { data?: Array<Record<string, unknown>> }) : null;
    const wJson = wRes?.ok ? ((await wRes.json()) as { data?: Array<Record<string, unknown>> }) : null;
    const province = pJson?.data?.find((r) => String(r.provinceid) === provinceId)?.name;
    const ward = wJson?.data?.find((r) => String(r.wardid) === wardId);
    return {
      province: province ? String(province) : null,
      ward: ward ? String(ward.fullname ?? ward.name ?? '') || null : null,
    };
  } catch {
    return { province: null, ward: null };
  }
}
