'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  loadMapAccountSectionAction,
  type MapAccountSectionData,
} from '@/app/actions/map-account-modal.actions';
import { ChangePasswordForm, ProfileForm, SetInitialPasswordForm } from '@/components/auth';
import { BrokerVerificationPanel } from '@/components/dashboard/BrokerVerificationPanel';
import { LandlordVerificationPanel } from '@/components/dashboard/LandlordVerificationPanel';
import { lockedVerifyRole, type MyBrokerStatus } from '@/lib/broker-verification';
import { RoleInfoContent } from '@/components/dashboard/RoleInfoContent';
import { PackageBillingPanel } from '@/components/dashboard/PackageBillingPanel';
import { PersonalProfileEditor } from '@/components/dashboard/PersonalProfileEditor';
import { PersonalProfileLocked } from '@/components/dashboard/PersonalProfileLocked';
import { NotificationBanner } from '@/components/ui/NotificationToast';
import type { MapAccountDataSection, MapAccountModalSection } from '@/lib/map-account';
import { SUPPORT_FAQS, SUPPORT_HOW_TO_USE } from '@/lib/support-content';
import { DataRefreshContext } from '@/lib/use-data-refresh';

const SECTION_META: Record<
  MapAccountModalSection,
  { title: string; short: string; hint: string; fullPageHref: string }
> = {
  profile: {
    title: 'Thông tin tài khoản',
    short: 'Thông tin',
    hint: 'Họ tên, số điện thoại, ảnh đại diện, CCCD',
    fullPageHref: '/dashboard/settings?tab=profile',
  },
  'public-profile': {
    title: 'Hồ sơ công khai',
    short: 'Hồ sơ',
    hint: 'Trang giới thiệu môi giới hiển thị cho người thuê',
    fullPageHref: '/dashboard/settings?tab=public-profile',
  },
  password: {
    title: 'Đổi mật khẩu',
    short: 'Mật khẩu',
    hint: 'Bảo mật đăng nhập tài khoản',
    fullPageHref: '/dashboard/settings?tab=password',
  },
  billing: {
    title: 'Ví LAND & giao dịch',
    short: 'Ví LAND',
    hint: 'Nạp LAND, mua gói đăng tin, lịch sử giao dịch',
    fullPageHref: '/dashboard/billing',
  },
  broker: {
    title: 'Xác thực Chủ nhà / Môi giới',
    short: 'Xác thực',
    hint: 'Khách lẻ → Chủ nhà (CCCD + giấy tờ đất / GCN kinh doanh) hoặc Môi giới (CCCD): nộp hồ sơ để được duyệt',
    // Xem / nộp ngay trong modal — không mở trang quản lý
    fullPageHref: '',
  },
  support: {
    title: 'Quy định và hỗ trợ',
    short: 'Hỗ trợ',
    hint: 'Hướng dẫn sử dụng & câu hỏi thường gặp',
    fullPageHref: '/ho-tro',
  },
  product: {
    title: 'Sản phẩm',
    short: 'Sản phẩm',
    hint: 'Hệ sinh thái Landify Nest',
    fullPageHref: '/',
  },
};

/** Thứ tự tab khi đã đăng nhập (chuyển nhanh giữa các mục tài khoản trong cùng modal). */
const ACCOUNT_TABS: MapAccountDataSection[] = ['profile', 'public-profile', 'password', 'billing', 'broker'];

function isDataSection(section: MapAccountModalSection): section is MapAccountDataSection {
  return (ACCOUNT_TABS as string[]).includes(section);
}

/** Các panel dashboard dùng biến màu --dash-*; trong modal nền trắng luôn ép tông sáng. */
const LIGHT_DASH_VARS = {
  '--dash-fg': '#0f172a',
  '--dash-muted': '#475569',
  '--dash-bg': '#f8fafc',
} as CSSProperties;

/* ------------------------------------------------------------ data body */

type LoadState =
  | { status: 'loading' }
  | { status: 'error'; error: string; needLogin?: boolean }
  | { status: 'ready'; data: MapAccountSectionData };

