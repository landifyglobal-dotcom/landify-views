'use client';

type ListingCardThumbnailsProps = {
  images: string[];
  title: string;
};

function ThumbCell({
  src,
  alt,
  className = '',
  extra,
}: {
  src: string;
  alt: string;
  className?: string;
  extra?: number;
}) {
  return (
    <div className={`relative min-h-0 min-w-0 overflow-hidden bg-slate-200 ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
      />
      {extra && extra > 0 ? (
        <div className="absolute inset-0 flex items-center justify-center bg-black/50 text-base font-bold text-white">
          +{extra}
        </div>
      ) : null}
    </div>
  );
}

/** Bố cục ảnh đại diện trên thẻ tin — thay đổi theo số lượng ảnh (1–5+). */
export function ListingCardThumbnails({ images, title }: ListingCardThumbnailsProps) {
  const urls = images.map((src) => src?.trim()).filter(Boolean);
  const count = urls.length;

  if (count === 0) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-slate-200 text-xs font-semibold text-slate-400">
        Chưa có ảnh
      </div>
    );
  }

  if (count === 1) {
    return <ThumbCell src={urls[0]} alt={title} className="h-full w-full" />;
  }

  if (count === 2) {
    return (
      <div className="grid h-full w-full grid-cols-2 gap-0.5">
        <ThumbCell src={urls[0]} alt={`${title} 1`} />
        <ThumbCell src={urls[1]} alt={`${title} 2`} />
      </div>
    );
  }

  if (count === 3) {
    return (
      <div className="grid h-full w-full grid-cols-[1.15fr_1fr] grid-rows-2 gap-0.5">
        <ThumbCell src={urls[0]} alt={`${title} 1`} className="row-span-2" />
        <ThumbCell src={urls[1]} alt={`${title} 2`} />
        <ThumbCell src={urls[2]} alt={`${title} 3`} />
      </div>
    );
  }

  if (count === 4) {
    return (
      <div className="grid h-full w-full grid-cols-2 grid-rows-2 gap-0.5">
        {urls.slice(0, 4).map((src, index) => (
          <ThumbCell key={`${src}-${index}`} src={src} alt={`${title} ${index + 1}`} />
        ))}
      </div>
    );
  }

  const extra = count > 5 ? count - 5 : 0;
  return (
    <div className="grid h-full w-full grid-cols-4 grid-rows-2 gap-0.5">
      <ThumbCell src={urls[0]} alt={`${title} 1`} className="col-span-2 row-span-2" />
      {urls.slice(1, 5).map((src, index) => (
        <ThumbCell
          key={`${src}-${index}`}
          src={src}
          alt={`${title} ${index + 2}`}
          extra={index === 3 ? extra : 0}
        />
      ))}
    </div>
  );
}
