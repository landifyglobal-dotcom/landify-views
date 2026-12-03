import { siteUrl } from '@/lib/articles';
import './globals.css';
import type { Metadata, Viewport } from 'next';
import { Be_Vietnam_Pro, Plus_Jakarta_Sans } from 'next/font/google';
import { AppLoading } from '@/components/loading/AppLoading';
import { LoginPromoPopup } from '@/components/promotions/LoginPromoPopup';
import { PushForegroundListener } from '@/components/notifications/PushForegroundListener';
import { VisitorBeacon } from '@/components/analytics/VisitorBeacon';
import {
  BRAND_COLORS,
  BRAND_FAVICON,
  BRAND_NAME,
  BRAND_OG_IMAGE,
  BRAND_SLOGAN,
} from '@/lib/brand';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin', 'latin-ext', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

const beVietnam = Be_Vietnam_Pro({
  subsets: ['latin', 'latin-ext', 'vietnamese'],
  weight: ['600', '700', '800'],
  variable: '--font-display',
  display: 'swap',
});

export const metadata: Metadata = {
  // URL tuyệt đối cho canonical / og:image / twitter:image — production: https://landify.vn
  metadataBase: new URL(siteUrl()),
  title: 'LANDIFI NEST— Tìm phòng trọ Cần Thơ trên bản đồ',
  description:
    'Nền tảng tập trung, trực quan và đáng tin cậy giúp sinh viên và người lao động tìm phòng trọ tại Cần Thơ: bản đồ số, lọc theo bán kính & tiêu chí, kiểm duyệt tin đăng.',
  icons: {
    icon: [
      { url: BRAND_FAVICON.ico, sizes: 'any' },
      { url: BRAND_FAVICON.svg, type: 'image/svg+xml' },
      { url: BRAND_FAVICON.png192, type: 'image/png', sizes: '192x192' },
      { url: BRAND_FAVICON.png512, type: 'image/png', sizes: '512x512' },
    ],
    shortcut: BRAND_FAVICON.ico,
    apple: { url: BRAND_FAVICON.apple, sizes: '180x180' },
  },
  openGraph: {
    siteName: BRAND_NAME,
    locale: 'vi_VN',
    type: 'website',
    images: [{ url: BRAND_OG_IMAGE, width: 1200, height: 630, alt: `${BRAND_NAME} — ${BRAND_SLOGAN}` }],
  },
  twitter: { card: 'summary_large_image', images: [BRAND_OG_IMAGE] },
};

export const viewport: Viewport = { themeColor: BRAND_COLORS.teal };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" className={`${plusJakarta.variable} ${beVietnam.variable}`}>
      <body className={`${plusJakarta.className} antialiased`}>
        <AppLoading>{children}</AppLoading>
        {/* Popup khuyến mãi 1 lần sau mỗi lần đăng nhập (Chủ nhà / Môi giới) */}
        <LoginPromoPopup />
        {/* Nhận push khi đang mở bất kỳ trang nào của site (Firebase chuyển tin vào tab đang hiển thị) */}
        <PushForegroundListener />
        {/* Thống kê khách truy cập (không đăng nhập): 1 lần / thiết bị / ngày */}
        <VisitorBeacon />
      </body>
    </html>
  );
}
