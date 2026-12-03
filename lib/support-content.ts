/** Nội dung trang Hỗ trợ — dùng chung cho /ho-tro và modal hỗ trợ trên bản đồ. */

export const SUPPORT_HOW_TO_USE = [
  {
    n: '1',
    title: 'Bản đồ',
    body: 'Mở bản đồ, zoom khu vực gần trường hoặc nơi làm việc và lọc bán kính tìm phòng.',
  },
  {
    n: '2',
    title: 'Lọc nhu cầu',
    body: 'Chọn giá, diện tích, loại phòng, tiện nghi, an ninh và tin đặc biệt phù hợp.',
  },
  {
    n: '3',
    title: 'So sánh tin',
    body: 'Xem vị trí, tiện ích lân cận, chi phí đi kèm rồi lưu tin yêu thích để đối chiếu.',
  },
  {
    n: '4',
    title: 'Đăng tin',
    body: 'Chủ nhà / môi giới đăng tin có ghim vị trí thật; tin được kiểm duyệt trước khi hiện.',
  },
] as const;

export const SUPPORT_FAQS = [
  {
    q: 'Làm thế nào để tìm phòng trên bản đồ?',
    a: "Vào mục 'Bản đồ' trên menu, zoom đến khu vực cần tìm. Bạn có thể đặt gim theo bán kính, vẽ vùng hoặc lọc theo giá, diện tích và tiện nghi.",
  },
  {
    q: 'Làm sao để xem tiện ích quanh phòng trọ?',
    a: 'Trên bản đồ, bật lớp tiện ích lân cận để xem trường học, chợ, siêu thị, bệnh viện trong bán kính 1–5 km quanh tin đăng.',
  },
  {
    q: 'Làm sao để đăng tin cho thuê phòng?',
    a: "Đăng nhập tài khoản, chọn 'Đăng tin', điền thông tin phòng, ảnh và ghim vị trí trên bản đồ. Tin sẽ được duyệt trước khi hiển thị công khai.",
  },
  {
    q: 'Tin đăng có được kiểm duyệt không?',
    a: 'Có. Mọi tin công khai đều qua kiểm duyệt. Người dùng cũng có thể báo cáo tin sai hoặc dấu hiệu lừa đảo.',
  },
  {
    q: 'Làm sao để liên hệ bộ phận hỗ trợ?',
    a: 'Bạn có thể gọi hotline, gửi email hoặc nhắn Zalo theo thông tin trên trang này. Đội ngũ hỗ trợ phản hồi trong thời gian sớm nhất.',
  },
  {
    q: 'Thời gian hỗ trợ là khi nào?',
    a: 'Chúng tôi hỗ trợ trong giờ hành chính qua hotline và các kênh trực tuyến. Tin nhắn ngoài giờ sẽ được xử lý vào phiên làm việc tiếp theo.',
  },
  {
    q: 'Làm sao để đăng ký tài khoản?',
    a: "Nhấp 'Đăng ký' góc phải màn hình, nhập thông tin theo hướng dẫn. Tài khoản miễn phí để lưu tin yêu thích và quản lý tin đăng.",
  },
  {
    q: 'LANDIFI có dùng được trên điện thoại không?',
    a: 'Có. LANDIFI chạy trên trình duyệt web, tối ưu cho cả điện thoại và máy tính — không cần cài đặt phức tạp.',
  },
  {
    q: 'Tin đăng hết hạn khi nào?',
    a: 'Tin có hiệu lực khoảng 30 ngày. Hết hạn nếu không gia hạn — giúp danh sách luôn còn những tin đang thực sự sử dụng.',
  },
  {
    q: 'Làm sao phân biệt chủ nhà / ở ghép / môi giới?',
    a: 'Mỗi tin được gắn nhãn nguồn đăng. Môi giới cần xác minh danh tính; người thuê nên ưu tiên tin đã kiểm duyệt và liên hệ trực tiếp.',
  },
] as const;

export const SUPPORT_EXPLORE = [
  {
    href: '/maps',
    title: 'Bản đồ phòng trọ',
    body: 'Tìm theo vị trí, bán kính và bộ lọc nâng cao.',
  },
  {
    href: '/tin-dang-tro',
    title: 'Tin đăng',
    body: 'Danh sách tin cho thuê đang hiển thị tại Cần Thơ.',
  },
  {
    href: '/dashboard/tin-dang?tab=dang-tin',
    title: 'Đăng tin',
    body: 'Ghim vị trí thật, đính kèm ảnh — chờ kiểm duyệt.',
  },
  {
    href: '/#cong-cu',
    title: 'Công cụ hỗ trợ',
    body: 'Đo vùng, tiện ích lân cận và so sánh tin nhanh.',
  },
] as const;
