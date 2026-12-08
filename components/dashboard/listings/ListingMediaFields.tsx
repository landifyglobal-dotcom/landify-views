'use client';

import {
  ALLOWED_VIDEO_EXT,
  MAX_IMAGES,
  MAX_VIDEO_SIZE_BYTES,
  extractReviewUrl,
  normalizeReviewLink,
  type ListingReviewPlatform,
} from '@/lib/listing-media';
import { shrinkImageForUpload, uploadListingMedia } from '@/lib/listing-media-upload';
import { formInputCls, formLabelTextCls } from '@/components/dashboard/listings/form-styles';
import { ToastNotification } from '@/components/ui/NotificationToast';
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';

type LocalImage = {
  id: string;
  /** Thứ tự ưu tiên hiển thị: 0 = cao nhất (ảnh đại diện) */
  priority: number;
  previewUrl: string;
  file?: File;
  remoteUrl?: string;
  /** Ảnh chọn từ máy tải lên ngay khi chọn (không gửi file qua server action — giới hạn 1MB) */
  upload?: { progress: number; error?: string };
};

/** Video phòng: 1 video / tin, tải lên ngay khi chọn */
type LocalVideo = {
  url?: string;
  previewUrl: string;
  name?: string;
  upload?: { progress: number; error?: string };
};

const VIDEO_MAX_MB = Math.round(MAX_VIDEO_SIZE_BYTES / 1024 / 1024);
const VIDEO_ACCEPT = 'video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v';

const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

type MediaToast = { message: string; title: string; tone: 'success' | 'error' | 'info'; key: number };

/** Ảnh / video tải lên mới nằm trên máy chủ — chỉ gắn vào tin khi người đăng bấm lưu / gửi tin */
const SAVE_HINT = 'Nhớ bấm lưu / gửi tin để cập nhật vào tin đăng.';
const revokeBlob = (url?: string) => {
  if (url?.startsWith('blob:')) URL.revokeObjectURL(url);
};

type ReviewItem = {
  id: string;
  platform: ListingReviewPlatform;
  url: string;
};

export type ListingMediaHandle = {
  appendToFormData: (
    formData: FormData,
    opts?: { allowEmpty?: boolean },
  ) => { error: string | null };
  /** Sau khi server lưu: gắn URL remote, gỡ File để lần lưu sau không upload lại */
  applySavedUrls: (urls: string[]) => void;
};

const inputClass = formInputCls;

function platformLabel(p: ListingReviewPlatform) {
  return p === 'youtube' ? 'YouTube' : 'TikTok';
}

function reindexPriorities(items: LocalImage[]): LocalImage[] {
  return items.map((item, index) => ({ ...item, priority: index }));
}

export const ListingMediaFields = forwardRef<
  ListingMediaHandle,
  {
    initialImages?: Array<{ url: string; priority: number }>;
    initialReviews?: Array<{ platform: ListingReviewPlatform; url: string }>;
    /** Video đã tải lên trước đó (sửa tin) */
    initialVideoUrl?: string | null;
    onPreviewChange?: (urls: string[]) => void;
    /** Có video đã tải lên xong (thanh điểm chất lượng tin) */
    onVideoChange?: (hasVideo: boolean) => void;
    /** Số link YouTube / TikTok đã nhập (thanh điểm — tính như có video) */
    onVideoLinksChange?: (count: number) => void;
  }
