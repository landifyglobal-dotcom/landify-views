import { Fragment, type ReactNode } from 'react';
import {
  POLICY_AGREEMENT,
  POLICY_INTRO,
  POLICY_SECTIONS,
  type PolicyBlock,
  type PolicyItem,
} from '@/lib/platform-policy';

/** `**đậm**` → <strong>; phần còn lại giữ nguyên */
export function renderPolicyText(text: string): ReactNode {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') ? (
      <strong key={i} className="font-semibold text-slate-900">
        {part.slice(2, -2)}
      </strong>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  );
}

function ItemView({ item }: { item: PolicyItem }) {
  if (typeof item === 'string') return <li>{renderPolicyText(item)}</li>;
  return (
    <li>
      {renderPolicyText(item.text)}
      <ul className="mt-1.5 list-disc space-y-1.5 pl-5 marker:text-slate-300">
        {item.children.map((c) => (
          <li key={c}>{renderPolicyText(c)}</li>
        ))}
      </ul>
    </li>
  );
}

function BlockView({ block }: { block: PolicyBlock }) {
  const List = block.ordered ? 'ol' : 'ul';
  return (
    <div className="mt-4">
      {block.heading ? <h3 className="text-[15px] font-bold text-[#115E59]">{block.heading}</h3> : null}
      {block.intro ? <p className="mt-1.5">{renderPolicyText(block.intro)}</p> : null}
      <List
        className={`mt-2 space-y-2 pl-5 ${block.ordered ? 'list-decimal marker:font-semibold marker:text-[#0F766E]' : 'list-disc marker:text-[#0F766E]'}`}
      >
        {block.items.map((item) => (
          <ItemView key={typeof item === 'string' ? item : item.text} item={item} />
        ))}
      </List>
    </div>
  );
}

/**
 * Toàn văn chính sách — dùng chung cho trang /chinh-sach và modal.
 * `idPrefix` tránh trùng id neo khi modal mở trên trang đã có cùng nội dung.
 */
export function PlatformPolicyContent({ idPrefix = '', compact = false }: { idPrefix?: string; compact?: boolean }) {
  return (
    <div className={`text-sm leading-6 text-slate-600 ${compact ? '' : 'sm:text-[15px] sm:leading-7'}`}>
      <p>{POLICY_INTRO}</p>

      {POLICY_SECTIONS.map((section) => (
        <section
          key={section.id}
          id={`${idPrefix}${section.id}`}
          className={`scroll-mt-24 border-t border-slate-200 ${compact ? 'mt-5 pt-5' : 'mt-8 pt-8'}`}
        >
          <p className="text-[11px] font-bold tracking-[0.16em] text-[#0F766E] uppercase">{section.part}</p>
          <h2
            className={`mt-1 font-display font-extrabold tracking-[-0.02em] text-[#115E59] ${compact ? 'text-lg' : 'text-xl sm:text-2xl'}`}
          >
            {section.title}
          </h2>
          {section.intro ? <p className="mt-2">{renderPolicyText(section.intro)}</p> : null}
          {section.blocks.map((block, i) => (
            <BlockView key={block.heading ?? i} block={block} />
          ))}
        </section>
      ))}

      <p
        className={`rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] leading-6 text-amber-900 italic ${compact ? 'mt-5' : 'mt-8'}`}
      >
        {renderPolicyText(POLICY_AGREEMENT)}
      </p>
    </div>
  );
}
