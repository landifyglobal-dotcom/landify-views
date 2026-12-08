/**
 * Hồ sơ môi giới công khai — URL có tên để Google khớp tìm kiếm "Môi giới {Họ tên}":
 *   /moi-gioi/{ho-ten-khong-dau}-{maCaNhan20}   vd. /moi-gioi/dang-thi-kieu-my-E61BBFBC0ED8D2866E46
 * Link cũ /ho-so/{ma} và slug tên sai (đổi tên) → 301 về URL chuẩn (middleware).
 */
import { CAN_THO_WARDS_NEW } from '@/lib/can-tho-admin-units';
import { seoSlug } from '@/lib/map-seo';

export const BROKER_DIRECTORY_PATH = '/moi-gioi';

const CODE_RE = /^[A-Za-z0-9]{20}$/;

export function brokerProfilePath(p: { fullname?: string | null; publicCode: string }): string {
  const name = seoSlug(p.fullname || '') || 'moi-gioi';
  return `${BROKER_DIRECTORY_PATH}/${name}-${p.publicCode}`;
}

/** "dang-thi-kieu-my-E61B…" → mã cá nhân 20 ký tự (null nếu không hợp lệ) */
export function brokerCodeFromSlug(slug: string): string | null {
  const raw = decodeURIComponent(String(slug || ''));
  const code = raw.slice(-20);
  if (!CODE_RE.test(code)) return null;
  if (raw.length > 20 && raw[raw.length - 21] !== '-') return null;
  return code;
}

/** Tham số URL lọc danh bạ theo khu vực: /moi-gioi?khu-vuc=cai-rang */
export const BROKER_AREA_PARAM = 'khu-vuc';

type AreaWard = (typeof CAN_THO_WARDS_NEW)[number];

/**
 * Môi giới hoạt động ở xã/phường này: phường của tài khoản trùng, hoặc "khu vực hoạt động" tự khai
 * (văn bản tự do, vd. "Ninh Kiều, Cái Răng") có nhắc tên xã/phường.
 */
export function brokerCoversWard(
  b: { wardId?: string | null; serviceArea?: string | null; serviceWardIds?: string[] | null },
  ward: AreaWard,
): boolean {
  if (b.wardId && String(b.wardId) === ward.id) return true;
  if (b.serviceWardIds?.includes(ward.id)) return true;
  const text = seoSlug(b.serviceArea || '');
  return text ? `-${text}-`.includes(`-${ward.slug}-`) : false;
}

/** Các xã/phường có ít nhất một môi giới hoạt động, kèm số môi giới (nhiều → ít, rồi theo tên) */
export function brokerAreaOptions(
  brokers: Array<{ wardId?: string | null; serviceArea?: string | null; serviceWardIds?: string[] | null }>,
) {
  return CAN_THO_WARDS_NEW.map((ward) => ({ ward, count: brokers.filter((b) => brokerCoversWard(b, ward)).length }))
    .filter((o) => o.count > 0)
    .sort((a, b) => b.count - a.count || a.ward.name.localeCompare(b.ward.name, 'vi'));
}

export function brokerLevelText(level: number): string {
  return level >= 2 ? 'Môi giới chuyên nghiệp' : 'Môi giới đã xác thực';
}

/** Nhãn mục còn thiếu để hồ sơ được lên Google / danh bạ (khớp profileMissing ở users_service) */
export const PROFILE_MISSING_LABEL: Record<string, string> = {
  fullname: 'Họ tên đầy đủ (trong Cài đặt → Thông tin)',
  avatar: 'Ảnh đại diện',
  headline: 'Chức danh / giới thiệu ngắn',
  serviceArea: 'Phường/xã trong mục Địa chỉ & liên hệ',
  contact: 'Số Zalo, hoặc bật hiển thị số điện thoại',
};

/** Kiểm tra hồ sơ hoàn thiện ngay trên form (cùng quy tắc profileMissing ở users_service) */
export function profileMissingDraft(d: {
  fullname?: string | null;
  avatarUrl?: string | null;
  phone?: string | null;
  wardId?: string | null;
  headline?: string | null;
  serviceArea?: string | null;
  zaloPhone?: string | null;
  showPhone?: boolean;
}): string[] {
  const t = (v?: string | null) => String(v ?? '').trim();
  const missing: string[] = [];
  if (t(d.fullname).length < 2) missing.push('fullname');
  if (!t(d.avatarUrl)) missing.push('avatar');
  if (!t(d.headline)) missing.push('headline');
  if (!t(d.serviceArea) && !t(d.wardId)) missing.push('serviceArea');
  if (!t(d.zaloPhone) && !(d.showPhone !== false && t(d.phone))) missing.push('contact');
  return missing;
}
