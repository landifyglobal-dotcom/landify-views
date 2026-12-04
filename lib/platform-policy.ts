/**
 * Chính sách, quy định và cam kết sử dụng nền tảng — nội dung dùng chung cho trang /chinh-sach và modal.
 * Chuỗi hỗ trợ `**đậm**` (xem renderPolicyText trong components/policy/PlatformPolicyContent).
 */

export const POLICY_PATH = '/chinh-sach';

export const POLICY_TITLE = 'Chính sách, quy định và cam kết sử dụng nền tảng tìm trọ';

/** Mục con: chuỗi đơn hoặc chuỗi kèm danh sách con */
export type PolicyItem = string | { text: string; children: string[] };

export type PolicyBlock = {
  heading?: string;
  intro?: string;
  ordered?: boolean;
  items: PolicyItem[];
};

export type PolicySection = {
  id: string;
  part: string;
  title: string;
  intro?: string;
  blocks: PolicyBlock[];
};

export const POLICY_INTRO =
  'Chào mừng bạn đến với nền tảng kết nối nhà trọ. Để xây dựng một cộng đồng thuê và cho thuê văn minh, minh bạch, an toàn và hiệu quả, tất cả người dùng khi đăng tin hoặc tương tác trên hệ thống cần tuân thủ nghiêm ngặt các quy định và cam kết dưới đây.';

