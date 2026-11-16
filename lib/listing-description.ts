/**
 * Định dạng mô tả tin đăng, lưu ngay trong chuỗi `description` bằng thẻ nhẹ:
 *   [b]đậm[/b]  [l]nhạt[/l]  [s]nhỏ[/s]  [lg]lớn[/lg]  [xl]rất lớn[/xl]
 * Không lưu HTML: nội dung luôn render dưới dạng text nên không thể chèn mã.
 * Thẻ không có cặp được giữ nguyên như chữ thường.
 */

export type DescriptionSize = 'sm' | 'lg' | 'xl';
export type DescriptionStyle = { bold?: boolean; light?: boolean; size?: DescriptionSize };
export type DescriptionRun = DescriptionStyle & { text: string };

const TAG_RE = /\[(\/?)(b|l|s|lg|xl)\]/g;
const SIZE_BY_TAG: Record<string, DescriptionSize> = { s: 'sm', lg: 'lg', xl: 'xl' };
const TAG_BY_SIZE: Record<DescriptionSize, string> = { sm: 's', lg: 'lg', xl: 'xl' };

const sameStyle = (a: DescriptionStyle, b: DescriptionStyle) =>
  Boolean(a.bold) === Boolean(b.bold) && Boolean(a.light) === Boolean(b.light) && a.size === b.size;

function styleFrom(active: string[]): DescriptionStyle {
  const style: DescriptionStyle = {};
  for (const tag of active) {
    if (tag === 'b') {
      style.bold = true;
      style.light = false;
    } else if (tag === 'l') {
      style.light = true;
      style.bold = false;
    } else {
      style.size = SIZE_BY_TAG[tag];
    }
  }
  return style;
}

/** Gộp các đoạn liền nhau cùng kiểu */
export function mergeDescriptionRuns(runs: DescriptionRun[]): DescriptionRun[] {
  const out: DescriptionRun[] = [];
  for (const run of runs) {
    if (!run.text) continue;
    const last = out[out.length - 1];
    if (last && sameStyle(last, run)) last.text += run.text;
    else out.push({ ...run });
  }
  return out;
}

export function parseListingDescription(source: string | null | undefined): DescriptionRun[] {
  const src = String(source ?? '');
  const tokens = Array.from(src.matchAll(TAG_RE)).map((m) => ({
    index: m.index ?? 0,
    length: m[0].length,
    close: m[1] === '/',
    name: m[2],
  }));

  // Ghép cặp mở / đóng; thẻ lẻ coi là chữ thường
  const matched = new Set<number>();
  const open: number[] = [];
  tokens.forEach((token, i) => {
    if (!token.close) {
      open.push(i);
      return;
    }
    for (let j = open.length - 1; j >= 0; j -= 1) {
      if (tokens[open[j]].name === token.name) {
        matched.add(open[j]);
        matched.add(i);
        open.length = j;
        break;
      }
    }
  });

  const runs: DescriptionRun[] = [];
  const active: string[] = [];
  let pos = 0;
  tokens.forEach((token, i) => {
    if (!matched.has(i)) return;
    runs.push({ text: src.slice(pos, token.index), ...styleFrom(active) });
    pos = token.index + token.length;
    if (token.close) active.splice(active.lastIndexOf(token.name), 1);
    else active.push(token.name);
  });
  runs.push({ text: src.slice(pos), ...styleFrom(active) });
  return mergeDescriptionRuns(runs);
}

/** Văn bản thuần: dùng cho SEO, thẻ tin, tìm kiếm */
export function stripListingDescription(source: string | null | undefined): string {
  return parseListingDescription(source)
    .map((run) => run.text)
    .join('');
}

export function hasListingDescriptionFormat(source: string | null | undefined): boolean {
  return parseListingDescription(source).some((run) => run.bold || run.light || run.size);
}

export function serializeListingDescription(runs: DescriptionRun[]): string {
  return mergeDescriptionRuns(runs)
    .map((run) => {
      const open: string[] = [];
      if (run.size) open.push(TAG_BY_SIZE[run.size]);
      if (run.bold) open.push('b');
      else if (run.light) open.push('l');
      if (!open.length) return run.text;
      // Thẻ không vắt qua dòng; khoảng trắng không cần định dạng
      return run.text
        .split('\n')
        .map((line) =>
          line.trim()
            ? `${open.map((t) => `[${t}]`).join('')}${line}${[...open].reverse().map((t) => `[/${t}]`).join('')}`
            : line,
        )
        .join('\n');
    })
    .join('');
}
