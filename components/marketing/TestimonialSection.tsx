export function TestimonialSection() {
  return (
    <section className="space-y-6">
      <div className="text-center">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#c9a227]">Khách hàng nói gì</p>
        <h2 className="mt-3 text-3xl font-extrabold text-[#0a2342] sm:text-4xl">Đánh giá từ đối tác</h2>
      </div>
      <div className="grid gap-5 md:grid-cols-3">
        <Quote
          author="Ông Nguyễn Văn Tuấn"
          role="Trưởng phòng TN&MT – Q. Ninh Kiều"
          text="Hệ thống GIS giúp rút ngắn thời gian tra cứu thửa đất từ vài ngày xuống còn vài phút."
        />
        <Quote
          author="Bà Trần Thị Hoa"
          role="Giám đốc – VP Đăng ký Đất đai"
          text="Tích hợp bảng giá đất nhà nước vào GIS giúp bộ phận thẩm định làm việc hiệu quả hơn rõ rệt."
        />
        <Quote
          author="Anh Lê Minh Đức"
          role="CTO – Công ty BĐS"
          text="API giá đất tích hợp thẳng vào CRM giúp đội ngũ giao dịch nhanh và chính xác hơn."
        />
      </div>
    </section>
  );
}

function Quote({ author, role, text }: { author: string; role: string; text: string }) {
  return (
    <blockquote className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-sm text-[#c9a227]">★★★★★</p>
      <p className="mt-2 text-sm leading-7 text-slate-700">&ldquo;{text}&rdquo;</p>
      <div className="mt-4">
        <p className="text-sm font-bold text-[#0a2342]">{author}</p>
        <p className="text-xs text-slate-500">{role}</p>
      </div>
    </blockquote>
  );
}
