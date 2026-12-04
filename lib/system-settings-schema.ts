export type SystemSettingValueType = 'int' | 'bool' | 'decimal' | 'string';

export type SystemSettingGroupId =
  | 'listing'
  | 'upload'
  | 'map_search'
  | 'auth'
  | 'contact'
  | 'billing';

export type SystemSettingField = {
  key: string;
  type: SystemSettingValueType;
  defaultValue: string | number | boolean;
  label: string;
  hint?: string;
  placeholder?: string;
  min?: number;
  max?: number;
  step?: number;
};

export type SystemSettingGroup = {
  id: SystemSettingGroupId;
  title: string;
  description: string;
  fields: SystemSettingField[];
};

export const SYSTEM_SETTING_GROUPS: SystemSettingGroup[] = [
  {
    id: 'listing',
    title: 'Tin đăng',
    description: 'Hiệu lực tin, duyệt, giới hạn ảnh và số tin đang hoạt động.',
    fields: [
      {
        key: 'listing_duration_days',
        type: 'int',
        defaultValue: 30,
        label: 'Số ngày hiệu lực của tin',
        hint: 'Không còn áp dụng cho tin người dùng — hạn tin theo Gói cước (nhóm "Gói cước & LAND").',
        min: 1,
      },
      {
        key: 'listing_renewal_days',
        type: 'int',
        defaultValue: 15,
        label: 'Số ngày gia hạn mỗi lần',
        hint: 'Chủ tin bấm Gia hạn (tính phí) hoặc admin gia hạn thủ công → cộng thêm số ngày này vào hạn tin.',
        min: 1,
        max: 365,
      },
      {
        key: 'listing_renewal_price_land',
        type: 'int',
        defaultValue: 10,
        label: 'Phí gia hạn tin (LAND)',
        hint: 'Trừ thẳng ví LAND mỗi lần chủ tin gia hạn. 0 = miễn phí. Admin gia hạn thủ công không tính phí.',
        min: 0,
        max: 100000,
      },
      {
        key: 'listing_renewal_window_days',
        type: 'int',
        defaultValue: 7,
        label: 'Cho gia hạn trong N ngày cuối',
        hint: 'Nút Gia hạn của chủ tin chỉ hiện khi tin còn ≤ N ngày hoặc đã hết hạn.',
        min: 1,
        max: 365,
      },
      {
        key: 'listing_expiring_notice_days',
        type: 'int',
        defaultValue: 3,
        label: 'Gửi nhắc trước hạn N ngày',
        min: 0,
      },
      {
        key: 'listing_auto_approve',
        type: 'bool',
        defaultValue: false,
        label: 'Tự duyệt tin hay chờ admin',
        hint: 'Bật = tự duyệt; Tắt = chờ admin duyệt.',
      },
      {
        key: 'listing_max_images',
        type: 'int',
        defaultValue: 15,
        label: 'Số ảnh tối đa mỗi tin',
        min: 1,
      },
      {
        key: 'listing_min_images',
        type: 'int',
        defaultValue: 1,
        label: 'Số ảnh tối thiểu',
        min: 0,
      },
      {
        key: 'listing_max_active_per_user',
        type: 'int',
        defaultValue: 5,
        label: 'Số tin đang hoạt động tối đa / tài khoản',
        hint: 'Không còn áp dụng — hạn mức tin theo Gói cước (miễn phí cấu hình ở nhóm "Gói cước & LAND").',
        min: 1,
      },
      {
        key: 'listing_edit_requires_reapprove',
        type: 'bool',
        defaultValue: true,
        label: 'Sửa tin có phải duyệt lại không',
      },
    ],
  },
  {
    id: 'billing',
    title: 'Gói cước & LAND',
    description:
      'Hạn đơn nạp, tỷ giá tham chiếu và số tin miễn phí khi chưa mua gói (theo vai trò người đăng).',
    fields: [
      {
        key: 'land_vnd_rate',
        type: 'int',
        defaultValue: 1000,
        label: 'Tỷ giá tham chiếu: 1 LAND ≈ bao nhiêu VNĐ',
        hint: 'Chỉ để ước tính giá trị gói dịch vụ. Số tiền nạp thực tế theo từng Gói nạp.',
        min: 1,
      },
      {
        key: 'topup_order_expire_minutes',
        type: 'int',
        defaultValue: 15,
        label: 'Đơn nạp tự huỷ sau (phút)',
        hint: 'Quá hạn chưa thanh toán thì đơn tự huỷ. Tiền đúng mã về muộn vẫn được SePay cộng LAND; người dùng có thể yêu cầu kiểm tra.',
        min: 5,
        max: 1440,
      },
      {
        key: 'package_free_listings_landlord',
        type: 'int',
        defaultValue: 1,
        label: 'Tin miễn phí — Chủ nhà / Đang thuê / Khách',
        hint: 'Tin miễn phí không hết hạn. Gói Chủ nhà 3 – 5 – 10 tin tạo ở trang Gói cước dịch vụ.',
        min: 0,
        max: 100,
      },
      {
        key: 'package_free_listings_broker',
        type: 'int',
        defaultValue: 0,
        label: 'Tin miễn phí — Môi giới',
        hint: '0 = môi giới phải mua gói mới đăng được tin.',
        min: 0,
        max: 100,
      },
    ],
  },
  {
    id: 'upload',
    title: 'Upload',
    description: 'Giới hạn dung lượng và định dạng ảnh tải lên.',
    fields: [
      {
        key: 'upload_max_file_size_mb',
        type: 'int',
        defaultValue: 5,
        label: 'Dung lượng tối đa mỗi ảnh (MB)',
        min: 1,
      },
      {
        key: 'upload_allowed_types',
        type: 'string',
        defaultValue: 'jpg,jpeg,png,webp',
        label: 'Định dạng ảnh cho phép',
        hint: 'Phân tách bằng dấu phẩy, không khoảng trắng thừa.',
        placeholder: 'jpg,jpeg,png,webp',
      },
    ],
  },
  {
    id: 'map_search',
    title: 'Bản đồ / tìm kiếm',
    description: 'Tâm bản đồ mặc định (Cần Thơ) và tùy chọn bán kính tìm kiếm.',
    fields: [
      {
        key: 'map_default_lat',
        type: 'decimal',
        defaultValue: 10.0452,
        label: 'Tâm bản đồ mặc định — lat',
        step: 0.0001,
      },
      {
        key: 'map_default_lng',
        type: 'decimal',
        defaultValue: 105.7469,
        label: 'Tâm bản đồ mặc định — lng',
        step: 0.0001,
      },
      {
        key: 'map_default_zoom',
        type: 'int',
        defaultValue: 13,
        label: 'Mức zoom mặc định',
        min: 1,
        max: 22,
      },
      {
        key: 'search_radius_options',
        type: 'string',
        defaultValue: '1,3,5',
        label: 'Các bán kính (km) cho phép chọn',
        hint: 'Danh sách số km, phân tách bằng dấu phẩy.',
        placeholder: '1,3,5',
      },
      {
        key: 'search_default_radius_km',
        type: 'int',
        defaultValue: 3,
        label: 'Bán kính mặc định (km)',
        min: 1,
      },
      {
        key: 'search_page_size',
        type: 'int',
        defaultValue: 20,
        label: 'Số tin mỗi trang',
        min: 1,
        max: 100,
      },
    ],
  },
  {
    id: 'auth',
    title: 'Xác thực',
    description: 'OTP, xác minh email, đặt lại mật khẩu và khóa đăng nhập.',
    fields: [
      {
        key: 'otp_length',
        type: 'int',
        defaultValue: 6,
        label: 'Độ dài mã OTP',
        min: 4,
        max: 8,
      },
      {
        key: 'otp_expiry_minutes',
        type: 'int',
        defaultValue: 5,
        label: 'Thời gian sống của OTP (phút)',
        min: 1,
      },
      {
        key: 'otp_resend_cooldown_seconds',
        type: 'int',
        defaultValue: 60,
        label: 'Thời gian chờ giữa 2 lần gửi OTP (giây)',
        min: 0,
      },
      {
        key: 'otp_max_resend_per_day',
        type: 'int',
        defaultValue: 5,
        label: 'Số lần gửi lại tối đa / ngày',
        min: 1,
      },
      {
        key: 'email_verify_token_expiry_hours',
        type: 'int',
        defaultValue: 24,
        label: 'Hạn token xác minh email (giờ)',
        min: 1,
      },
      {
        key: 'reset_password_token_expiry_minutes',
        type: 'int',
        defaultValue: 30,
        label: 'Hạn token đặt lại mật khẩu (phút)',
        min: 1,
      },
      {
        key: 'login_max_failed_attempts',
        type: 'int',
        defaultValue: 5,
        label: 'Số lần sai trước khi khóa',
        min: 1,
      },
      {
        key: 'login_lock_duration_minutes',
        type: 'int',
        defaultValue: 15,
        label: 'Thời gian khóa tài khoản (phút)',
        min: 1,
      },
    ],
  },
  {
    id: 'contact',
    title: 'Liên hệ / hiển thị',
    description: 'Thông tin hỗ trợ chân trang và chế độ bảo trì.',
    fields: [
      {
        key: 'contact_hotline',
        type: 'string',
        defaultValue: '',
        label: 'SĐT hỗ trợ',
        placeholder: 'Ví dụ: 0868 xxx xxx',
      },
      {
        key: 'contact_email',
        type: 'string',
        defaultValue: '',
        label: 'Email hỗ trợ',
        placeholder: 'support@example.com',
      },
      {
        key: 'contact_address',
        type: 'string',
        defaultValue: 'Phường Cái Răng, TP. Cần Thơ',
        label: 'Địa chỉ chân trang',
        placeholder: 'Phường Cái Răng, TP. Cần Thơ',
      },
      {
        key: 'social_facebook',
        type: 'string',
        defaultValue: '',
        label: 'Facebook URL',
        placeholder: 'https://www.facebook.com/...',
      },
      {
        key: 'social_zalo',
        type: 'string',
        defaultValue: '',
        label: 'Zalo OA URL',
        placeholder: 'https://zalo.me/...',
      },
      {
        key: 'social_linkedin',
        type: 'string',
        defaultValue: '',
        label: 'LinkedIn URL',
        placeholder: 'https://www.linkedin.com/company/...',
      },
      {
        key: 'social_tiktok',
        type: 'string',
        defaultValue: '',
        label: 'TikTok URL',
        placeholder: 'https://www.tiktok.com/@...',
      },
      {
        key: 'site_maintenance_mode',
        type: 'bool',
        defaultValue: false,
        label: 'Bật chế độ bảo trì',
        hint:
          'Sau khi bật, chế độ bảo trì có hiệu lực sau 5 phút. Tắt thì hết ngay. Site công khai sẽ hiển thị trang bảo trì.',
      },
    ],
  },
];