function useSectionData(section: MapAccountDataSection) {
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [page, setPage] = useState(1);
  const reqRef = useRef(0);

  const load = useCallback(
    async (opts?: { silent?: boolean }) => {
      const req = ++reqRef.current;
      if (!opts?.silent) setState({ status: 'loading' });
      try {
        const result = await loadMapAccountSectionAction(section, { page });
        if (req !== reqRef.current) return;
        setState(
          result.ok
            ? { status: 'ready', data: result.data }
            : { status: 'error', error: result.error, needLogin: result.needLogin },
        );
      } catch {
        if (req !== reqRef.current) return;
        setState({ status: 'error', error: 'Không tải được dữ liệu. Vui lòng thử lại.' });
      }
    },
    [section, page],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const reload = useCallback(() => {
    void load({ silent: true });
  }, [load]);

  return { state, reload, setPage, retry: () => void load() };
}

function SectionSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Đang tải">
      <div className="h-16 animate-pulse rounded-xl bg-slate-100" />
      <div className="h-10 animate-pulse rounded-xl bg-slate-100" />
      <div className="h-10 animate-pulse rounded-xl bg-slate-100" />
      <div className="h-24 animate-pulse rounded-xl bg-slate-100" />
    </div>
  );
}

function DataSectionBody({
  section,
  onDataChanged,
}: {
  section: MapAccountDataSection;
  onDataChanged?: () => void;
}) {
  const { state, reload, setPage, retry } = useSectionData(section);
  // Panel dashboard báo đã lưu → nạp lại dữ liệu modal + thẻ tài khoản (không router.refresh)
  const refreshAfterSave = useCallback(() => {
    reload();
    onDataChanged?.();
  }, [reload, onDataChanged]);

  if (state.status === 'loading') return <SectionSkeleton />;
  if (state.status === 'error') {
    return (
      <div className="space-y-3 text-center">
        <NotificationBanner tone="error" message={state.error} />
        {state.needLogin ? (
          <Link
            href="/login?next=%2Fmaps"
            className="inline-flex rounded-full bg-[#115E59] px-4 py-2 text-sm font-semibold text-white"
          >
            Đăng nhập
          </Link>
        ) : (
          <button
            type="button"
            onClick={retry}
            className="inline-flex rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Thử lại
          </button>
        )}
      </div>
    );
  }

  const { data } = state;
  let body: ReactNode = null;
  switch (data.section) {
    case 'profile':
      body = <ProfileForm {...data.props} />;
      break;
    case 'password':
      body = data.hasPassword ? <ChangePasswordForm /> : <SetInitialPasswordForm />;
      break;
    case 'public-profile':
      body =
        data.lockedPosterRole !== undefined ? (
          <PersonalProfileLocked posterRole={data.lockedPosterRole ?? null} />
        ) : data.editor ? (
          <PersonalProfileEditor {...data.editor} />
        ) : (
          <NotificationBanner tone="error" message={data.error || 'Không tải được hồ sơ cá nhân.'} />
        );
      break;
    case 'billing':
      body = <PackageBillingPanel {...data.props} onPageChange={setPage} />;
      break;
    case 'broker':
      body = data.status ? (
        <RoleVerificationSwitch status={data.status} />
      ) : (
        <NotificationBanner tone="error" message={data.error} />
      );
      break;
  }

  return <DataRefreshContext.Provider value={refreshAfterSave}>{body}</DataRefreshContext.Provider>;
}

