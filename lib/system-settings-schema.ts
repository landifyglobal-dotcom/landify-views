export type SystemSettingValueType = 'int' | 'bool' | 'decimal' | 'string';

export type SystemSettingGroupId =
  | 'listing'
  | 'upload'
  | 'map_search'
  | 'auth'
  | 'contact'
  | 'billing'
  | 'scoring'
  | 'location_privacy'
  | 'anti_repost';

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
  {
    // Khoá & mặc định khớp nestjs-gis-ms apps/common/scoring.constant.ts (SCORING_SETTING_SEEDS)
    id: 'scoring',
    title: 'Điểm & xếp hạng',
    description:
      'Điểm uy tín người đăng, điểm chất lượng tin, xếp hạng hiển thị và gom tin trùng cùng một phòng. Thay đổi có hiệu lực trong ~1 phút.',
    fields: [
      {
        key: 'scoring_enable_user_reputation',
        type: 'bool',
        defaultValue: true,
        label: 'Tính điểm uy tín người đăng',
        hint: 'Tắt: không cộng / trừ điểm, điểm hiển thị dùng điểm khởi tạo cho mọi người.',
      },
      {
        key: 'scoring_enable_listing_quality',
        type: 'bool',
        defaultValue: true,
        label: 'Chấm điểm chất lượng tin',
        hint: 'Tin được chấm lại trong vòng 1 phút sau khi sửa.',
      },
      {
        key: 'scoring_enable_ranking',
        type: 'bool',
        defaultValue: false,
        label: 'Xếp tin công khai theo điểm hiển thị',
        hint: 'Áp dụng khi người xem không chọn kiểu sắp xếp. Bật sau khi đã xem điểm các tin có hợp lý.',
      },
      {
        key: 'scoring_enable_duplicate_grouping',
        type: 'bool',
        defaultValue: false,
        label: 'Gom tin trùng cùng một phòng',
        hint: 'Tự gom tin của người đăng khác nhau cùng vị trí, loại phòng, diện tích và giá gần nhau; chỉ hiện tin đại diện.',
      },
      {
        key: 'scoring_enable_time_decay',
        type: 'bool',
        defaultValue: true,
        label: 'Giảm điểm uy tín khi không hoạt động',
      },
      {
        key: 'scoring_grouping_mode',
        type: 'string',
        defaultValue: 'WEIGHTED_ROTATION',
        label: 'Cách chọn tin đại diện',
        hint: 'MASTER_ONLY: luôn tin điểm cao nhất · WEIGHTED_ROTATION: luân phiên top 3 theo tỉ lệ. Tin chủ nhà luôn được ưu tiên.',
        placeholder: 'WEIGHTED_ROTATION',
      },
      {
        key: 'scoring_rotation_weights',
        type: 'string',
        defaultValue: '0.60,0.25,0.15',
        label: 'Tỉ lệ luân phiên top 3',
        placeholder: '0.60,0.25,0.15',
      },
      {
        key: 'scoring_listing_weight',
        type: 'decimal',
        defaultValue: 0.6,
        label: 'Trọng số điểm tin (W_listing)',
        hint: 'W_listing + W_user phải bằng 1.',
        min: 0,
        max: 1,
        step: 0.05,
      },
      {
        key: 'scoring_user_weight',
        type: 'decimal',
        defaultValue: 0.4,
        label: 'Trọng số điểm uy tín (W_user)',
        min: 0,
        max: 1,
        step: 0.05,
      },
      {
        key: 'scoring_initial_user_score',
        type: 'decimal',
        defaultValue: 50,
        label: 'Điểm uy tín khởi tạo',
        min: 0,
        max: 100,
        step: 1,
      },
      {
        key: 'scoring_high_quality_threshold',
        type: 'int',
        defaultValue: 85,
        label: 'Điểm tin tối thiểu để thưởng uy tín',
        hint: 'Hệ thống chưa thu thập GPS / ngày chụp ảnh nên tin hiện tối đa ~80 điểm — hạ mốc này nếu muốn thưởng ngay.',
        min: 0,
        max: 100,
      },
      {
        key: 'scoring_elasticity_threshold',
        type: 'int',
        defaultValue: 85,
        label: 'Ngưỡng co giãn điểm uy tín',
        hint: 'Từ mức này trở lên, điểm cộng bị nhân hệ số co giãn (khó tăng hơn).',
        min: 0,
        max: 100,
      },
      {
        key: 'scoring_elasticity_factor',
        type: 'decimal',
        defaultValue: 0.3,
        label: 'Hệ số co giãn',
        min: 0,
        max: 1,
        step: 0.05,
      },
      {
        key: 'scoring_decay_inactive_days',
        type: 'int',
        defaultValue: 14,
        label: 'Số ngày không hoạt động trước khi giảm điểm',
        min: 1,
        max: 365,
      },
      {
        key: 'scoring_decay_daily_points',
        type: 'decimal',
        defaultValue: 0.5,
        label: 'Điểm trừ mỗi ngày không hoạt động',
        min: 0,
        max: 100,
        step: 0.1,
      },
      {
        key: 'scoring_decay_floor',
        type: 'decimal',
        defaultValue: 50,
        label: 'Mốc sàn khi giảm điểm',
        min: 0,
        max: 100,
        step: 1,
      },
      {
        key: 'scoring_price_band_pct',
        type: 'int',
        defaultValue: 40,
        label: 'Biên độ giá hợp lý (%)',
        hint: 'Giá / m² trong ±X% so với TRUNG VỊ của tin tương đương (cùng loại phòng, hẻm / mặt tiền, diện tích gần bằng; cùng đường → cùng phường → lân cận) thì đạt.',
        min: 1,
        max: 500,
      },
      {
        key: 'scoring_price_min_comparables',
        type: 'int',
        defaultValue: 5,
        label: 'So giá: số tin tương đương tối thiểu',
        hint: 'Tin tương đương = cùng loại phòng, cùng hẻm / mặt tiền, diện tích gần bằng. Ít hơn → không đánh giá giá.',
        min: 2,
        max: 100,
      },
      {
        key: 'scoring_price_area_band_pct',
        type: 'int',
        defaultValue: 40,
        label: 'So giá: diện tích tương đương chênh tối đa (%)',
        min: 5,
        max: 200,
      },
      {
        key: 'scoring_price_nearby_radius_m',
        type: 'int',
        defaultValue: 2000,
        label: 'So giá: bán kính lân cận (m)',
        hint: 'Thứ tự tìm tin so sánh: cùng cung đường → cùng phường → trong bán kính này.',
        min: 200,
        max: 20000,
      },
      {
        key: 'scoring_price_window_days',
        type: 'int',
        defaultValue: 180,
        label: 'So giá: chỉ dùng tin đăng / làm mới trong (ngày)',
        min: 7,
        max: 730,
      },
      {
        key: 'scoring_dup_max_distance_m',
        type: 'int',
        defaultValue: 30,
        label: 'Khoảng cách tối đa coi là cùng phòng (m)',
        min: 1,
        max: 500,
      },
      {
        key: 'scoring_dup_area_tolerance_pct',
        type: 'int',
        defaultValue: 10,
        label: 'Chênh diện tích tối đa (%)',
        min: 0,
        max: 100,
      },
      {
        key: 'scoring_dup_price_tolerance_pct',
        type: 'int',
        defaultValue: 20,
        label: 'Chênh giá tối đa (%)',
        min: 0,
        max: 100,
      },
    ],
  },
  {
    // Khoá & mặc định khớp nestjs-gis-ms apps/common/location-privacy.constant.ts
    id: 'location_privacy',
    title: 'Ẩn vị trí tin',
    description:
      'Người đăng chọn ẩn số nhà hoặc chỉ hiện tên đường; ghim công khai được rải trên trục đường. Đổi cấu hình → vị trí công khai được tính lại trong vài phút.',
    fields: [
      { key: 'privacy_enable', type: 'bool', defaultValue: true, label: 'Cho phép ẩn vị trí', hint: 'Tắt: mọi tin hiển thị đầy đủ địa chỉ và vị trí.' },
      { key: 'privacy_allow_level_1', type: 'bool', defaultValue: true, label: 'Cho phép mức 1 — ẩn số nhà' },
      { key: 'privacy_allow_level_2', type: 'bool', defaultValue: true, label: 'Cho phép mức 2 — chỉ hiện tên đường' },
      { key: 'privacy_level_1_radius_m', type: 'decimal', defaultValue: 50, label: 'Bán kính làm mờ mức 1 (m)', min: 10, max: 2000, step: 5 },
      { key: 'privacy_level_2_radius_m', type: 'decimal', defaultValue: 200, label: 'Bán kính làm mờ mức 2 (m)', hint: 'Phải ≥ bán kính mức 1.', min: 10, max: 5000, step: 10 },
      { key: 'privacy_min_pin_distance_m', type: 'decimal', defaultValue: 25, label: 'Khoảng cách tối thiểu giữa 2 ghim (m)', min: 5, max: 500, step: 5 },
      { key: 'privacy_perpendicular_offset_m', type: 'decimal', defaultValue: 5, label: 'Dịch ghim sang lề khi đường kín chỗ (m)', min: 1, max: 50, step: 1 },
      {
        key: 'privacy_force_public_on_verified_report',
        type: 'bool',
        defaultValue: true,
        label: 'Buộc công khai vị trí khi báo cáo sai địa chỉ được xác minh',
      },
    ],
  },
  {
    // Khoá & mặc định khớp nestjs-gis-ms apps/common/anti-repost.constant.ts
    id: 'anti_repost',
    title: 'Chống xoá tin đăng lại',
    description:
      'Phát hiện người đăng xoá tin rồi đăng lại cùng phòng (địa chỉ, mã phòng, ảnh trùng) để lên đầu trang; trừ điểm uy tín luỹ tiến và khoá đăng tin khi tái phạm.',
    fields: [
      { key: 'anti_repost_enabled', type: 'bool', defaultValue: true, label: 'Bật kiểm tra xoá tin đăng lại' },
      {
        key: 'anti_repost_cooldown_days',
        type: 'int',
        defaultValue: 14,
        label: 'Thời gian đóng băng sau khi xoá / hết hạn (ngày)',
        hint: 'Đăng tin trùng tin đã xoá hoặc hết hạn trong khoảng này bị coi là đăng lại.',
        min: 1,
        max: 365,
      },
      {
        key: 'anti_repost_image_similarity',
        type: 'decimal',
        defaultValue: 0.6,
        label: 'Tỉ lệ ảnh trùng để coi là cùng phòng (0.1 – 1)',
        hint: '0.6 = từ 60% ảnh của tin mới giống ảnh tin cũ.',
        min: 0.1,
        max: 1,
        step: 0.05,
      },
      {
        key: 'anti_repost_hamming_max',
        type: 'int',
        defaultValue: 5,
        label: 'Độ lệch pHash tối đa giữa 2 ảnh giống nhau (bit)',
        hint: '0 = chỉ ảnh giống hệt; 5 = chịu được nén lại, đổi cỡ, chỉnh sáng nhẹ. Trên 10 dễ nhầm ảnh khác.',
        min: 0,
        max: 20,
      },
      {
        key: 'anti_repost_inherit_old_timestamp',
        type: 'bool',
        defaultValue: true,
        label: 'Tin đăng lại giữ ngày đăng của tin cũ (không được đẩy lên đầu)',
      },
      {
        key: 'anti_repost_cross_account',
        type: 'bool',
        defaultValue: true,
        label: 'Kiểm tra chéo tài khoản (cùng SĐT / CCCD)',
      },
      {
        key: 'anti_repost_link_by_device',
        type: 'bool',
        defaultValue: false,
        label: 'Liên kết tài khoản theo thiết bị đăng nhập',
        hint: 'Tắt mặc định — máy dùng chung (quán net, gia đình) dễ phạt nhầm.',
      },
      { key: 'anti_repost_first_offense_points', type: 'decimal', defaultValue: 3, label: 'Điểm trừ vi phạm lần 1', min: 0, max: 100, step: 0.5 },
      { key: 'anti_repost_repeat_multiplier', type: 'decimal', defaultValue: 2, label: 'Hệ số nhân khi tái phạm', min: 1, max: 10, step: 0.5 },
      { key: 'anti_repost_severe_points', type: 'decimal', defaultValue: 10, label: 'Điểm trừ khi vi phạm nặng (bị khoá)', min: 0, max: 100, step: 0.5 },
      { key: 'anti_repost_violation_window_days', type: 'int', defaultValue: 30, label: 'Cửa sổ đếm số lần vi phạm (ngày)', min: 1, max: 365 },
      {
        key: 'anti_repost_max_offenses_before_ban',
        type: 'int',
        defaultValue: 3,
        label: 'Số lần vi phạm thì khoá đăng tin',
        hint: 'Lần thứ N trong cửa sổ → trừ điểm nặng và khoá đăng tin.',
        min: 2,
        max: 20,
      },
      { key: 'anti_repost_temp_ban_days', type: 'int', defaultValue: 7, label: 'Số ngày khoá đăng tin', min: 1, max: 365 },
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
