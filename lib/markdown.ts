/**
 * Markdown → HTML an toàn cho bài viết hệ thống (không cần thư viện ngoài).
 * - Thoát toàn bộ HTML trước khi chuyển đổi → nội dung không thể chèn thẻ / script.
 * - URL chỉ cho phép http(s)://, /đường-dẫn, #neo, mailto:, tel:.
 * Hỗ trợ: # tiêu đề, **đậm**, *nghiêng*, ~~gạch~~, `code`, ```khối code```, > trích dẫn,
 * danh sách - / 1., ---, [link](url), ![ảnh](url "chú thích"), bảng | a | b |.
 */

import { slugifyListingTitle } from '@/lib/listing-slug';

export type MarkdownHeading = { level: number; text: string; id: string };
export type MarkdownLink = { href: string; text: string; internal: boolean };
export type MarkdownImage = { src: string; alt: string };

export type MarkdownResult = {
  html: string;
  headings: MarkdownHeading[];
  links: MarkdownLink[];
  images: MarkdownImage[];
  /** Văn bản thuần (để đếm từ, kiểm tra từ khoá) */
  text: string;
  firstParagraph: string;
};

function escapeHtml(s: string) {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** URL an toàn hoặc null */
export function safeUrl(raw: string): string | null {
  const url = raw.trim().replace(/&amp;/g, '&');
  if (!url) return null;
  if (/^(https?:\/\/|\/(?!\/)|#|mailto:|tel:)/i.test(url)) return url;
  return null;
}

function isInternal(href: string, siteHost?: string) {
  if (href.startsWith('/') || href.startsWith('#')) return true;
  if (!siteHost) return false;
  try {
    return new URL(href).host === siteHost;
  } catch {
    return false;
  }
}

function stripInline(s: string) {
  return s
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_~`]/g, '');
}

export function renderMarkdown(source: string, opts: { siteHost?: string } = {}): MarkdownResult {
  const headings: MarkdownHeading[] = [];
  const links: MarkdownLink[] = [];
  const images: MarkdownImage[] = [];
  const textParts: string[] = [];
  let firstParagraph = '';
  const usedIds = new Map<string, number>();

  const headingId = (text: string) => {
    const base = slugifyListingTitle(text, 60) || 'muc';
    const n = usedIds.get(base) ?? 0;
    usedIds.set(base, n + 1);
    return n ? `${base}-${n + 1}` : base;
  };

  /** Inline trên chuỗi ĐÃ thoát HTML */
  const inline = (escaped: string): string => {
    const codes: string[] = [];
    let s = escaped.replace(/`([^`]+)`/g, (_, code: string) => {
      codes.push(`<code>${code}</code>`);
      return `\u0000${codes.length - 1}\u0000`;
    });
    s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;([^&]*)&quot;)?\)/g, (_, alt: string, url: string, title?: string) => {
      const src = safeUrl(url);
      if (!src) return alt;
      images.push({ src, alt: alt.trim() });
      return `<img src="${escapeHtml(src)}" alt="${alt}"${title ? ` title="${title}"` : ''} loading="lazy" />`;
    });
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, text: string, url: string) => {
      const href = safeUrl(url);
      if (!href) return text;
      const internal = isInternal(href, opts.siteHost);
      links.push({ href, text: stripInline(text), internal });
      const ext = internal ? '' : ' target="_blank" rel="noopener noreferrer"';
      return `<a href="${escapeHtml(href)}"${ext}>${text}</a>`;
    });
    s = s
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/__([^_]+)__/g, '<strong>$1</strong>')
      .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>')
      .replace(/~~([^~]+)~~/g, '<del>$1</del>');
    return s.replace(/\u0000(\d+)\u0000/g, (_, i: string) => codes[Number(i)] ?? '');
  };

  const lines = String(source || '').replace(/\r\n?/g, '\n').split('\n');
  const out: string[] = [];
  let i = 0;

  const isBlockStart = (line: string) =>
    /^(#{1,6})\s/.test(line) ||
    /^```/.test(line) ||
    /^>\s?/.test(line) ||
    /^\s*([-*+])\s+/.test(line) ||
    /^\s*\d+[.)]\s+/.test(line) ||
    /^(-{3,}|\*{3,}|_{3,})\s*$/.test(line) ||
    /^\|.*\|\s*$/.test(line);

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i += 1;
      continue;
    }

    // Khối code
    if (/^```/.test(line)) {
      const buf: string[] = [];
      i += 1;
      while (i < lines.length && !/^```/.test(lines[i])) {
        buf.push(lines[i]);
        i += 1;
      }
      i += 1;
      out.push(`<pre><code>${escapeHtml(buf.join('\n'))}</code></pre>`);
      continue;
    }

    // Tiêu đề (# H1 trong nội dung được hạ thành H2 — H1 là tiêu đề bài)
    const h = /^(#{1,6})\s+(.*)$/.exec(line);
    if (h) {
      const level = Math.min(6, Math.max(2, h[1].length));
      const raw = h[2].replace(/\s+#+\s*$/, '').trim();
      const text = stripInline(raw);
      const id = headingId(text);
      headings.push({ level, text, id });
      textParts.push(text);
      out.push(`<h${level} id="${id}">${inline(escapeHtml(raw))}</h${level}>`);
      i += 1;
      continue;
    }

    if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
      out.push('<hr />');
      i += 1;
      continue;
    }

    // Trích dẫn
    if (/^>\s?/.test(line)) {
      const buf: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        buf.push(lines[i].replace(/^>\s?/, ''));
        i += 1;
      }
      textParts.push(stripInline(buf.join(' ')));
      out.push(`<blockquote><p>${inline(escapeHtml(buf.join(' ')))}</p></blockquote>`);
      continue;
    }

    // Danh sách
    const ul = /^\s*[-*+]\s+/.test(line);
    const ol = /^\s*\d+[.)]\s+/.test(line);
    if (ul || ol) {
      const items: string[] = [];
      const re = ul ? /^\s*[-*+]\s+/ : /^\s*\d+[.)]\s+/;
      while (i < lines.length && re.test(lines[i])) {
        const item = lines[i].replace(re, '');
        textParts.push(stripInline(item));
        items.push(`<li>${inline(escapeHtml(item))}</li>`);
        i += 1;
      }
      out.push(ul ? `<ul>${items.join('')}</ul>` : `<ol>${items.join('')}</ol>`);
      continue;
    }

    // Bảng
    if (/^\|.*\|\s*$/.test(line) && i + 1 < lines.length && /^\|?\s*:?-{3,}/.test(lines[i + 1])) {
      const cells = (l: string) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const head = cells(line);
      i += 2;
      const body: string[][] = [];
      while (i < lines.length && /^\|.*\|\s*$/.test(lines[i])) {
        body.push(cells(lines[i]));
        i += 1;
      }
      textParts.push(stripInline([head, ...body].flat().join(' ')));
      out.push(
        `<div class="table-wrap"><table><thead><tr>${head.map((c) => `<th>${inline(escapeHtml(c))}</th>`).join('')}</tr></thead><tbody>${body
          .map((r) => `<tr>${r.map((c) => `<td>${inline(escapeHtml(c))}</td>`).join('')}</tr>`)
          .join('')}</tbody></table></div>`,
      );
      continue;
    }

    // Ảnh đứng riêng 1 dòng → figure có chú thích
    const fig = /^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)\s*$/.exec(line.trim());
    if (fig) {
      const src = safeUrl(fig[2]);
      if (src) {
        const alt = fig[1].trim();
        images.push({ src, alt });
        const caption = fig[3] || '';
        out.push(
          `<figure><img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" loading="lazy" />${
            caption ? `<figcaption>${escapeHtml(caption)}</figcaption>` : ''
          }</figure>`,
        );
        i += 1;
        continue;
      }
    }

    // Đoạn văn
    const buf: string[] = [];
    while (i < lines.length && lines[i].trim() && !(buf.length && isBlockStart(lines[i]))) {
      buf.push(lines[i].trim());
      i += 1;
    }
    const para = buf.join(' ');
    const plain = stripInline(para);
    if (!firstParagraph) firstParagraph = plain;
    textParts.push(plain);
    out.push(`<p>${inline(escapeHtml(para))}</p>`);
  }

  return {
    html: out.join('\n'),
    headings,
    links,
    images,
    text: textParts.join('\n'),
    firstParagraph,
  };
}

export function countWords(text: string): number {
  return String(text || '').trim().split(/\s+/).filter(Boolean).length;
}
