'use client';

import { MAX_IMAGES, detectReviewPlatform, type ListingReviewPlatform } from '@/lib/listing-media';
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';

type LocalImage = {
  id: string;
  /** Thứ tự ưu tiên hiển thị: 0 = cao nhất (ảnh đại diện) */
  priority: number;
  previewUrl: string;
  file?: File;
  remoteUrl?: string;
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

const inputClass =
  'h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-100';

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
    onPreviewChange?: (urls: string[]) => void;
  }
>(function ListingMediaFields({ initialImages = [], initialReviews = [], onPreviewChange }, ref) {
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
  const [urlDraft, setUrlDraft] = useState('');
  const [reviews, setReviews] = useState<ReviewItem[]>(() =>
    initialReviews.map((item, index) => ({
      id: `init-rev-${index}`,
      platform: item.platform,
      url: item.url,
    })),
  );
  const [reviewDraft, setReviewDraft] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const imagesRef = useRef(images);
  const reviewsRef = useRef(reviews);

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

  useImperativeHandle(ref, () => ({
    appendToFormData(formData: FormData, opts?: { allowEmpty?: boolean }) {
      const currentImages = imagesRef.current;
      const currentReviews = reviewsRef.current;
      const allowEmpty = Boolean(opts?.allowEmpty);

      if (currentImages.length < 1 && !allowEmpty) {
        return { error: 'Cần ít nhất 1 ảnh (upload hoặc URL).' };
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
          if (img.file) URL.revokeObjectURL(img.previewUrl);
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

  const addFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setLocalError(null);
    const incoming = Array.from(fileList);
    const room = MAX_IMAGES - images.length;
    if (room <= 0) {
      setLocalError(`Tối đa ${MAX_IMAGES} ảnh.`);
      return;
    }
    const slice = incoming.slice(0, room);
    setImages((prev) => {
      const start = prev.length;
      const next = slice.map((file, i) => ({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        priority: start + i,
        file,
        previewUrl: URL.createObjectURL(file),
      }));
      return reindexPriorities([...prev, ...next]);
    });
  };

  const addUrlImage = () => {
    const url = urlDraft.trim();
    if (!url) return;
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        setLocalError('URL ảnh phải bắt đầu bằng http(s).');
        return;
      }
    } catch {
      setLocalError('URL ảnh không hợp lệ.');
      return;
    }
    if (images.length >= MAX_IMAGES) {
      setLocalError(`Tối đa ${MAX_IMAGES} ảnh.`);
      return;
    }
    if (images.some((img) => img.remoteUrl === url)) {
      setLocalError('URL ảnh này đã được thêm.');
      return;
    }
    setLocalError(null);
    setImages((prev) =>
      reindexPriorities([
        ...prev,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          priority: prev.length,
          remoteUrl: url,
          previewUrl: url,
        },
      ]),
    );
    setUrlDraft('');
  };

  const removeImage = (id: string) => {
    setImages((prev) => {
      const target = prev.find((img) => img.id === id);
      if (target?.file) URL.revokeObjectURL(target.previewUrl);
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
    const url = reviewDraft.trim();
    if (!url) return;
    const platform = detectReviewPlatform(url);
    if (!platform) {
      setLocalError('Link review phải là TikTok hoặc YouTube hợp lệ.');
      return;
    }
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
  };

  return (
    <div className="space-y-3 sm:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-medium text-slate-700">Hình ảnh phòng *</p>
          <p className="text-[11px] text-slate-500">
            #0 = đại diện · kéo thứ tự bằng ↑↓ · tối đa {MAX_IMAGES}
          </p>
        </div>
        <label className="inline-flex h-10 cursor-pointer items-center rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 hover:bg-slate-50">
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
          Chưa có ảnh — nhấn “+ Thêm ảnh” hoặc dán URL.
        </div>
      )}

      <div className="flex gap-2">
        <input
          type="url"
          value={urlDraft}
          onChange={(e) => setUrlDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addUrlImage();
            }
          }}
          placeholder="Dán URL ảnh…"
          className={inputClass}
        />
        <button
          type="button"
          onClick={addUrlImage}
          className="h-10 shrink-0 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 hover:bg-slate-50"
        >
          Thêm URL
        </button>
      </div>

      <div className="rounded-md border border-slate-200 bg-slate-50/80 p-2.5">
        <p className="text-xs font-medium text-slate-700">Review TikTok / YouTube</p>
        <div className="mt-1.5 flex gap-2">
          <input
            type="url"
            value={reviewDraft}
            onChange={(e) => setReviewDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addReviewLink();
              }
            }}
            placeholder="Link TikTok hoặc YouTube…"
            className={inputClass}
          />
          <button
            type="button"
            onClick={addReviewLink}
            className="h-10 shrink-0 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 hover:bg-slate-50"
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
                  onClick={() => setReviews((prev) => prev.filter((r) => r.id !== item.id))}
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
    </div>
  );
});
