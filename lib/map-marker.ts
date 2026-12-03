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
