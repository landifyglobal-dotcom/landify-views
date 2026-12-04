/**
 * Ghim thương hiệu cho marker tin đăng trên bản đồ — từ public/assets/png/icon-1024.png,
 * đã cắt sát viền trong suốt (mũi ghim nằm giữa đáy ảnh → Marker anchor 'bottom' chỉ đúng toạ độ).
 * Chỉ dùng phía client (tạo phần tử DOM cho mapboxgl.Marker).
 */
export const BRAND_MARKER_SRC = '/assets/png/marker-pin-128.png';
/** Tỉ lệ cao / rộng của ảnh ghim (128 / 100) */
export const BRAND_MARKER_RATIO = 1.28;

/** Ảnh ghim thương hiệu rộng `width` px; `muted` = tin hết hạn (xám, mờ) */
export function createBrandPinImage(
  width: number,
  opts?: { muted?: boolean; shadow?: boolean },
): HTMLImageElement {
  const img = document.createElement('img');
  img.src = BRAND_MARKER_SRC;
  img.alt = '';
  img.draggable = false;
  img.setAttribute('aria-hidden', 'true');
  const height = Math.round(width * BRAND_MARKER_RATIO);
  img.width = width;
  img.height = height;
  const filters = [
    opts?.shadow === false ? '' : 'drop-shadow(0 2px 3px rgba(15,23,42,0.35))',
    opts?.muted ? 'grayscale(1) opacity(0.65)' : '',
  ].filter(Boolean);
  img.style.cssText = [
    'display:block',
    `width:${width}px`,
    `height:${height}px`,
    'max-width:none',
    'user-select:none',
    'pointer-events:none',
    filters.length ? `filter:${filters.join(' ')}` : '',
  ]
    .filter(Boolean)
    .join(';');
  return img;
}

/** Phần tử marker chỉ gồm ghim thương hiệu (trang chi tiết tin, chọn vị trí khi đăng tin) */
export function createBrandPinElement(width = 30, opts?: { draggable?: boolean }): HTMLDivElement {
  const el = document.createElement('div');
  el.style.cssText = [
    `width:${width}px`,
    `height:${Math.round(width * BRAND_MARKER_RATIO)}px`,
    'display:block',
    'line-height:0',
    'pointer-events:auto',
    `cursor:${opts?.draggable ? 'grab' : 'pointer'}`,
  ].join(';');
  el.append(createBrandPinImage(width));
  return el;
}

/**
 * Màu điểm tin trên bản đồ /maps — tương phản rõ giữa 2 trạng thái:
 * - Hoạt động: 2 vòng tròn lồng nhau — lõi vàng chủ đạo + vòng đỏ bao ngoài (+ viền trắng mảnh
 *   tách khỏi nền bản đồ) → nổi bật nhất trên bản đồ.
 * - Hết hạn: chấm vàng xám (kaki), viền trắng, bóng trung tính, hơi nhỏ hơn → vẫn dễ thấy
 *   nhưng rõ ràng "tắt màu" so với tin hoạt động.
 */
export const LISTING_DOT_ACTIVE_COLOR = '#F0CA22';
/** Vòng đỏ bao ngoài lõi vàng của tin hoạt động */
export const LISTING_DOT_ACTIVE_STROKE = '#DC2626';
export const LISTING_DOT_EXPIRED_COLOR = '#8F8566';
export const LISTING_DOT_EXPIRED_STROKE = '#FFFFFF';
/** Độ mờ của điểm tin hết hạn */
export const LISTING_EXPIRED_OPACITY = 0.92;
/** Tỉ lệ kích thước điểm tin hết hạn so với tin hoạt động */
export const LISTING_EXPIRED_SIZE_RATIO = 0.8;

export function listingDotColor(expired: boolean): string {
  return expired ? LISTING_DOT_EXPIRED_COLOR : LISTING_DOT_ACTIVE_COLOR;
}

/**
 * Điểm màu trạng thái tin (thay ghim thương hiệu trên /maps).
 * `size` = đường kính ngoài của điểm tin hoạt động (tin hết hạn tự nhỏ hơn).
 * `ring` = độ dày vòng ngoài (tin hoạt động: vòng đỏ; tin hết hạn: viền trắng).
 * `halo` = viền trắng mảnh + bóng bên ngoài (tắt khi điểm nằm trong bong bóng giá).
 * `selected` = vòng sáng khi đang chọn.
 */
export function createListingStatusDot(
  size: number,
  opts?: { expired?: boolean; ring?: number; halo?: boolean; selected?: boolean },
): HTMLSpanElement {
  const dot = document.createElement('span');
  dot.setAttribute('aria-hidden', 'true');
  const expired = Boolean(opts?.expired);
  const halo = opts?.halo !== false;
  const selected = Boolean(opts?.selected);
  // Đang chọn thì giữ nguyên kích thước dù hết hạn, để dễ thấy
  const px = expired && !selected ? Math.max(6, Math.round(size * LISTING_EXPIRED_SIZE_RATIO)) : size;

  let ring: number;
  let ringColor: string;
  if (expired) {
    // Trong bong bóng (nền trắng) viền trắng vô nghĩa → bỏ
    ring = halo ? (opts?.ring ?? 2) : 0;
    ringColor = LISTING_DOT_EXPIRED_STROKE;
  } else {
    ring = opts?.ring ?? Math.max(1.5, Math.round(size * 0.1 * 2) / 2);
    ringColor = LISTING_DOT_ACTIVE_STROKE;
  }

  const shadows: string[] = [];
  if (halo) {
    if (expired) {
      shadows.push('0 1px 4px rgba(15,23,42,0.4)');
    } else {
      shadows.push('0 0 0 1.5px #ffffff', '0 1px 5px rgba(127,29,29,0.45)');
    }
  }
  if (selected) {
    shadows.push(
      expired
        ? '0 0 0 4px rgba(100,116,139,0.35)'
        : '0 0 0 5px rgba(220,38,38,0.22), 0 0 12px rgba(240,202,34,0.85)',
    );
  }

  dot.style.cssText = [
    'display:block',
    'flex-shrink:0',
    `width:${px}px`,
    `height:${px}px`,
    'border-radius:9999px',
    `background:${listingDotColor(expired)}`,
    ring > 0 ? `border:${ring}px solid ${ringColor}` : '',
    'box-sizing:border-box',
    shadows.length ? `box-shadow:${shadows.join(', ')}` : '',
    expired && !selected ? `opacity:${LISTING_EXPIRED_OPACITY}` : '',
    'pointer-events:none',
  ]
    .filter(Boolean)
    .join(';');
  return dot;
}