>(function ListingMediaFields(
  { initialImages = [], initialReviews = [], initialVideoUrl, onPreviewChange, onVideoChange, onVideoLinksChange },
  ref,
) {
  const [images, setImages] = useState<LocalImage[]>(() =>
    reindexPriorities(
      [...initialImages]
        .sort((a, b) => a.priority - b.priority)
        .map((item, index) => ({
          id: `init-img-${index}`,
          priority: index,
          previewUrl: item.url,
          remoteUrl: item.url,
        })),
    ),
  );
  const [reviews, setReviews] = useState<ReviewItem[]>(() =>
    initialReviews.map((item, index) => ({
      id: `init-rev-${index}`,
      platform: item.platform,
      url: item.url,
    })),
  );
  const [reviewDraft, setReviewDraft] = useState('');
  const [video, setVideo] = useState<LocalVideo | null>(() =>
    initialVideoUrl?.trim() ? { url: initialVideoUrl.trim(), previewUrl: initialVideoUrl.trim() } : null,
  );
  const [localError, setLocalError] = useState<string | null>(null);
  const [toast, setToast] = useState<MediaToast | null>(null);
  const notify = (message: string, tone: MediaToast['tone'] = 'success', title = 'Hình ảnh & video') =>
    setToast({ message, tone, title, key: Date.now() });
  const imagesRef = useRef(images);
  const reviewsRef = useRef(reviews);
  const videoRef = useRef(video);
  /** Huỷ lượt tải đang chạy khi người dùng gỡ file */
  const uploadsRef = useRef(new Map<string, AbortController>());

  useEffect(() => {
    videoRef.current = video;
  }, [video]);

  useEffect(() => {
    const uploads = uploadsRef.current;
    return () => uploads.forEach((ctrl) => ctrl.abort());
  }, []);

  useEffect(() => {
    imagesRef.current = images;
  }, [images]);

  useEffect(() => {
    reviewsRef.current = reviews;
  }, [reviews]);

  useEffect(() => {
    onPreviewChange?.(
      [...images]
        .sort((a, b) => a.priority - b.priority)
        .map((img) => img.previewUrl?.trim())
        .filter(Boolean) as string[],
    );
  }, [images, onPreviewChange]);

  const hasReadyVideo = Boolean(video?.url && !video.upload);
  useEffect(() => {
    onVideoChange?.(hasReadyVideo);
  }, [hasReadyVideo, onVideoChange]);

  const videoLinkCount = reviews.filter((r) => r.url.trim()).length;
  useEffect(() => {
    onVideoLinksChange?.(videoLinkCount);
  }, [videoLinkCount, onVideoLinksChange]);

  useImperativeHandle(ref, () => ({
    appendToFormData(formData: FormData, opts?: { allowEmpty?: boolean }) {
      const currentImages = imagesRef.current;
      const currentReviews = reviewsRef.current;
      const currentVideo = videoRef.current;
      const allowEmpty = Boolean(opts?.allowEmpty);

      if (currentImages.some((img) => img.upload && !img.upload.error) || (currentVideo?.upload && !currentVideo.upload.error)) {
        return { error: 'Ảnh / video đang tải lên — vui lòng đợi tải xong rồi lưu.' };
      }
      if (currentImages.some((img) => img.upload?.error)) {
        return { error: 'Có ảnh tải lên bị lỗi — hãy xóa ảnh đó và thêm lại.' };
      }

      if (currentImages.length < 1 && !allowEmpty) {
        return { error: 'Cần ít nhất 1 ảnh — nhấn “+ Thêm ảnh” để tải ảnh lên.' };
      }

      const invalid = currentImages.find((img) => !img.file && !img.remoteUrl);
      if (invalid) {
        return { error: 'Có ảnh chưa hợp lệ — hãy xóa và thêm lại.' };
      }

      formData.delete('imageFiles');
      formData.delete('imagePriorities');
      formData.delete('imageUrls');
      formData.delete('imageUrlPriorities');
      formData.delete('imagesOrdered');
      formData.delete('coverIndex');
      formData.delete('reviewLinks');
      // Đánh dấu form có gửi phần media: video / link review rỗng nghĩa là "đã gỡ", không phải "giữ cũ"
      formData.set('mediaFieldsSent', '1');
      formData.set('videoUrl', currentVideo?.url && !currentVideo.upload ? currentVideo.url : '');

      const fileItems = currentImages.filter((img) => Boolean(img.file));
      const urlItems = currentImages.filter((img) => img.remoteUrl && !img.file);

      for (const img of fileItems) {
        formData.append('imageFiles', img.file!);
        formData.append('imagePriorities', String(img.priority));
      }
      for (const img of urlItems) {
        formData.append('imageUrls', img.remoteUrl!);
        formData.append('imageUrlPriorities', String(img.priority));
      }

      formData.set(
        'imagesOrdered',
        JSON.stringify(
          currentImages.map((img) => ({
            priority: img.priority,
            kind: img.file ? 'file' : 'url',
            fileIndex: img.file ? fileItems.indexOf(img) : -1,
            url: img.remoteUrl || null,
          })),
        ),
      );

      for (const item of currentReviews) {
        formData.append('reviewLinks', item.url);
      }
      return { error: null };
    },
    applySavedUrls(urls: string[]) {
      const clean = urls.map((u) => String(u || '').trim()).filter(Boolean);
      if (clean.length === 0) return;
      setImages((prev) => {
        const next = prev.map((img, index) => {
          const remoteUrl = clean[index];
          if (!remoteUrl) return img;
          revokeBlob(img.previewUrl);
          return {
            id: img.id,
            priority: index,
            remoteUrl,
            previewUrl: remoteUrl,
          };
        });
        // Nếu server trả nhiều URL hơn local (hiếm), bổ sung
        if (clean.length > next.length) {
          for (let i = next.length; i < clean.length && i < MAX_IMAGES; i += 1) {
            next.push({
              id: `saved-${i}-${Date.now()}`,
              priority: i,
              remoteUrl: clean[i],
              previewUrl: clean[i],
            });
          }
        }
        return reindexPriorities(next.slice(0, MAX_IMAGES));
      });
    },
  }));

  const patchImage = (id: string, patch: Partial<LocalImage>) =>
    setImages((prev) => prev.map((img) => (img.id === id ? { ...img, ...patch } : img)));

  /** Thu nhỏ (ảnh lớn) rồi tải lên ngay; xong thì ảnh thành URL đã lưu như ảnh dán link */
  /** 'ok' | thông báo lỗi | null (người dùng gỡ ảnh khi đang tải) */
  const uploadImage = async (id: string, original: File): Promise<'ok' | string | null> => {
    const ctrl = new AbortController();
    uploadsRef.current.set(id, ctrl);
    try {
      const file = await shrinkImageForUpload(original);
      const url = await uploadListingMedia(
        file,
        'image',
        (progress) => patchImage(id, { upload: { progress } }),
        ctrl.signal,
      );
      patchImage(id, { remoteUrl: url, file: undefined, upload: undefined });
      return 'ok';
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return null;
      const message = (err as Error)?.message || 'Tải ảnh lên thất bại.';
      patchImage(id, { upload: { progress: 0, error: message } });
      return message;
    } finally {
      uploadsRef.current.delete(id);
    }
  };

  const addFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setLocalError(null);
    const incoming = Array.from(fileList);
    const room = MAX_IMAGES - images.length;
    if (room <= 0) {
      setLocalError(`Tối đa ${MAX_IMAGES} ảnh.`);
      return;
    }
    const added = incoming.slice(0, room).map((file) => ({
      id: newId(),
      priority: 0,
      file,
      previewUrl: URL.createObjectURL(file),
      upload: { progress: 0 },
    }));
    setImages((prev) => reindexPriorities([...prev, ...added]));
    // Cả lượt chọn xong (thành công / lỗi) → 1 toast tóm tắt, không hiện dồn mỗi ảnh 1 cái
    void Promise.all(added.map((item) => uploadImage(item.id, item.file))).then((results) => {
      const done = results.filter((r) => r === 'ok').length;
      const failed = results.filter((r): r is string => r !== null && r !== 'ok');
      if (failed.length > 0) {
        notify(
          done > 0
            ? `Đã tải lên ${done} ảnh, ${failed.length} ảnh lỗi: ${failed[0]} Xóa ảnh lỗi và thêm lại.`
            : `${failed.length} ảnh tải lên bị lỗi: ${failed[0]}`,
          'error',
          'Tải ảnh chưa xong',
        );
      } else if (done > 0) {
        notify(`Đã tải lên ${done} ảnh. ${SAVE_HINT}`);
      }
    });
  };

  const addVideo = async (fileList: FileList | null) => {
    const file = fileList?.[0];
    if (!file) return;
    setLocalError(null);
    const ext = (file.name.match(/\.[^.]+$/)?.[0] || '').toLowerCase();
    if (!ALLOWED_VIDEO_EXT.has(ext)) {
      setLocalError('Video phải là mp4, webm hoặc mov.');
      return;
    }
    if (file.size > MAX_VIDEO_SIZE_BYTES) {
      setLocalError(`Video tối đa ${VIDEO_MAX_MB}MB — hãy cắt ngắn hoặc nén video trước khi tải.`);
      return;
    }
    uploadsRef.current.get('video')?.abort();
    revokeBlob(videoRef.current?.previewUrl);
    const ctrl = new AbortController();
    uploadsRef.current.set('video', ctrl);
    setVideo({ previewUrl: URL.createObjectURL(file), name: file.name, upload: { progress: 0 } });
    try {
      const url = await uploadListingMedia(
        file,
        'video',
        (progress) => setVideo((v) => (v?.upload ? { ...v, upload: { progress } } : v)),
        ctrl.signal,
      );
      setVideo((v) => (v ? { ...v, url, upload: undefined } : v));
      notify(`Đã tải video lên. ${SAVE_HINT}`);
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      const message = (err as Error)?.message || 'Tải video lên thất bại.';
      setVideo((v) => (v ? { ...v, upload: { progress: 0, error: message } } : v));
      notify(message, 'error', 'Tải video chưa xong');
    } finally {
      if (uploadsRef.current.get('video') === ctrl) uploadsRef.current.delete('video');
    }
  };

  const removeVideo = () => {
    uploadsRef.current.get('video')?.abort();
    uploadsRef.current.delete('video');
    revokeBlob(video?.previewUrl);
    setVideo(null);
    notify(`Đã gỡ video. ${SAVE_HINT}`, 'info');
  };

  const removeImage = (id: string) => {
    uploadsRef.current.get(id)?.abort();
    uploadsRef.current.delete(id);
    setImages((prev) => {
      revokeBlob(prev.find((img) => img.id === id)?.previewUrl);
      return reindexPriorities(prev.filter((img) => img.id !== id));
    });
  };

  const moveImage = (id: string, direction: -1 | 1) => {
    setImages((prev) => {
      const idx = prev.findIndex((img) => img.id === id);
      if (idx < 0) return prev;
      const nextIdx = idx + direction;
      if (nextIdx < 0 || nextIdx >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(nextIdx, 0, item);
      return reindexPriorities(next);
    });
  };

  const setAsTopPriority = (id: string) => {
    setImages((prev) => {
      const idx = prev.findIndex((img) => img.id === id);
      if (idx <= 0) return prev;
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.unshift(item);
      return reindexPriorities(next);
    });
  };

  const addReviewLink = () => {
    if (!reviewDraft.trim()) return;
    // Chấp nhận cả nội dung "Chia sẻ" của app (chữ + link) và link thiếu https:// — cùng chuẩn hoá với server
    const link = normalizeReviewLink(reviewDraft);
    if (!link) {
      setLocalError('Không tìm thấy link YouTube hoặc TikTok trong nội dung vừa nhập.');
      return;
    }
    const { platform, url } = link;
    if (reviews.some((r) => r.url === url)) {
      setLocalError('Link này đã được thêm.');
      return;
    }
    if (reviews.length >= 10) {
      setLocalError('Tối đa 10 link review.');
      return;
    }
    setLocalError(null);
    setReviews((prev) => [
      ...prev,
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, platform, url },
    ]);
    setReviewDraft('');
    notify(`Đã thêm video ${platformLabel(platform)}. ${SAVE_HINT}`);
  };

  return (
    <div className="space-y-3 sm:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className={formLabelTextCls}>
            Hình ảnh phòng <span className="text-rose-500">*</span>
          </p>
          <p className="text-[11px] text-slate-500">
            #0 = đại diện · kéo thứ tự bằng ↑↓ · tối đa {MAX_IMAGES} · ảnh lớn tự thu nhỏ khi tải
          </p>
        </div>
        <label className="inline-flex h-9 cursor-pointer items-center rounded-lg border border-slate-300 bg-white px-3 text-[13px] font-semibold text-slate-800 hover:bg-slate-50">
          + Thêm ảnh
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
            multiple
            className="hidden"
            onChange={(e) => {
              addFiles(e.target.files);
              e.currentTarget.value = '';
            }}
          />
        </label>
      </div>

      {images.length > 0 ? (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
          {images.map((img, index) => {
            const isTop = index === 0;
            return (
              <div
                key={img.id}
                className={`group relative aspect-square overflow-hidden rounded-md border bg-slate-100 ${
                  isTop ? 'border-teal-600 ring-1 ring-teal-300' : 'border-slate-200'
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img.previewUrl} alt="" className="h-full w-full object-cover" />

                {img.upload ? (
                  <div
                    className={`absolute inset-0 flex flex-col items-center justify-center gap-1.5 p-2 text-center ${
                      img.upload.error ? 'bg-rose-950/75' : 'bg-slate-900/55'
                    }`}
                    role="status"
                  >
                    {img.upload.error ? (
                      <span className="text-[10px] leading-tight font-semibold text-white">{img.upload.error}</span>
                    ) : (
                      <>
                        <span className="text-[11px] font-bold text-white tabular-nums">{img.upload.progress}%</span>
                        <span className="h-1 w-4/5 overflow-hidden rounded-full bg-white/30">
                          <span
                            className="block h-full rounded-full bg-white transition-[width]"
                            style={{ width: `${img.upload.progress}%` }}
                          />
                        </span>
                      </>
                    )}
                  </div>
                ) : null}

                <span
                  className={`absolute left-1 top-1 rounded px-1 py-0.5 text-[10px] font-bold text-white ${
                    isTop ? 'bg-teal-700' : 'bg-slate-900/75'
                  }`}
                >
                  #{img.priority}
                </span>

                <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-0.5 bg-gradient-to-t from-black/75 via-black/45 to-transparent p-1 pt-4 opacity-100 sm:opacity-0 sm:group-hover:opacity-100">
                  <div className="flex gap-0.5">
                    <button
                      type="button"
                      title="Lên ưu tiên"
                      onClick={() => moveImage(img.id, -1)}
                      disabled={index === 0}
                      className="flex h-6 w-6 items-center justify-center rounded bg-white/95 text-xs font-bold text-slate-800 disabled:opacity-30"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      title="Xuống ưu tiên"
                      onClick={() => moveImage(img.id, 1)}
                      disabled={index === images.length - 1}
                      className="flex h-6 w-6 items-center justify-center rounded bg-white/95 text-xs font-bold text-slate-800 disabled:opacity-30"
                    >
                      ↓
                    </button>
                    {!isTop ? (
                      <button
                        type="button"
                        title="Đặt làm ảnh đại diện"
                        onClick={() => setAsTopPriority(img.id)}
                        className="h-6 rounded bg-teal-700 px-1.5 text-[10px] font-bold text-white"
                      >
                        #0
                      </button>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    title="Xóa ảnh"
                    onClick={() => removeImage(img.id)}
                    className="flex h-6 w-6 items-center justify-center rounded bg-rose-600 text-xs font-bold text-white"
                  >
                    ×
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-md border border-dashed border-slate-300 bg-slate-50 px-3 py-5 text-center text-xs text-slate-500">
          Chưa có ảnh — nhấn “+ Thêm ảnh” để tải ảnh từ máy lên.
        </div>
      )}

      <div className="rounded-md border border-slate-200 bg-slate-50/80 p-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className={formLabelTextCls}>Video phòng</p>
            <p className="text-[11px] text-slate-500">
              1 video mp4 / webm / mov, tối đa {VIDEO_MAX_MB}MB · tin có video được gắn nhãn và lọc riêng
            </p>
          </div>
          <label className="inline-flex h-9 cursor-pointer items-center rounded-lg border border-slate-300 bg-white px-3 text-[13px] font-semibold text-slate-800 hover:bg-slate-50">
            {video ? 'Đổi video' : '+ Tải video'}
            <input
              type="file"
              accept={VIDEO_ACCEPT}
              className="hidden"
              onChange={(e) => {
                void addVideo(e.target.files);
                e.currentTarget.value = '';
              }}
            />
          </label>
        </div>
        {video ? (
          <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-start">
            <video
              src={video.previewUrl}
              controls
              preload="metadata"
              playsInline
              className="aspect-video w-full max-w-sm rounded-md bg-black"
            />
            <div className="min-w-0 flex-1 space-y-1.5 text-xs">
              {video.name ? <p className="truncate font-medium text-slate-700">{video.name}</p> : null}
              {video.upload?.error ? (
                <p className="text-rose-600">{video.upload.error}</p>
              ) : video.upload ? (
                <div role="status">
                  <p className="text-slate-600 tabular-nums">Đang tải lên… {video.upload.progress}%</p>
                  <span className="mt-1 block h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-slate-200">
                    <span
                      className="block h-full rounded-full bg-teal-600 transition-[width]"
                      style={{ width: `${video.upload.progress}%` }}
                    />
                  </span>
                </div>
              ) : (
                <p className="font-medium text-emerald-700">Đã tải lên</p>
              )}
              <button type="button" onClick={removeVideo} className="font-semibold text-rose-600 hover:underline">
                Gỡ video
              </button>
            </div>
          </div>
        ) : null}
      </div>

      <div className="rounded-md border border-slate-200 bg-slate-50/80 p-2.5">
        <p className={formLabelTextCls}>Video YouTube / TikTok</p>
        <div className="mt-1.5 flex gap-2">
          <input
            type="text"
            inputMode="url"
            autoComplete="off"
            value={reviewDraft}
            onChange={(e) => setReviewDraft(e.target.value)}
            onPaste={(e) => {
              // Dán cả đoạn chia sẻ ("Phòng đẹp https://vt.tiktok.com/… - TikTok") → chỉ giữ lại link
              const url = extractReviewUrl(e.clipboardData.getData('text'));
              if (!url) return;
              e.preventDefault();
              setReviewDraft(url);
              setLocalError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addReviewLink();
              }
            }}
            placeholder="Dán link TikTok hoặc YouTube…"
            className={inputClass}
          />
          <button
            type="button"
            onClick={addReviewLink}
            className="h-9 shrink-0 rounded-lg border border-slate-300 bg-white px-3 text-[13px] font-semibold text-slate-800 hover:bg-slate-50"
          >
            Thêm
          </button>
        </div>
        {reviews.length > 0 ? (
          <ul className="mt-2 space-y-1">
            {reviews.map((item) => (
              <li
                key={item.id}
                className="flex items-center gap-2 rounded border border-slate-200 bg-white px-2 py-1 text-xs"
              >
                <span
                  className={`shrink-0 rounded px-1 py-0.5 text-[9px] font-bold uppercase ${
                    item.platform === 'youtube' ? 'bg-red-50 text-red-700' : 'bg-slate-900 text-white'
                  }`}
                >
                  {platformLabel(item.platform)}
                </span>
                <span className="min-w-0 flex-1 truncate text-slate-600">{item.url}</span>
                <button
                  type="button"
                  onClick={() => {
                    setReviews((prev) => prev.filter((r) => r.id !== item.id));
                    notify(`Đã gỡ link ${platformLabel(item.platform)}. ${SAVE_HINT}`, 'info');
                  }}
                  className="shrink-0 font-semibold text-rose-600 hover:underline"
                >
                  Gỡ
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      {localError ? <p className="text-xs text-rose-600">{localError}</p> : null}

      <ToastNotification
        message={toast?.message}
        title={toast?.title}
        tone={toast?.tone}
        showKey={toast?.key}
        durationMs={toast?.tone === 'error' ? 6000 : 3200}
      />
    </div>
  );
});
