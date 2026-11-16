import Link from 'next/link';

export function CtaSection() {
  return (
    <section className="rounded-2xl bg-gradient-to-br from-[#0a2342] to-[#123566] p-8 text-white sm:p-10">
      <div className="grid gap-8 lg:grid-cols-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#e8c252]">Liên hệ với chúng tôi</p>
          <h2 className="mt-3 text-3xl font-extrabold leading-tight">Nhận tư vấn miễn phí ngay hôm nay</h2>
          <p className="mt-3 text-sm leading-7 text-slate-200">
            Đội ngũ chuyên gia GIS sẵn sàng tư vấn giải pháp phù hợp cho cơ quan, doanh nghiệp và đội kỹ thuật của bạn.
          </p>
          <div className="mt-5 space-y-2 text-sm text-slate-100">
            <p>
              Hotline: <strong>0901.234.567</strong>
            </p>
            <p>
              Email: <strong>info@geoland.vn</strong>
            </p>
            <p>Văn phòng: 139 Trần Hưng Đạo, Ninh Kiều, Cần Thơ</p>
          </div>
        </div>
        <div className="rounded-xl border border-white/20 bg-white/10 p-5">
          <p className="text-lg font-semibold">Bắt đầu dùng thử</p>
          <p className="mt-2 text-sm text-slate-200">
            Đăng ký tài khoản để trải nghiệm demo hệ thống GIS tờ thửa và giá đất ngay.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              href="/register"
              className="rounded-lg bg-[#c9a227] px-4 py-2 text-sm font-bold text-[#0a2342] transition hover:bg-[#e8c252]"
            >
              Đăng ký dùng thử
            </Link>
            <Link
              href="/login"
              className="rounded-lg border border-white/40 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/10"
            >
              Đăng nhập
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