export type SystemSettingsMap = Record<string, string | number | boolean>;

export function getAllSystemSettingFields(): SystemSettingField[] {
  return SYSTEM_SETTING_GROUPS.flatMap((group) => group.fields);
}

export function getDefaultSystemSettings(): SystemSettingsMap {
  const defaults: SystemSettingsMap = {};
  for (const field of getAllSystemSettingFields()) {
    defaults[field.key] = field.defaultValue;
  }
  return defaults;
}

export function coerceSystemSettingValue(
  field: SystemSettingField,
  raw: unknown,
): string | number | boolean {
  if (raw == null || raw === '') {
    return field.defaultValue;
  }

  switch (field.type) {
    case 'bool': {
      if (typeof raw === 'boolean') return raw;
      const s = String(raw).trim().toLowerCase();
      return s === '1' || s === 'true' || s === 'yes' || s === 'on';
    }
    case 'int': {
      const n = Number(raw);
      if (!Number.isFinite(n)) return field.defaultValue as number;
      return Math.trunc(n);
    }
    case 'decimal': {
      const n = Number(raw);
      if (!Number.isFinite(n)) return field.defaultValue as number;
      return n;
    }
    case 'string':
    default:
      return String(raw);
  }
}

export function mergeSystemSettings(
  saved: Partial<SystemSettingsMap> | null | undefined,
): SystemSettingsMap {
  const merged = getDefaultSystemSettings();
  if (!saved) return merged;
  const fieldsByKey = new Map(getAllSystemSettingFields().map((f) => [f.key, f]));
  for (const [key, value] of Object.entries(saved)) {
    const field = fieldsByKey.get(key);
    if (!field) continue;
    merged[key] = coerceSystemSettingValue(field, value);
  }
  return merged;
}
