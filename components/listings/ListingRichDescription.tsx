import { parseListingDescription, type DescriptionSize } from '@/lib/listing-description';

const SIZE_CLASS: Record<DescriptionSize, string> = {
  sm: 'text-[0.87em]',
  lg: 'text-[1.27em] leading-snug',
  xl: 'text-[1.53em] leading-tight',
};

/** Hiển thị mô tả tin có định dạng. Luôn render dạng text, không dùng HTML. */
export function ListingRichDescription({ source }: { source: string | null | undefined }) {
  return (
    <>
      {parseListingDescription(source).map((run, i) => {
        const cls = [
          run.size ? SIZE_CLASS[run.size] : '',
          run.bold ? 'font-semibold text-slate-900' : '',
          run.light ? 'font-light text-slate-500' : '',
        ]
          .filter(Boolean)
          .join(' ');
        return cls ? (
          <span key={i} className={cls}>
            {run.text}
          </span>
        ) : (
          <span key={i}>{run.text}</span>
        );
      })}
    </>
  );
}
