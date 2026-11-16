export function PricingSection() {
  return (
    <section className="rounded-2xl bg-slate-50 px-6 py-10">
      <div className="text-center">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#c9a227]">Bảng giá dịch vụ</p>
        <h2 className="mt-3 text-3xl font-extrabold text-[#0a2342] sm:text-4xl">Gói triển khai linh hoạt</h2>
        <p className="mx-auto mt-3 max-w-2xl text-sm leading-7 text-slate-600 sm:text-base">
          Phù hợp từ cấp xã/phường đến sở, ban ngành và doanh nghiệp cần nền tảng GIS mở rộng.
        </p>
      </div>

      <div className="mt-8 grid gap-5 md:grid-cols-3">
        <Plan
          name="GIS Cơ sở"
          badge="Cơ bản"
          price="Liên hệ"
          desc="Dành cho cấp xã/phường"
          features={['Tra cứu thửa đất', 'Giá đất theo địa bàn', 'Hỗ trợ giờ hành chính']}
        />
        <Plan
          name="GIS Chuyên nghiệp"
          badge="Phổ biến nhất"
          price="Liên hệ báo giá"
          desc="Dành cho cấp huyện/quận"
          features={['Tích hợp VILIS/ELIS', 'Báo cáo tự động', 'Hỗ trợ 24/7']}
          featured
        />
        <Plan
          name="GIS Toàn diện"
          badge="Doanh nghiệp"
          price="Tùy chỉnh"
          desc="Cho sở TN&MT và doanh nghiệp lớn"
          features={['Triển khai đa chi nhánh', 'API mở rộng', 'SLA uptime 99.9%']}
        />
      </div>
    </section>
  );
}

function Plan({
  name,
  badge,
  price,
  desc,
  features,
  featured = false,
}: {
  name: string;
  badge: string;
  price: string;
  desc: string;
  features: string[];
  featured?: boolean;
}) {
  return (
    <article
      className={`rounded-2xl border p-6 ${
        featured ? 'border-[#0a2342] bg-[#0a2342] text-white shadow-lg' : 'border-slate-200 bg-white'
      }`}
    >
      <p className={`text-xs font-bold uppercase tracking-[0.16em] ${featured ? 'text-[#e8c252]' : 'text-[#c9a227]'}`}>
        {badge}
      </p>
      <h3 className={`mt-3 text-xl font-extrabold ${featured ? 'text-white' : 'text-[#0a2342]'}`}>{name}</h3>
      <p className={`mt-2 text-3xl font-black ${featured ? 'text-[#e8c252]' : 'text-[#0a2342]'}`}>{price}</p>
      <p className={`mt-1 text-sm ${featured ? 'text-slate-300' : 'text-slate-600'}`}>{desc}</p>
      <ul className={`mt-5 space-y-2 text-sm ${featured ? 'text-slate-200' : 'text-slate-700'}`}>
        {features.map((item) => (
          <li key={item} className="flex items-start gap-2">
            <span className="text-[#c9a227]">✓</span>
            <span>{item}</span>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className={`mt-6 w-full rounded-lg px-4 py-2 text-sm font-bold transition ${
          featured
            ? 'bg-[#c9a227] text-[#0a2342] hover:bg-[#e8c252]'
            : 'border border-[#0a2342] text-[#0a2342] hover:bg-[#0a2342] hover:text-white'
        }`}
      >
        Tư vấn gói này
      </button>
    </article>
  );
}