/** Chọn vai trò xác thực trong modal: Chủ nhà | Môi giới (giống trang /dashboard/xac-thuc-moi-gioi) */
function RoleVerificationSwitch({ status }: { status: MyBrokerStatus }) {
  // Chỉ được xác thực 1 vai trò (Chủ nhà HOẶC Môi giới)
  const locked = lockedVerifyRole(status);
  const [tab, setTab] = useState<'chu-nha' | 'moi-gioi'>(() =>
    locked === 'moi_gioi' || (!locked && status.hasPending && status.pendingTargetRole !== 'chu_nha')
      ? 'moi-gioi'
      : 'chu-nha',
  );

  // Đã xác thực một vai trò → ẩn hẳn vai trò còn lại, hiện thông tin vai trò (+ nâng cấp môi giới nếu còn)
  if (locked) {
    return (
      <div className="space-y-4">
        <RoleInfoContent status={status} />
        {locked === 'moi_gioi' && status.brokerLevel < 2 ? <BrokerVerificationPanel status={status} /> : null}
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <div className="inline-flex rounded-lg bg-slate-100 p-0.5" role="tablist">
        {(
          [
            ['chu-nha', 'Chủ nhà'],
            ['moi-gioi', 'Môi giới'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`rounded-md px-3 py-1 text-[12.5px] font-semibold transition ${
              tab === key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Xác thực {label}
          </button>
        ))}
      </div>
      {tab === 'chu-nha' ? (
        <LandlordVerificationPanel status={status} />
      ) : (
        <BrokerVerificationPanel status={status} />
      )}
    </div>
  );
}

/* ---------------------------------------------------------- static bodies */

function SupportBody() {
  return (
    <div className="space-y-5">
      <section>
        <h3 className="pb-2 text-[11px] font-bold tracking-[0.14em] text-slate-400 uppercase">Hướng dẫn nhanh</h3>
        <ol className="grid gap-2 sm:grid-cols-2">
          {SUPPORT_HOW_TO_USE.map((step) => (
            <li key={step.n} className="flex gap-2.5 rounded-xl border border-slate-200 bg-white p-3">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#CCFBF1] text-xs font-bold text-[#115E59]">
                {step.n}
              </span>
              <span className="min-w-0">
                <span className="block text-[13px] font-bold text-slate-900">{step.title}</span>
                <span className="block text-[12px] leading-snug text-slate-600">{step.body}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <h3 className="pb-2 text-[11px] font-bold tracking-[0.14em] text-slate-400 uppercase">Câu hỏi thường gặp</h3>
        <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {SUPPORT_FAQS.map((faq) => (
            <details key={faq.q} className="group">
              <summary className="flex cursor-pointer list-none items-center gap-2 px-3.5 py-2.5 text-[13px] font-semibold text-slate-800 hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 flex-1">{faq.q}</span>
                <svg
                  viewBox="0 0 20 20"
                  className="h-4 w-4 shrink-0 text-slate-400 transition group-open:rotate-180"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden
                >
                  <path d="m5 7.5 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </summary>
              <p className="px-3.5 pb-3 text-[12.5px] leading-relaxed text-slate-600">{faq.a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}

const PRODUCTS: Array<{ href: string; title: string; body: string; tone: string }> = [
  {
    href: '/maps',
    title: 'Bản đồ phòng trọ',
    body: 'Tìm phòng theo vị trí thật: ghim bán kính, vẽ vùng, đo khoảng cách, tiện ích xung quanh.',
    tone: 'bg-[#CCFBF1] text-[#0F766E]',
  },
  {
    href: '/tin-dang-tro',
    title: 'Tin đăng trọ',
    body: 'Danh sách tin cho thuê đang hiển thị tại Cần Thơ — đã qua kiểm duyệt.',
    tone: 'bg-amber-50 text-amber-700',
  },
  {
    href: '/dich-vu',
    title: 'Dịch vụ thuê trọ',
    body: 'Vận chuyển, sửa chữa, lắp đặt — kết nối đối tác dịch vụ quanh khu trọ.',
    tone: 'bg-sky-50 text-sky-700',
  },
  {
    href: '/tin-tuc',
    title: 'Tin tức',
    body: 'Kinh nghiệm thuê trọ, thị trường và cập nhật từ Landify Nest.',
    tone: 'bg-violet-50 text-violet-700',
  },
  {
    href: '/dashboard/tin-dang?tab=dang-tin',
    title: 'Đăng tin cho thuê',
    body: 'Ghim đúng vị trí, đính kèm ảnh — tiếp cận người tìm trọ trên bản đồ.',
    tone: 'bg-emerald-50 text-emerald-700',
  },
];

function ProductBody() {
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {PRODUCTS.map((p) => (
        <li key={p.href}>
          <Link
            href={p.href}
            className="group flex h-full gap-3 rounded-xl border border-slate-200 bg-white p-3 transition hover:border-slate-300 hover:shadow-sm"
          >
            <span className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-sm font-bold ${p.tone}`}>
              {p.title.charAt(0)}
            </span>
            <span className="min-w-0">
              <span className="block text-[13px] font-bold text-slate-900 group-hover:text-[#0F766E]">{p.title}</span>
              <span className="block text-[12px] leading-snug text-slate-600">{p.body}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/* ----------------------------------------------------------------- shell */

/**
 * Modal tài khoản trên /maps — mở các mục quản lý (thông tin, hồ sơ, mật khẩu, ví LAND, xác thực)
 * và nội dung hỗ trợ ngay trên bản đồ, dùng lại component của dashboard.
 * Render qua portal để không bị bảng bên / z-index bản đồ che.
 */
export function MapAccountModal({
  section,
  isLoggedIn,
  onChangeSection,
  onClose,
  onDataChanged,
  hiddenSections = [],
}: {
  section: MapAccountModalSection;
  isLoggedIn: boolean;
  onChangeSection: (section: MapAccountModalSection) => void;
  onClose: () => void;
  /** Gọi khi đóng sau khi đã mở mục dữ liệu — cập nhật thẻ tài khoản, không tải lại trang */
  onDataChanged?: () => void;
  /** Tab ẩn theo vai trò (người dùng bình thường không có ví LAND / xác thực môi giới / hồ sơ công khai) */
  hiddenSections?: MapAccountModalSection[];
}) {
  const [mounted, setMounted] = useState(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const touchedDataRef = useRef(false);
  const meta = SECTION_META[section];

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (isDataSection(section)) touchedDataRef.current = true;
  }, [section]);

  const close = useCallback(() => {
    // Có thể đã đổi tên / ảnh / số dư → chỉ nạp lại thẻ tài khoản, không dựng lại trang bản đồ
    if (touchedDataRef.current) onDataChanged?.();
    onClose();
  }, [onClose, onDataChanged]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close]);

  useEffect(() => {
    dialogRef.current?.focus();
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
  }, [section]);

  if (!mounted) return null;

  const showTabs = isLoggedIn && isDataSection(section);

  return createPortal(
    <div className="fixed inset-0 z-[1000] flex items-center justify-center md:p-6" role="presentation">
      <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-[2px]" onClick={close} aria-hidden />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={meta.title}
        tabIndex={-1}
        className="relative flex h-[100svh] w-full flex-col overflow-hidden bg-slate-50 shadow-[0_24px_64px_rgba(15,23,42,0.35)] outline-none md:h-[min(90svh,48rem)] md:w-[56rem] md:max-w-full md:rounded-2xl"
        style={LIGHT_DASH_VARS}
      >
        <div className="shrink-0 border-b border-slate-200 bg-white">
          <div className="flex items-center gap-3 px-4 py-2.5">
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-[16px] font-bold text-slate-900">{meta.title}</h2>
              <p className="truncate text-[11.5px] text-slate-500">{meta.hint}</p>
            </div>
{meta.fullPageHref ? (
            <Link
              href={meta.fullPageHref}
              className="hidden shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-[12px] font-semibold text-[#0F766E] hover:bg-[#F0FDFA] sm:inline-flex"
              title="Mở trang đầy đủ"
            >
              Mở trang đầy đủ
              <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <path d="M8 4.5h7.5V12M15.5 4.5 7 13M4.5 8v7.5H12" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </Link>
            ) : null}
            <button
              type="button"
              onClick={close}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
              aria-label="Đóng"
            >
              <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
                <path d="M5 5l10 10M15 5 5 15" strokeLinecap="round" />
              </svg>
            </button>
          </div>

          {showTabs ? (
            <nav className="flex gap-1 overflow-x-auto px-3 pb-2" aria-label="Mục tài khoản">
              {ACCOUNT_TABS.filter((tab) => !hiddenSections.includes(tab)).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => onChangeSection(tab)}
                  aria-current={tab === section ? 'page' : undefined}
                  className={`shrink-0 rounded-full px-3 py-1 text-[12px] font-semibold transition ${
                    tab === section ? 'bg-[#115E59] text-white' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {SECTION_META[tab].short}
                </button>
              ))}
            </nav>
          ) : null}
        </div>

        {/* Kích thước cố định: thân cuộn bên trong, giữ chỗ thanh cuộn để bề ngang không lệch khi đổi tab */}
        <div
          ref={bodyRef}
          className="min-h-0 flex-1 overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:p-5"
          style={{ scrollbarGutter: 'stable' }}
        >
          {isDataSection(section) ? (
            <DataSectionBody key={section} section={section} onDataChanged={onDataChanged} />
          ) : section === 'support' ? (
            <SupportBody />
          ) : (
            <ProductBody />
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
