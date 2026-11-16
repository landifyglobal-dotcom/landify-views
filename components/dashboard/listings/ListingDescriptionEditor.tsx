'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  parseListingDescription,
  serializeListingDescription,
  type DescriptionRun,
  type DescriptionSize,
  type DescriptionStyle,
} from '@/lib/listing-description';

type SizeKey = DescriptionSize | 'md';
type WeightKey = 'light' | 'normal' | 'bold';

const LIGHT_COLOR = '#64748b';
const NORMAL_COLOR = '#334155';
const FONT_SIZE: Record<SizeKey, string> = { sm: '2', md: '3', lg: '5', xl: '6' };

const SIZES: Array<{ key: SizeKey; label: string; aria: string; cls: string }> = [
  { key: 'sm', label: 'Nhỏ', aria: 'Cỡ nhỏ', cls: 'text-xs' },
  { key: 'md', label: 'Vừa', aria: 'Cỡ vừa', cls: 'text-[13px]' },
  { key: 'lg', label: 'Lớn', aria: 'Cỡ lớn', cls: 'text-[15px]' },
  { key: 'xl', label: 'Rất lớn', aria: 'Cỡ rất lớn', cls: 'text-[17px]' },
];
const WEIGHTS: Array<{ key: WeightKey; label: string; aria: string; cls: string }> = [
  { key: 'light', label: 'Nhạt', aria: 'Chữ nhạt', cls: 'font-light' },
  { key: 'normal', label: 'Thường', aria: 'Chữ thường', cls: 'font-normal' },
  { key: 'bold', label: 'Đậm', aria: 'Chữ đậm', cls: 'font-bold' },
];

/** Kiểu mà 1 thẻ trong vùng soạn thảo áp lên phần bên trong */
function applyElementStyle(style: DescriptionStyle, el: HTMLElement): DescriptionStyle {
  const next = { ...style };
  const tag = el.tagName;
  if (tag === 'B' || tag === 'STRONG') {
    next.bold = true;
    next.light = false;
  }
  const weight = el.style.fontWeight;
  if (weight === 'normal' || weight === '400') next.bold = false;
  else if (weight === 'bold' || Number(weight) >= 600) {
    next.bold = true;
    next.light = false;
  }
  if (tag === 'FONT') {
    const size = el.getAttribute('size');
    if (size === '1' || size === '2') next.size = 'sm';
    else if (size === '3' || size === '4') next.size = undefined;
    else if (size === '5') next.size = 'lg';
    else if (size === '6' || size === '7') next.size = 'xl';
    const color = el.getAttribute('color')?.toLowerCase();
    if (color) {
      next.light = color === LIGHT_COLOR;
      if (next.light) next.bold = false;
    }
  }
  return next;
}