export const POLICY_SECTIONS: PolicySection[] = [
  {
    id: 'phan-1',
    part: 'Phần 1',
    title: 'Quy định chung về tin đăng',
    intro:
      'Mọi tin đăng (bao gồm tin cho thuê và tin cần tìm trọ) trên hệ thống phải đáp ứng các tiêu chuẩn cơ bản sau:',
    blocks: [
      {
        ordered: true,
        items: [
          '**Tính trung thực:** Thông tin cung cấp phải chính xác, phản ánh đúng thực tế tại thời điểm đăng tải.',
          '**Ngôn ngữ & Hình ảnh:** Sử dụng tiếng Việt có dấu, rõ ràng, lịch sự. Hình ảnh đính kèm phải sắc nét, đúng thực tế, không chứa logo/số điện thoại quảng cáo của bên thứ ba, không vi phạm thuần phong mỹ tục.',
          {
            text: '**Nội dung nghiêm cấm:**',
            children: [
              'Tuyệt đối không đăng tải nội dung lừa đảo, giả mạo, câu kéo tương tác ảo ("treo đầu dê bán thịt chó").',
              'Không đăng tải thông tin vi phạm pháp luật Việt Nam, các phòng trọ/nhà ở không đảm bảo điều kiện an toàn Phòng cháy chữa cháy (PCCC) theo quy định hiện hành.',
              'Không spam tin đăng trùng lặp nhiều lần trong ngày.',
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'phan-2',
    part: 'Phần 2',
    title: 'Quy định & cam kết dành cho chủ trọ (chủ nhà)',
    intro: 'Khi đăng tin cho thuê phòng trọ, nhà nguyên căn, ký túc xá, Chủ trọ cần cam kết:',
    blocks: [
      {
        heading: '1. Minh bạch thông tin tài sản',
        items: [
          '**Giá cả:** Niêm yết rõ ràng giá thuê phòng hàng tháng và **tất cả các chi phí phát sinh** (điện, nước, rác, wifi, phí gửi xe, phí dịch vụ quản lý...). Không tự ý tăng giá bất hợp lý khi khách đến xem trực tiếp.',
          '**Hiện trạng phòng:** Mô tả đúng diện tích, tiện ích đi kèm (máy lạnh, máy giặt, nội thất...), giờ giấc sinh hoạt (tự do hay giới nghiêm) và quy định chung của khu trọ.',
          '**Hình ảnh thực tế:** Sử dụng ảnh/video thật của phòng đang trống. Nếu phòng đã cho thuê, chủ trọ có trách nhiệm cập nhật trạng thái hoặc gỡ/ẩn tin đăng trong vòng **24 giờ**.',
        ],
      },
      {
        heading: '2. Pháp lý và An toàn',
        items: [
          'Cam kết là chủ sở hữu hợp pháp hoặc người được ủy quyền hợp pháp quản lý bất động sản cho thuê.',
          'Đảm bảo khu trọ đáp ứng các tiêu chuẩn an toàn cơ bản về điện, nước, lối thoát hiểm và PCCC, cũng như hỗ trợ đăng ký tạm trú cho người thuê theo quy định của địa phương.',
        ],
      },
      {
        heading: '3. Quy định về Tiền cọc và Hợp đồng',
        items: [
          'Nêu rõ số tiền đặt cọc yêu cầu và thời hạn hợp đồng tối thiểu.',
          'Cam kết hoàn trả tiền cọc (hoặc thực hiện đúng thỏa thuận) nếu giao dịch không thành công do lỗi từ phía chủ trọ (ví dụ: thông tin sai sự thật so với tin đăng).',
        ],
      },
    ],
  },
  {
    id: 'phan-3',
    part: 'Phần 3',
    title: 'Quy định & cam kết dành cho môi giới / cộng tác viên',
    intro:
      'Nền tảng tôn trọng vai trò kết nối của Môi giới, tuy nhiên yêu cầu sự minh bạch tuyệt đối để bảo vệ quyền lợi người lao động:',
    blocks: [
      {
        heading: '1. Định danh rõ ràng',
        items: [
          'Bắt buộc khai báo đúng vai trò là **Môi giới** trên tài khoản và trong nội dung tin đăng. Tuyệt đối không mạo danh "Chính chủ" để tiếp cận khách hàng.',
        ],
      },
      {
        heading: '2. Minh bạch về Phí dịch vụ (Nếu có)',
        items: [
          'Nếu có thu phí dẫn xem phòng hoặc phí môi giới từ người đi thuê, phải **thông báo công khai, rõ ràng mức phí và điều kiện thu phí** ngay trong nội dung tin đăng và trước khi hẹn khách đi xem.',
          'Nghiêm cấm hành vi thu phí dẫn xem phòng nhưng dẫn khách đến các địa điểm không đúng như mô tả ban đầu.',
        ],
      },
      {
        heading: '3. Trách nhiệm thông tin',
        items: [
          'Chỉ đăng tải các phòng trọ đang thực sự còn trống và đã được sự đồng ý cho phép môi giới từ phía Chủ trọ.',
          'Hỗ trợ khách thuê làm việc trực tiếp với chủ nhà khi ký kết hợp đồng và bàn giao tiền cọc.',
        ],
      },
    ],
  },
  {
    id: 'phan-4',
    part: 'Phần 4',
    title: 'Quy định & cam kết dành cho người lao động (người tìm trọ)',
    intro: 'Người lao động khi đăng tin "Cần tìm trọ" hoặc liên hệ thuê phòng cần tuân thủ:',
    blocks: [
      {
        heading: '1. Nội dung tin đăng tìm trọ',
        items: [
          'Cung cấp rõ ràng các tiêu chí mong muốn: Khu vực (Quận/Huyện, gần KCN/trường học...), mức ngân sách dự kiến, số lượng người ở, loại hình phòng (ở ghép, phòng riêng, có gác...) và thời gian dự kiến chuyển vào.',
          'Không để lại thông tin liên hệ giả mạo hoặc đăng tin nhằm mục đích quảng cáo, rao vặt trá hình.',
        ],
      },
      {
        heading: '2. Văn hóa giao tiếp và Xem phòng',
        items: [
          'Tôn trọng thời gian của Chủ trọ/Môi giới. Nếu đã hẹn lịch xem phòng nhưng có việc đột xuất không thể đến, vui lòng thông báo hủy/dời lịch trước ít nhất **1 - 2 giờ**.',
          'Giữ thái độ lịch sự, văn minh khi trao đổi và tham quan khu trọ.',
        ],
      },
      {
        heading: '3. Tự bảo vệ và Cảnh giác lừa đảo',
        items: [
          '**Không chuyển khoản đặt cọc trước** khi chưa trực tiếp đến xem phòng, kiểm tra giấy tờ tùy thân của chủ nhà và đọc kỹ các điều khoản trong hợp đồng thuê trọ.',
          'Mọi giao dịch đặt cọc, thanh toán cần có biên nhận rõ ràng (giấy viết tay có chữ ký hoặc nội dung chuyển khoản ghi rõ mục đích).',
        ],
      },
    ],
  },
  {
    id: 'phan-5',
    part: 'Phần 5',
    title: 'Cơ chế xử lý vi phạm & miễn trừ trách nhiệm',
    blocks: [
      {
        heading: '1. Chế tài xử lý vi phạm',
        intro:
          'Nền tảng áp dụng các biện pháp xử lý nghiêm khắc đối với các tài khoản vi phạm quy định (đặc biệt là hành vi lừa đảo, báo giá ảo, mạo danh chính chủ):',
        items: [
          '**Lần 1:** Gỡ bỏ tin đăng vi phạm và gửi cảnh báo nhắc nhở.',
          '**Lần 2:** Tạm khóa tính năng đăng tin trong vòng 07 - 30 ngày.',
          '**Lần 3 hoặc vi phạm nghiêm trọng (Lừa đảo, chiếm đoạt tài sản):** Khóa tài khoản vĩnh viễn, đưa số điện thoại/thông tin định danh vào danh sách đen (Blacklist) và phối hợp cung cấp thông tin cho cơ quan chức năng nếu có yêu cầu.',
        ],
      },
      {
        heading: '2. Cam kết của Nền tảng & Miễn trừ trách nhiệm',
        items: [
          'Nền tảng đóng vai trò là cầu nối thông tin, nỗ lực kiểm duyệt để mang lại môi trường tìm trọ sạch và uy tín nhất.',
          'Nền tảng không trực tiếp tham gia vào quá trình đàm phán, ký kết hợp đồng hay giao nhận tiền bạc giữa các bên, do đó được miễn trừ trách nhiệm đối với các tranh chấp dân sự phát sinh từ giao dịch trực tiếp ngoài hệ thống. Tuy nhiên, chúng tôi cam kết hỗ trợ cung cấp dữ liệu lịch sử tin đăng để bảo vệ quyền lợi chính đáng của người dùng khi xảy ra sự cố.',
        ],
      },
    ],
  },
];

export const POLICY_AGREEMENT =
  'Bằng việc nhấn nút **"Đăng tin"** hoặc tiếp tục sử dụng dịch vụ, bạn xác nhận đã đọc, hiểu rõ và đồng ý tuân thủ toàn bộ Chính sách, Quy định và Cam kết nêu trên.';
