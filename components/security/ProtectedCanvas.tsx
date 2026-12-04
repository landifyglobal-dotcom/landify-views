'use client';

import { useEffect, useRef } from 'react';
import { cn } from '@/lib/cn';

interface ProtectedCanvasProps {
  /** Nội dung nhạy cảm; mảng = mỗi phần tử một đoạn */
  text: string | string[];
  /** Dấu vết truy vết rò rỉ (vd. mã người dùng) — vẽ chìm + giấu trong bit thấp của pixel */
  watermark?: string;
  /** Mô tả cho trình đọc màn hình (nội dung thật không đưa vào DOM) */
  ariaLabel?: string;
  className?: string;
  lineHeight?: number;
}

/** Ngắt dòng theo độ rộng thực đo được của font hiện tại */
function wrapLines(ctx: CanvasRenderingContext2D, paragraphs: string[], maxWidth: number): string[] {
  const lines: string[] = [];
  for (const para of paragraphs) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = next;
      }
    }
    lines.push(line);
  }
  return lines;
}

/**
 * Giấu `mark` vào bit thấp nhất kênh Blue của từng pixel (lặp lại khắp ảnh) — mắt thường không thấy,
 * ảnh chụp màn hình PNG vẫn giữ nên truy được ai làm rò rỉ. Byte 0x00 phân tách các lần lặp.
 */
function embedLsbWatermark(ctx: CanvasRenderingContext2D, width: number, height: number, mark: string) {
  const bytes = new TextEncoder().encode(`${mark}\u0000`);
  const image = ctx.getImageData(0, 0, width, height);
  const px = image.data;
  const totalBits = bytes.length * 8;
  for (let i = 0, bit = 0; i < px.length; i += 4, bit = (bit + 1) % totalBits) {
    const b = (bytes[bit >> 3] >> (7 - (bit & 7))) & 1;
    px[i + 2] = (px[i + 2] & 0xfe) | b;
  }
  ctx.putImageData(image, 0, 0);
}

/**
 * Hiển thị dữ liệu nhạy cảm trên <canvas> thay vì DOM: không bôi đen/copy, không đọc được bằng DOM scraper.
 * Kế thừa font + màu chữ từ CSS (className Tailwind), nét theo devicePixelRatio, tự vẽ lại khi đổi kích thước.
 */
export function ProtectedCanvas({
  text,
  watermark,
  ariaLabel = 'Nội dung được bảo vệ',
  className,
  lineHeight = 1.5,
}: ProtectedCanvasProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const paragraphs = Array.isArray(text) ? text : [text];
  const contentKey = paragraphs.join('\n');

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;

    const draw = () => {
      const ctx = canvas.getContext('2d', { willReadFrequently: Boolean(watermark) });
      const cssWidth = canvas.clientWidth;
      if (!ctx || cssWidth === 0) return;

      const style = getComputedStyle(canvas);
      const font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const fontPx = parseFloat(style.fontSize) || 16;
      const linePx = fontPx * lineHeight;
      const dpr = window.devicePixelRatio || 1;

      ctx.font = font;
      const lines = wrapLines(ctx, contentKey.split('\n'), cssWidth);
      const cssHeight = Math.ceil(lines.length * linePx);

      canvas.width = Math.round(cssWidth * dpr);
      canvas.height = Math.round(cssHeight * dpr);
      canvas.style.height = `${cssHeight}px`;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssWidth, cssHeight);
      ctx.font = font;
      ctx.fillStyle = style.color;
      ctx.textBaseline = 'middle';
      lines.forEach((line, i) => ctx.fillText(line, 0, i * linePx + linePx / 2));

      if (watermark) {
        const stamp = `${watermark} · ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`;
        // Dấu chìm nhìn thấy mờ, xoay chéo, lặp lại
        ctx.save();
        ctx.globalAlpha = 0.07;
        ctx.font = `${Math.max(10, fontPx * 0.75)}px ${style.fontFamily}`;
        ctx.rotate(-Math.PI / 12);
        const step = ctx.measureText(stamp).width + 48;
        for (let y = -cssHeight; y < cssHeight * 2; y += fontPx * 3) {
          for (let x = -cssWidth; x < cssWidth * 2; x += step) ctx.fillText(stamp, x, y);
        }
        ctx.restore();
        embedLsbWatermark(ctx, canvas.width, canvas.height, `${watermark}|${Date.now()}`);
      }
    };

    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [contentKey, watermark, lineHeight]);

  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={ariaLabel}
      draggable={false}
      onContextMenu={(e) => e.preventDefault()}
      className={cn('block w-full select-none', className)}
    />
  );
}
