import { tiktokVideoId, youtubeEmbedUrl } from '@/lib/listing-media';

type ReviewLink = { platform: 'tiktok' | 'youtube'; url: string };

const FRAME = 'w-full overflow-hidden rounded-xl border border-slate-200 bg-black';

/**
 * Mục "Video" trang chi tiết tin: video người đăng tải lên + video YouTube / TikTok.
 * Nhúng được thì phát ngay trên trang; link TikTok rút gọn (không có id) → nút mở TikTok.
 */
export function ListingVideos({ videoUrl, reviewLinks = [] }: { videoUrl?: string; reviewLinks?: ReviewLink[] }) {
  const items = reviewLinks.filter((l) => l.url?.trim());
  if (!videoUrl?.trim() && items.length === 0) return null;
  const total = (videoUrl ? 1 : 0) + items.length;

  return (
    <section
      id="video"
      className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_2px_14px_rgba(15,23,42,0.04)] sm:p-5"
    >
      <h2 className="detail-h2">
        Video phòng
        {total > 1 ? <span className="ml-2 text-sm font-medium text-slate-400 tabular-nums">{total}</span> : null}
      </h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {videoUrl ? (
          <video
            src={videoUrl}
            controls
            preload="metadata"
            playsInline
            className={`${FRAME} aspect-video sm:col-span-2`}
          >
            Trình duyệt không phát được video này.
          </video>
        ) : null}
        {items.map((link) => {
          if (link.platform === 'youtube') {
            const embed = youtubeEmbedUrl(link.url);
            if (embed) {
              return (
                <iframe
                  key={link.url}
                  src={embed}
                  title="Video YouTube của tin đăng"
                  loading="lazy"
                  allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className={`${FRAME} aspect-video`}
                />
              );
            }
          } else {
            const id = tiktokVideoId(link.url);
            if (id) {
              return (
                <iframe
                  key={link.url}
                  src={`https://www.tiktok.com/embed/v2/${id}`}
                  title="Video TikTok của tin đăng"
                  loading="lazy"
                  allow="encrypted-media; picture-in-picture"
                  allowFullScreen
                  className={`${FRAME} mx-auto aspect-[9/16] max-h-[36rem] max-w-[20rem]`}
                />
              );
            }
          }
          return (
            <a
              key={link.url}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-6 text-sm font-semibold text-slate-700 hover:border-teal-500 hover:text-teal-800"
            >
              Xem video trên {link.platform === 'youtube' ? 'YouTube' : 'TikTok'} →
            </a>
          );
        })}
      </div>
    </section>
  );
}
