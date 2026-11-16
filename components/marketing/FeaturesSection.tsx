export function FeaturesSection() {
  return (
    <section className="space-y-12">
      <div className="text-center">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#c9a227]">Giải pháp của chúng tôi</p>
        <h2 className="mt-3 text-3xl font-extrabold text-[#0a2342] sm:text-4xl">Ba giải pháp cốt lõi</h2>
        <p className="mx-auto mt-3 max-w-2xl text-sm leading-7 text-slate-600 sm:text-base">
          Hệ sinh thái GIS toàn diện, từ tờ thửa địa chính đến định giá đất nhà nước và triển khai tích hợp.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-3">
        <Card
          title="GIS Tờ Thửa Địa Chính"
          desc="Số hóa bản đồ tờ thửa, tra cứu theo số thửa/tờ bản đồ/chủ sử dụng và xuất thống kê tự động."
          items={[
            'Tra cứu thửa đất đa tiêu chí',
            'Tích hợp VILIS / ELIS',
            'Cập nhật biến động theo thời gian',
          ]}
        />
        <Card
          title="Giá Đất Nhà Nước"
          desc="Quản lý bảng giá đất theo tỉnh/thành, vị trí tuyến đường và hỗ trợ tính toán nghĩa vụ tài chính."
          items={[
            'Cập nhật bảng giá mới nhất',
            'So sánh biến động qua các năm',
            'Xuất hồ sơ định giá chuẩn mẫu',
          ]}
          featured
        />
        <Card
          title="Triển Khai Giải Pháp Bản Đồ"
          desc="Tư vấn, triển khai và vận hành GIS trọn gói cho cơ quan nhà nước và doanh nghiệp bất động sản."
          items={[
            'Thiết kế hệ thống tùy chỉnh',
            'Tích hợp API vào hệ thống sẵn có',
            'Đào tạo đội ngũ vận hành',
          ]}
        />
      </div>

      <div className="rounded-2xl bg-[#0a2342] px-6 py-8 text-white">
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#e8c252]">Quy trình triển khai</p>
          <h3 className="mt-2 text-2xl font-bold">Bắt đầu chỉ trong 4 bước</h3>
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ['01', 'Khảo sát & Tư vấn'],
            ['02', 'Thu nhận dữ liệu'],
            ['03', 'Triển khai & Tích hợp'],
            ['04', 'Đào tạo & Vận hành'],
          ].map(([num, label]) => (
            <div key={num} className="rounded-xl border border-white/15 bg-white/5 p-4 text-center">
              <p className="text-2xl font-extrabold text-[#e8c252]">{num}</p>
              <p className="mt-1 text-sm font-medium text-slate-100">{label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Card({
  title,
  desc,
  items,
  featured = false,
}: {
  title: string;
  desc: string;
  items: string[];
  featured?: boolean;
}) {
  return (
    <article
      className={`rounded-2xl border p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
        featured ? 'border-[#c9a227]/40 bg-[#fdf4dc]' : 'border-slate-200 bg-white'
      }`}
    >
      <h3 className="text-lg font-bold text-[#0a2342]">{title}</h3>
      <p className="mt-2 text-sm leading-7 text-slate-600">{desc}</p>
      <ul className="mt-4 space-y-2 text-sm text-slate-700">
        {items.map((item) => (
          <li key={item} className="flex items-start gap-2">
            <span className="mt-0.5 inline-flex h-5 w-5 items-center justify-center rounded bg-[#fdf4dc] text-xs font-bold text-[#c9a227]">
              ✓
            </span>
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </article>
  );
}
