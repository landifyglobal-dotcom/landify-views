import { telHref } from '@/lib/service-partners';
import {
  formatDistanceKm,
  formatSupportPhone,
  mapsHref,
  supportHoursLabel,
  type PublicSupportContact,
  type SupportContactType,
} from '@/lib/support-contacts';

/** Chỉ dùng phía client: phần tử DOM cho marker / popup điểm khẩn cấp trên Mapbox */

export type Point = { lat: number; lng: number };
export type LocatedContact = PublicSupportContact & { lat: number; lng: number };

export function hasCoords(c: PublicSupportContact): c is LocatedContact {
  return c.lat !== null && c.lng !== null && Number.isFinite(c.lat) && Number.isFinite(c.lng);
}

export function distanceKm(a: Point, b: Point): number {
  const r = (d: number) => (d * Math.PI) / 180;
  const h =
    Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

/** emergency: đỏ chủ đạo (/khan-cap) · service: vàng chủ đạo (/maps/dich-vu-cong) */
export type MarkerTheme = 'emergency' | 'service';

const THEME = {
  emergency: {
    border: (isEmergency?: boolean) => (isEmergency ? '#F43F5E' : '#94A3B8'),
    activeBorder: '#E11D48',
    activeBg: '#FFF1F2',
    activeGlow: 'rgba(220,38,38,0.22)',
    label: (isEmergency?: boolean) => (isEmergency ? '#be123c' : '#475569'),
    callBg: '#e11d48',
    callFg: '#fff',
  },
  service: {
    border: () => '#CA8A04',
    activeBorder: '#A16207',
    activeBg: '#FEF9C3',
    activeGlow: 'rgba(240,202,34,0.5)',
    label: () => '#a16207',
    callBg: '#F0CA22',
    callFg: '#1f2937',
  },
} as const;

/**
 * Marker tròn mang biểu tượng loại đơn vị: viền đỏ (khẩn cấp) / xanh (hành chính).
 * Kích thước đọc biến CSS --em-size / --em-font / --em-border trên khung bản đồ (đổi theo zoom).
 *
 * Trả về thẻ bọc cho Mapbox: Mapbox đặt vị trí marker bằng `transform` của thẻ bọc —
 * hiệu ứng phóng to khi chọn đặt trên nút bên trong, không được đụng `transform` thẻ bọc.
 */
export function createEmergencyMarkerElement(
  type: SupportContactType | undefined,
  label: string,
  theme: MarkerTheme = 'emergency',
): HTMLDivElement {
  const wrap = document.createElement('div');
  wrap.style.display = 'flex';
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'emergency-marker';
  el.setAttribute('aria-label', label);
  el.title = label;
  // emergency: viền đỏ mảnh (khẩn cấp) / xám (hành chính) · service: viền vàng đậm
  const color = THEME[theme].border(type?.isEmergency);
  el.dataset.border = color;
  el.dataset.theme = theme;
  el.style.cssText = [
    'display:flex',
    'align-items:center',
    'justify-content:center',
    'width:var(--em-size,30px)',
    'height:var(--em-size,30px)',
    'padding:0',
    'border-radius:9999px',
    'background:#fff',
    `border:var(--em-border,2px) solid ${color}`,
    'box-shadow:0 2px 6px rgba(15,23,42,0.35)',
    'font-size:var(--em-font,15px)',
    'line-height:1',
    'cursor:pointer',
    'transition:transform .15s',
  ].join(';');
  el.textContent = type?.icon || '🏢';
  wrap.append(el);
  return wrap;
}

/** `wrap` = thẻ bọc từ createEmergencyMarkerElement (marker.getElement()) */
export function setEmergencyMarkerActive(wrap: HTMLElement, active: boolean) {
  wrap.style.zIndex = active ? '5' : '';
  const el = wrap.firstElementChild as HTMLElement | null;
  if (!el) return;
  const t = THEME[el.dataset.theme === 'service' ? 'service' : 'emergency'];
  el.style.transform = active ? 'scale(1.35)' : '';
  el.style.borderColor = active ? t.activeBorder : el.dataset.border || '#94A3B8';
  el.style.background = active ? t.activeBg : '#fff';
  el.style.boxShadow = active
    ? `0 0 0 4px ${t.activeGlow}, 0 4px 12px rgba(15,23,42,0.35)`
    : '0 2px 6px rgba(15,23,42,0.35)';
}

/** Kích thước marker theo zoom: ≤10 nhỏ, 10–13 vừa, ≥13 đầy đủ */
export function applyEmergencyMarkerScale(container: HTMLElement, zoom: number) {
  const [size, font, border] = zoom < 10 ? [18, 9, 1.5] : zoom < 13 ? [24, 12, 1.75] : [30, 15, 2];
  container.style.setProperty('--em-size', `${size}px`);
  container.style.setProperty('--em-font', `${font}px`);
  container.style.setProperty('--em-border', `${border}px`);
}

/** Nội dung popup dựng bằng DOM (không dùng innerHTML — dữ liệu do admin nhập) */
export function emergencyPopupContent(
  c: LocatedContact,
  type: SupportContactType | undefined,
  dist: number | null,
  theme: MarkerTheme = 'emergency',
): HTMLElement {
  const t = THEME[theme];
  const wrap = document.createElement('div');
  wrap.style.cssText = 'font-family:system-ui,sans-serif;min-width:200px;max-width:250px';
  const el = (tag: string, text: string, css: string) => {
    const n = document.createElement(tag);
    n.textContent = text;
    n.style.cssText = css;
    return n;
  };
  wrap.append(
    el(
      'div',
      `${type?.icon ? `${type.icon} ` : ''}${type?.name ?? ''}${dist !== null ? ` · ${formatDistanceKm(dist)}` : ''}`,
      `font-size:11px;font-weight:700;color:${t.label(type?.isEmergency)};padding-right:30px`,
    ),
    el('div', c.name, 'margin-top:2px;padding-right:30px;font-size:13px;font-weight:800;color:#0f172a;line-height:1.3'),
  );
  if (c.address) wrap.append(el('div', c.address, 'margin-top:3px;font-size:11px;color:#64748b;line-height:1.35'));
  const hours = supportHoursLabel(c);
  if (hours || c.contactName) {
    wrap.append(
      el('div', [c.contactName, hours].filter(Boolean).join(' · '), 'margin-top:3px;font-size:11px;color:#475569'),
    );
  }
  const actions = document.createElement('div');
  actions.style.cssText = 'display:flex;gap:6px;margin-top:8px';
  const call = el(
    'a',
    `📞 ${formatSupportPhone(c.phone)}`,
    `flex:1;text-align:center;border-radius:10px;background:${t.callBg};color:${t.callFg};font-size:12px;font-weight:800;padding:6px 8px;text-decoration:none`,
  ) as HTMLAnchorElement;
  call.href = telHref(c.phone);
  actions.append(call);
  const dir = mapsHref(c);
  if (dir) {
    const a = el(
      'a',
      'Chỉ đường',
      'border-radius:10px;border:1px solid #cbd5e1;color:#334155;font-size:12px;font-weight:600;padding:6px 8px;text-decoration:none',
    ) as HTMLAnchorElement;
    a.href = dir;
    a.target = '_blank';
    a.rel = 'noreferrer';
    actions.append(a);
  }
  wrap.append(actions);
  return wrap;
}