const BLOCK_TAGS = new Set(['DIV', 'P', 'LI', 'UL', 'OL', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE']);

function readRuns(root: HTMLElement): DescriptionRun[] {
  const runs: DescriptionRun[] = [];
  const endsWithNewline = () => {
    const last = runs[runs.length - 1];
    return !last || last.text.endsWith('\n');
  };
  const walk = (node: Node, style: DescriptionStyle) => {
    if (node.nodeType === Node.TEXT_NODE) {
      runs.push({ text: (node.nodeValue ?? '').replace(/ /g, ' '), ...style });
      return;
    }
    if (!(node instanceof HTMLElement)) return;
    if (node.tagName === 'BR') {
      runs.push({ text: '\n' });
      return;
    }
    const block = BLOCK_TAGS.has(node.tagName);
    if (block && !endsWithNewline()) runs.push({ text: '\n' });
    const inner = applyElementStyle(style, node);
    node.childNodes.forEach((child) => walk(child, inner));
    if (block && !endsWithNewline()) runs.push({ text: '\n' });
  };
  root.childNodes.forEach((child) => walk(child, {}));
  const last = runs[runs.length - 1];
  if (last && last.text === '\n') runs.pop();
  return runs;
}

function buildRunNode(run: DescriptionRun, text: string): Node {
  let node: Node = document.createTextNode(text);
  const wrap = (el: HTMLElement) => {
    el.appendChild(node);
    node = el;
  };
  if (run.bold) wrap(document.createElement('b'));
  if (run.light) {
    const font = document.createElement('font');
    font.setAttribute('color', LIGHT_COLOR);
    wrap(font);
  }
  if (run.size) {
    const font = document.createElement('font');
    font.setAttribute('size', FONT_SIZE[run.size]);
    wrap(font);
  }
  return node;
}

/** Chuỗi mô tả → các dòng DOM. Chỉ dùng text node, không qua innerHTML. */
function buildLines(source: string): HTMLElement[] {
  const lines: HTMLElement[] = [document.createElement('div')];
  for (const run of parseListingDescription(source)) {
    run.text.split('\n').forEach((part, i) => {
      if (i > 0) lines.push(document.createElement('div'));
      if (part) lines[lines.length - 1].appendChild(buildRunNode(run, part));
    });
  }
  for (const line of lines) {
    if (!line.hasChildNodes()) line.appendChild(document.createElement('br'));
  }
  return lines;
}

const groupCls = 'inline-flex overflow-hidden rounded-lg border border-slate-300 bg-white';
const btnCls = 'min-h-8 px-2.5 py-1 whitespace-nowrap text-slate-700 transition hover:bg-slate-100';
const btnOnCls = 'min-h-8 px-2.5 py-1 whitespace-nowrap bg-teal-700 text-white';

/**
 * Ô soạn mô tả: chỉnh cỡ chữ và độ đậm trên đoạn đang bôi đen.
 * Giá trị nằm ở textarea ẩn `name` để form và "Viết giúp tôi" dùng như ô nhập thường.
 */
export function ListingDescriptionEditor({
  name,
  defaultValue = '',
  placeholder,
}: {
  name: string;
  defaultValue?: string;
  placeholder?: string;
}) {
  const labelId = useId();
  const editorRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const rangeRef = useRef<Range | null>(null);
  const [empty, setEmpty] = useState(!defaultValue.trim());
  const [size, setSize] = useState<SizeKey>('md');
  const [weight, setWeight] = useState<WeightKey>('normal');

  const sync = useCallback(() => {
    const editor = editorRef.current;
    const field = fieldRef.current;
    if (!editor || !field) return;
    field.value = serializeListingDescription(readRuns(editor)).trimEnd();
    setEmpty(!field.value.trim());
  }, []);

  useEffect(() => {
    const editor = editorRef.current;
    const field = fieldRef.current;
    if (!editor || !field) return;
    const load = () => {
      editor.replaceChildren(...buildLines(field.value));
      setEmpty(!field.value.trim());
    };
    load();
    // Nội dung do AI điền: gán field.value rồi phát sự kiện input
    field.addEventListener('input', load);

    const onSelection = () => {
      const sel = document.getSelection();
      if (!sel?.rangeCount || !sel.anchorNode || !editor.contains(sel.anchorNode)) return;
      rangeRef.current = sel.getRangeAt(0).cloneRange();
      const chain: HTMLElement[] = [];
      let node: Node | null = sel.anchorNode;
      while (node && node !== editor) {
        if (node instanceof HTMLElement) chain.unshift(node);
        node = node.parentNode;
      }
      const style = chain.reduce<DescriptionStyle>(applyElementStyle, {});
      setSize(style.size ?? 'md');
      setWeight(style.bold ? 'bold' : style.light ? 'light' : 'normal');
    };
    document.addEventListener('selectionchange', onSelection);
    return () => {
      field.removeEventListener('input', load);
      document.removeEventListener('selectionchange', onSelection);
    };
  }, []);

  const run = (fn: () => void) => {
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();
    const sel = document.getSelection();
    if (rangeRef.current && sel && !(sel.anchorNode && editor.contains(sel.anchorNode))) {
      sel.removeAllRanges();
      sel.addRange(rangeRef.current);
    }
    document.execCommand('styleWithCSS', false, 'false');
    fn();
    sync();
  };

  const applySize = (key: SizeKey) => {
    run(() => document.execCommand('fontSize', false, FONT_SIZE[key]));
    setSize(key);
  };

  const applyWeight = (key: WeightKey) => {
    run(() => {
      // Bôi đen lẫn lộn: lệnh đầu làm đậm toàn bộ để lệnh sau bỏ đậm đồng loạt
      const isBold = document.queryCommandState('bold');
      if (key === 'bold') {
        document.execCommand('foreColor', false, NORMAL_COLOR);
        if (!isBold) document.execCommand('bold');
        return;
      }
      if (!isBold) document.execCommand('bold');
      document.execCommand('bold');
      document.execCommand('foreColor', false, key === 'light' ? LIGHT_COLOR : NORMAL_COLOR);
    });
    setWeight(key);
  };

  const clearFormat = () => {
    run(() => document.execCommand('removeFormat'));
    setSize('md');
    setWeight('normal');
  };

  return (
    <div className="space-y-1.5">
      <span id={labelId} className="font-medium text-slate-700">
        Mô tả
      </span>
      <div className="overflow-hidden rounded-lg border border-slate-300 focus-within:border-teal-600 focus-within:ring-2 focus-within:ring-teal-100">
        <div
          className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-slate-200 bg-slate-50 px-2 py-1.5 text-xs"
          // Giữ vùng bôi đen khi bấm nút
          onMouseDown={(e) => e.preventDefault()}
        >
          <div className={groupCls} role="group" aria-label="Cỡ chữ">
            {SIZES.map((s) => (
              <button
                key={s.key}
                type="button"
                aria-label={s.aria}
                aria-pressed={size === s.key}
                onClick={() => applySize(s.key)}
                className={`${size === s.key ? btnOnCls : btnCls} ${s.cls}`}
              >
                {s.label}
              </button>
            ))}
          </div>
          <div className={groupCls} role="group" aria-label="Độ đậm">
            {WEIGHTS.map((w) => (
              <button
                key={w.key}
                type="button"
                aria-label={w.aria}
                aria-pressed={weight === w.key}
                onClick={() => applyWeight(w.key)}
                className={`${weight === w.key ? btnOnCls : btnCls} text-[13px] ${w.cls}`}
              >
                {w.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={clearFormat}
            className="min-h-8 rounded-lg px-2 text-[13px] font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-700"
          >
            Xóa định dạng
          </button>
        </div>
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-labelledby={labelId}
          data-empty={empty ? 'true' : undefined}
          data-placeholder={placeholder}
          onInput={sync}
          onKeyDown={(e) => {
            // Chỉ hỗ trợ đậm; nghiêng / gạch chân sẽ không được lưu
            if ((e.ctrlKey || e.metaKey) && ['i', 'u'].includes(e.key.toLowerCase())) e.preventDefault();
          }}
          onPaste={(e) => {
            // Dán dạng text để không mang theo định dạng từ web / Word
            e.preventDefault();
            document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
          }}
          onDrop={(e) => e.preventDefault()}
          className="listing-rich-editor max-h-96 min-h-32 overflow-y-auto bg-white px-3 py-2 text-[15px] leading-7 text-slate-700 focus:outline-none"
        />
      </div>
      <textarea ref={fieldRef} name={name} defaultValue={defaultValue} hidden readOnly tabIndex={-1} aria-hidden />
      <p className="text-xs text-slate-500">Bôi đen đoạn chữ rồi chọn cỡ hoặc độ đậm.</p>
    </div>
  );
}
