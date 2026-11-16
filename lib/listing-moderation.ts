/** Lý do từ chối tin đăng — dùng cho select sẵn + gửi email cho người đăng */
export const LISTING_REJECTION_PRESETS = [
  'Ảnh không rõ / thiếu ảnh',
  'SĐT / liên hệ không hợp lệ',
  'Thông tin giá / diện tích sai lệch',
  'Địa chỉ không chính xác',
  'Nội dung mô tả vi phạm',
  'Trùng tin đăng khác',
  'Nghi ngờ lừa đảo / spam',
] as const;

export const LISTING_REJECTION_CUSTOM = '__custom__';
