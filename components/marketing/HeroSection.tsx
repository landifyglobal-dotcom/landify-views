import Link from 'next/link';

export function HeroSection() {
  return (
    <section className="-mx-4 overflow-hidden rounded-2xl bg-gradient-to-br from-[#0a2342] via-[#0d2e5c] to-[#123566] px-6 py-12 text-white shadow-lg sm:-mx-6 sm:px-8 lg:-mx-8 lg:px-10">
      <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-[#c9a227]/40 bg-[#c9a227]/15 px-3 py-1 text-xs font-semibold text-[#e8c252]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#c9a227]" />
            Nền tảng GIS chuyên ngành địa chính
          </div>
          <h1 className="mt-5 text-3xl font-extrabold leading-tight sm:text-5xl">
            Giải pháp <span className="text-[#e8c252]">GIS Tờ Thửa</span> & Giá Đất Nhà Nước
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-7 text-slate-200 sm:text-base">
            Hệ thống bản đồ địa chính số hóa toàn diện: tra cứu tờ thửa, đối chiếu giá đất nhà nước
            và triển khai GIS theo chuẩn cơ quan quản lý đất đai.
          </p>

          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              href="/register"
              className="rounded-lg bg-[#c9a227] px-5 py-2.5 text-sm font-bold text-[#0a2342] transition hover:bg-[#e8c252]"
            >
              Xem demo ngay
            </Link>
            <Link
              href="/pricing"
              className="rounded-lg border border-white/40 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10"
            >
              Tìm hiểu giải pháp
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-3 gap-4">
            <Stat value="500+" label="Đơn vị triển khai" />
            <Stat value="63" label="Tỉnh thành phủ sóng" />
            <Stat value="99%" label="Độ chính xác dữ liệu" />
          </div>
        </div>

        <div className="rounded-2xl border border-white/15 bg-white/5 p-5 backdrop-blur-sm">
          <div className="mb-4 flex items-center justify-between text-sm">
            <p className="font-semibold text-slate-100">Bản đồ địa chính – TP. Cần Thơ</p>
            <span className="rounded-full border border-emerald-300/30 bg-emerald-400/20 px-2.5 py-1 text-xs font-semibold text-emerald-200">
              Đang cập nhật
            </span>
          </div>
          <div className="rounded-xl bg-[#07162d] p-3">
            <svg viewBox="0 0 320 220" className="h-56 w-full">
              <rect width="320" height="220" fill="#0a2342" />
              <rect x="16" y="18" width="78" height="52" rx="3" fill="#1a4a8a" />
              <rect x="100" y="18" width="60" height="52" rx="3" fill="#3a5e91" />
              <rect x="166" y="18" width="70" height="52" rx="3" fill="#1a4a8a" />
              <rect x="242" y="18" width="62" height="52" rx="3" fill="#1a4a8a" />
              <rect x="16" y="76" width="92" height="58" rx="3" fill="#c9a22755" stroke="#e8c252" />
              <rect x="114" y="76" width="64" height="58" rx="3" fill="#1a4a8a" />
              <rect x="184" y="76" width="56" height="58" rx="3" fill="#1a4a8a" />
              <rect x="246" y="76" width="58" height="58" rx="3" fill="#1a4a8a" />
              <rect x="16" y="140" width="58" height="48" rx="3" fill="#1a4a8a" />
              <rect x="80" y="140" width="86" height="48" rx="3" fill="#1a4a8a" />
              <rect x="172" y="140" width="64" height="48" rx="3" fill="#c9a22744" stroke="#e8c252" />
              <rect x="242" y="140" width="62" height="48" rx="3" fill="#1a4a8a" />
            </svg>
          </div>
          <div className="mt-4 rounded-lg border border-[#c9a227]/30 bg-[#c9a227]/10 p-3 text-xs">
            <p className="flex justify-between">
              <span className="text-slate-300">Thửa số:</span>
              <strong>TT.02/01 – Ninh Kiều</strong>
            </p>
            <p className="mt-1 flex justify-between">
              <span className="text-slate-300">Đơn giá nhà nước:</span>
              <strong className="text-[#e8c252]">12.500.000 đ/m²</strong>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <p className="text-xl font-extrabold text-[#e8c252] sm:text-2xl">{value}</p>
      <p className="mt-0.5 text-xs text-slate-300">{label}</p>
    </div>
  );
}
