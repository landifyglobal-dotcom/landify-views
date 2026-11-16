import Image from 'next/image';
import Link from 'next/link';
import type { Metadata } from 'next';
import { SiteFooterConnected } from '@/components/layout/SiteFooterConnected';
import { SupportContactChannels } from '@/components/marketing/SupportContactChannels';
import { PostListingButton } from '@/components/marketing/PostListingButton';
import { getAccessToken } from '@/lib/cookies';
import { MARKETING_NAV_LINKS as NAV_LINKS } from '@/lib/marketing-nav';
import { BRAND_LOGO, BRAND_LOGO_SIZE, BRAND_NAME } from '@/lib/brand';

export const metadata: Metadata = {
  title: 'Hỗ trợ | LANDIFI',
  description:
    'Liên hệ hỗ trợ LANDIFI, hướng dẫn tìm phòng trọ trên bản đồ và câu hỏi thường gặp.',
};

const HOW_TO_USE = [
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
    body: 'Chủ trọ / môi giới đăng tin có ghim vị trí thật; tin được kiểm duyệt trước khi hiện.',
  },
] as const;

const FAQS = [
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

const EXPLORE = [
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

export default function SupportPage() {
  const isLoggedIn = Boolean(getAccessToken());
  return (
    <div className="support-page min-h-screen bg-[#F8FAFC] text-slate-900">
      <style>{`
        :root {
          --home-ink: #115E59;
          --home-blue: #0F766E;
          --home-blue-bright: #115E59;
          --home-yellow: #F59E0B;
          --home-sky: #F0FDFA;
          --home-paper: #F8FAFC;
        }
        .support-faq summary::-webkit-details-marker { display: none; }
        .support-faq summary { list-style: none; }
        .support-faq[open] .support-faq-chevron { transform: rotate(180deg); }
        .support-faq-grid {
          display: grid;
          gap: 0.75rem;
        }
        @media (min-width: 640px) {
          .support-faq-grid {
            grid-template-columns: 1fr 1fr;
            gap: 1rem;
            align-items: start;
          }
        }
        .support-faq {
          height: fit-content;
          align-self: start;
        }
      `}</style>

      <header className="sticky top-0 z-40 border-b border-teal-100/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <Link href="/" className="min-w-0 shrink" aria-label={`Trang chủ ${BRAND_NAME}`}>
            <Image
              src={BRAND_LOGO.horizontal}
              alt={BRAND_NAME}
              width={BRAND_LOGO_SIZE.horizontal.width}
              height={BRAND_LOGO_SIZE.horizontal.height}
              className="h-10 w-auto max-w-full sm:h-12 lg:h-14"
              priority
            />
          </Link>

          <nav className="ml-2 hidden flex-1 items-center justify-center gap-6 text-sm font-semibold md:flex lg:gap-8">
            {NAV_LINKS.map((link) => {
              const active = link.href === '/ho-tro';
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={
                    active
                      ? 'text-[var(--home-blue)]'
                      : 'text-[var(--home-ink)] transition hover:text-[var(--home-blue)]'
                  }
                  aria-current={active ? 'page' : undefined}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <PostListingButton
              isLoggedIn={isLoggedIn}
              className="rounded-lg bg-[var(--home-yellow)] px-3.5 py-2 text-sm font-bold text-[var(--home-ink)] transition hover:brightness-105"
            />
          </div>
        </div>
      </header>

      <main>
        <section className="border-b border-teal-100 bg-white">
          <div className="mx-auto max-w-6xl px-4 py-10 text-center sm:px-6 sm:py-12 lg:px-8">
            <p className="text-xs font-bold tracking-[0.18em] text-slate-400 uppercase">
              Hỗ trợ
            </p>
            <h1 className="mt-2 font-display text-3xl font-extrabold tracking-[-0.03em] text-[var(--home-ink)] sm:text-4xl">
              Hỗ trợ khách hàng
            </h1>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-slate-500 sm:text-[15px]">
              Đội ngũ LANDIFI sẵn sàng hỗ trợ bạn tìm phòng trọ trên bản đồ và quản lý tin
              đăng tại Cần Thơ.
            </p>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
          <SupportContactChannels />
        </section>

        <section className="bg-white">
          <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="font-display text-2xl font-bold tracking-[-0.02em] text-[var(--home-ink)] sm:text-3xl">
                Cách sử dụng LANDIFI
              </h2>
              <p className="mt-2 text-sm text-slate-500">
                Bốn bước nhanh để tìm phòng hoặc đăng tin trên nền tảng.
              </p>
            </div>

            <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
              {HOW_TO_USE.map((item) => (
                <li
                  key={item.n}
                  className="rounded-2xl border border-slate-200/80 bg-[#f8fafc] p-5 shadow-[0_8px_24px_rgba(17, 94, 89,0.04)]"
                >
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--home-blue)] font-display text-sm font-extrabold text-white">
                    {item.n}
                  </span>
                  <h3 className="mt-4 font-display text-lg font-bold text-[var(--home-ink)]">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{item.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="faq" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
          <div className="text-center">
            <h2 className="font-display text-2xl font-bold tracking-[-0.02em] text-[var(--home-ink)] sm:text-3xl">
              Câu hỏi thường gặp
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              Các câu hỏi phổ biến khi tìm phòng và đăng tin trên LANDIFI.
            </p>
          </div>

          <div className="support-faq-grid mt-8">
            {FAQS.map((item) => (
              <details
                key={item.q}
                className="support-faq group overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_8px_24px_rgba(17, 94, 89,0.04)] open:border-teal-200"
              >
                <summary className="flex w-full cursor-pointer items-start justify-between gap-3 px-5 py-4 select-none">
                  <span className="min-w-0 flex-1 text-left text-sm font-semibold text-[var(--home-ink)] sm:text-[15px]">
                    {item.q}
                  </span>
                  <span className="support-faq-chevron mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--home-sky)] text-[var(--home-blue)] transition duration-200">
                    <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                      <path d="M5 7.5 10 12.5 15 7.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                </summary>
                <div className="border-t border-slate-100 px-5 py-4 text-sm leading-relaxed text-slate-600">
                  {item.a}
                </div>
              </details>
            ))}
          </div>
        </section>

        <section className="border-t border-teal-100 bg-white">
          <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-bold tracking-[0.16em] text-slate-400 uppercase">
                Đi tiếp cùng LANDIFI
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] text-[var(--home-ink)] sm:text-3xl">
                Tiếp tục khám phá
              </h2>
            </div>

            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
              {EXPLORE.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="group rounded-2xl border border-slate-200/80 bg-[#f8fafc] p-5 transition hover:-translate-y-0.5 hover:border-teal-200 hover:bg-white hover:shadow-[0_12px_28px_rgba(15, 118, 110,0.1)]"
                >
                  <h3 className="font-display text-base font-bold text-[var(--home-ink)] group-hover:text-[var(--home-blue)]">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{item.body}</p>
                  <span className="mt-3 inline-flex text-sm font-semibold text-[var(--home-blue)]">
                    Xem thêm →
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      </main>

      <SiteFooterConnected note="Trang hỗ trợ khách hàng LANDIFI NEST — phòng trọ Cần Thơ trên bản đồ." />
    </div>
  );
}
