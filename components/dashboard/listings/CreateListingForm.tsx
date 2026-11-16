'use client';

import {
  createUserListingAction,
  updateUserListingAction,
  type UserListingFormState,
} from '@/app/actions/user-listings.actions';
import { ListingAmenitiesFields, type ListingAmenityGroup, type ListingRentalConditions, type ListingSpecialAmenity } from '@/components/dashboard/listings/ListingAmenitiesFields';
import { ListingAvailableFromField } from '@/components/dashboard/listings/ListingAvailableFromField';
import { ListingLocationFields } from '@/components/dashboard/listings/ListingLocationFields';
import { ListingMoneyInput } from '@/components/dashboard/listings/ListingMoneyInput';
import {
  ListingMediaFields,
  type ListingMediaHandle,
} from '@/components/dashboard/listings/ListingMediaFields';
import { ListingBrowseCardPreview } from '@/components/listings/ListingBrowseCardPreview';
import { ListingZonesManager } from '@/components/dashboard/listings/ListingZonesManager';
import { ListingDescriptionEditor } from '@/components/dashboard/listings/ListingDescriptionEditor';
import { ListingContentAssistant } from '@/components/dashboard/listings/ListingContentAssistant';
import {
  updateZoneSettingsAction,
  type ListingZonesState,
} from '@/app/actions/listing-zones.actions';
import { NotificationBanner, ToastNotification } from '@/components/ui/NotificationToast';
import { TurnstileWidget, type TurnstileHandle } from '@/components/security/TurnstileWidget';
import { TURNSTILE_ACTION_POST_LISTING, TURNSTILE_FIELD, TURNSTILE_SITE_KEY } from '@/lib/turnstile';
import {
  parseAddressParts,
  posterTypeLabel,
  ROOM_TYPE_OPTIONS,
  shouldShowBedrooms,
  type UserListing,
} from '@/lib/user-listings';
import {
  isSelectablePosterRole,
  SELECTABLE_POSTER_ROLE_OPTIONS,
} from '@/lib/poster-role';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, useTransition } from 'react';

const INITIAL: UserListingFormState = { error: null, message: null, listingId: null };

const inputClass =
  'h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-100';
const labelClass = 'block space-y-1.5 text-sm';
const legendClass = 'mb-2 text-xs font-bold uppercase tracking-wide text-slate-500';
const fieldsetClass = 'grid gap-3 sm:grid-cols-2';

/** Id bước "Khu & phòng" — chỉ có khi tin là cơ sở nhiều khu; đứng ngay sau bước 1 */
const ZONES_STEP = 4;

const STEP_TITLES: Record<number, string> = {
  1: 'Thông tin phòng',
  [ZONES_STEP]: 'Khu & phòng',
  2: 'Địa chỉ',
  3: 'Ảnh & đăng tin',
};

/** Thứ tự bước: phòng lẻ 1 → 2 → 3; cơ sở nhiều khu 1 → Khu & phòng → 2 → 3 */
function stepOrder(multiZone: boolean): number[] {
  return multiZone ? [1, ZONES_STEP, 2, 3] : [1, 2, 3];
}

/** Chủ nhà / môi giới mới dùng được cơ sở nhiều khu */
function canUseMultiZone(posterRole?: string | null) {
  return posterRole === 'chu_nha' || posterRole === 'moi_gioi';
}

function StepIndicator({
  step,
  order,
  onSelect,
  allowJump = false,
}: {
  step: number;
  order: number[];
  onSelect: (next: number) => void;
  /** Chỉ cho phép click nhảy bước khi chỉnh sửa tin */
  allowJump?: boolean;
}) {
  const currentIndex = Math.max(0, order.indexOf(step));
  return (
    <ol className="flex flex-wrap gap-2">
      {order.map((id, index) => {
        const item = { id, title: STEP_TITLES[id], index: index + 1 };
        const active = item.id === step;
        const done = index < currentIndex;
        const className = [
          'inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm',
          active
            ? 'border-teal-600 bg-teal-50 font-semibold text-teal-900'
            : done
              ? 'border-emerald-200 bg-emerald-50 font-medium text-emerald-800'
              : 'border-slate-200 bg-slate-50 font-medium text-slate-500',
          allowJump && !active ? 'cursor-pointer transition hover:border-slate-400' : '',
          allowJump && done && !active ? 'hover:border-emerald-400' : '',
          !allowJump ? 'cursor-default' : '',
        ].join(' ');

        const badge = (
          <span
            className={[
              'flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold',
              active
                ? 'bg-teal-700 text-white'
                : done
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-200 text-slate-600',
            ].join(' ')}
          >
            {item.index}
          </span>
        );

        return (
          <li key={item.id}>
            {allowJump ? (
              <button
                type="button"
                onClick={() => onSelect(item.id)}
                aria-current={active ? 'step' : undefined}
                className={className}
              >
                {badge}
                {item.title}
              </button>
            ) : (
              <span aria-current={active ? 'step' : undefined} className={className}>
                {badge}
                {item.title}
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function validateStepPanel(panel: HTMLElement | null): string | null {
  if (!panel) return 'Không tìm thấy bước hiện tại.';
  const fields = panel.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(
    'input, select, textarea',
  );
  for (const field of fields) {
    if (field.disabled || field.type === 'hidden') continue;
    if (!field.checkValidity()) {
      field.reportValidity();
      return field.validationMessage || 'Vui lòng điền đủ thông tin bắt buộc ở bước này.';
    }
  }
  return null;
}

function resolveLocationInitial(listing?: UserListing) {
  if (!listing) return undefined;
  const parsed = parseAddressParts(listing.address || '');
  const street = listing.street || parsed.street;
  const houseNumber = listing.houseNumber || parsed.houseNumber;
  return {
    wardName: listing.ward,
    street: street || '',
    houseNumber,
    roadNameId: listing.roadNameId,
    lat: listing.lat,
    lng: listing.lng,
  };
}

export function CreateListingForm({
  defaultContactName,
  defaultContactPhone,
  initialListing,
  amenityGroups,
  specialAmenities,
  rentalConditions,
  roomTypeOptions,
  needsPosterRoleSelection = false,
  lockedPosterRole = null,
}: {
  defaultContactName?: string;
  defaultContactPhone?: string;
  initialListing?: UserListing;
  amenityGroups?: ListingAmenityGroup[];
  specialAmenities?: ListingSpecialAmenity[];
  rentalConditions?: ListingRentalConditions;
  roomTypeOptions?: string[];
  /** true = hiện dropdown chọn vai trò (account còn là Khách) */
  needsPosterRoleSelection?: boolean;
  /** Vai trò đã khóa trên account — gửi hidden khi không hiện dropdown */
  lockedPosterRole?: string | null;
}) {
  const roomTypesBase =
    roomTypeOptions && roomTypeOptions.length > 0
      ? roomTypeOptions
      : [...ROOM_TYPE_OPTIONS];
  const roomTypes =
    initialListing?.roomType && !roomTypesBase.includes(initialListing.roomType)
      ? [...roomTypesBase, initialListing.roomType]
      : roomTypesBase;
  const defaultRoomType =
    initialListing?.roomType && roomTypes.includes(initialListing.roomType)
      ? initialListing.roomType
      : roomTypes[0] || 'Phòng đơn';
  const isEdit = Boolean(initialListing?.id);
  const router = useRouter();
  const mediaRef = useRef<ListingMediaHandle>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const step1Ref = useRef<HTMLDivElement>(null);
  const step2Ref = useRef<HTMLDivElement>(null);
  const step3Ref = useRef<HTMLDivElement>(null);
  const zonesStepRef = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(1);
  const [previewImages, setPreviewImages] = useState<string[]>([]);
  const [previewMeta, setPreviewMeta] = useState({
    title: '',
    price: 0,
    area: 0,
    roomType: 'Phòng đơn',
    posterType: '',
  });
  const [draftId, setDraftId] = useState<string | null>(initialListing?.id ?? null);
  // Cơ sở nhiều khu (A, B, C...) — chọn ở bước 1, quản lý khu / phòng ở bước "Khu & phòng"
  const [posterRole, setPosterRole] = useState<string>(
    lockedPosterRole || initialListing?.posterType || '',
  );
  const [multiZone, setMultiZone] = useState<boolean>(initialListing?.isMultiZone === true);
  const [zoneCount, setZoneCount] = useState<number | null>(
    initialListing?.isMultiZone ? (initialListing.zones?.length ?? null) : null,
  );
  const [roomType, setRoomType] = useState<string>(defaultRoomType);
  const showBedrooms = shouldShowBedrooms({ roomType, isMultiZone: multiZone });
  const order = stepOrder(multiZone);
  const stepIndex = Math.max(0, order.indexOf(step));
  const onZonesState = useCallback((s: ListingZonesState) => setZoneCount(s.zones.length), []);
  const [state, setState] = useState<UserListingFormState>(INITIAL);
  /** Cloudflare Turnstile — bắt buộc khi gửi tin đi duyệt (không áp dụng lưu nháp) */
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const turnstileRef = useRef<TurnstileHandle>(null);
  const [pending, startTransition] = useTransition();
  const locationInitial = resolveLocationInitial(initialListing);

  const maxStepRef = useRef(1);
  const draftIdRef = useRef<string | null>(initialListing?.id ?? null);
  const skipLeaveSaveRef = useRef(false);
  const autosaveLockRef = useRef(false);
  /** Chỉ tự lưu nháp khi đăng tin mới (hoặc đang sửa tin nháp). */
  const allowDraftAutosave =
    !isEdit || initialListing?.status === 'draft';

  useEffect(() => {
    draftIdRef.current = draftId;
  }, [draftId]);

  const syncPreviewMeta = useCallback(() => {
    const form = formRef.current;
    if (!form) return;
    const title = String(
      (form.elements.namedItem('title') as HTMLInputElement | null)?.value || '',
    );
    const price = Number((form.elements.namedItem('price') as HTMLInputElement | null)?.value) || 0;
    const area = Number((form.elements.namedItem('area') as HTMLInputElement | null)?.value) || 0;
    const roomType = String(
      (form.elements.namedItem('roomType') as HTMLSelectElement | null)?.value || 'Phòng đơn',
    );
    const posterType = String(
      (form.elements.namedItem('posterType') as HTMLInputElement | HTMLSelectElement | null)
        ?.value || lockedPosterRole || initialListing?.posterType || '',
    );
    setPreviewMeta({ title, price, area, roomType, posterType });
  }, [initialListing?.posterType, lockedPosterRole]);

  useEffect(() => {
    if (step !== 3) return;
    syncPreviewMeta();
    const form = formRef.current;
    if (!form) return;
    const onInput = () => syncPreviewMeta();
    form.addEventListener('input', onInput);
    form.addEventListener('change', onInput);
    return () => {
      form.removeEventListener('input', onInput);
      form.removeEventListener('change', onInput);
    };
  }, [step, syncPreviewMeta]);

  useEffect(() => {
    if (step === 3) syncPreviewMeta();
  }, [previewImages, step, syncPreviewMeta]);

  const persistDraft = useCallback(
    async (opts?: { silent?: boolean; reportErrors?: boolean }) => {
      if (!allowDraftAutosave || skipLeaveSaveRef.current) return null;
      const reportError = !opts?.silent || opts?.reportErrors === true;
      if (maxStepRef.current < 2) return null;
      const form = formRef.current;
      if (!form || autosaveLockRef.current) return null;

      const formData = new FormData(form);
      formData.set('status', 'draft');

      if (needsPosterRoleSelection) {
        const posterType = String(formData.get('posterType') || '').trim();
        if (!isSelectablePosterRole(posterType)) {
          if (reportError) {
            setState({
              error: 'Vui lòng chọn vai trò người đăng trước khi lưu nháp.',
              message: null,
              listingId: null,
            });
          }
          return null;
        }
      }

      const id = draftIdRef.current;
      if (id) formData.set('id', id);

      const mediaResult = mediaRef.current?.appendToFormData(formData, { allowEmpty: true });
      if (mediaResult?.error) {
        if (reportError) {
          setState({ error: mediaResult.error, message: null, listingId: null });
        }
        return null;
      }

      autosaveLockRef.current = true;
      try {
        const next = id
          ? await updateUserListingAction(INITIAL, formData)
          : await createUserListingAction(INITIAL, formData);
        if (next.listingId) {
          draftIdRef.current = next.listingId;
          setDraftId(next.listingId);
        }
        if (next.savedImageUrls?.length) {
          mediaRef.current?.applySavedUrls(next.savedImageUrls);
        }
        if (!opts?.silent) {
          setState(next);
        } else if (reportError && next.error) {
          setState(next);
        }
        return next;
      } finally {
        autosaveLockRef.current = false;
      }
    },
    [allowDraftAutosave, needsPosterRoleSelection],
  );

  useEffect(() => {
    maxStepRef.current = Math.max(maxStepRef.current, step);
    if (!allowDraftAutosave || step < 2) return;
    // Bước "Khu & phòng" cần id nháp để gọi API khu — tạo nháp thất bại thì phải báo cho người dùng
    void persistDraft({
      silent: true,
      reportErrors: step === ZONES_STEP && !draftIdRef.current,
    });
  }, [step, allowDraftAutosave, persistDraft]);

  useEffect(() => {
    if (!allowDraftAutosave) return;

    const onPageHide = () => {
      if (maxStepRef.current >= 2 && !skipLeaveSaveRef.current) {
        void persistDraft({ silent: true });
      }
    };
    window.addEventListener('pagehide', onPageHide);

    return () => {
      window.removeEventListener('pagehide', onPageHide);
      if (maxStepRef.current >= 2 && !skipLeaveSaveRef.current) {
        void persistDraft({ silent: true });
      }
    };
  }, [allowDraftAutosave, persistDraft]);

  const currentStepPanel = () =>
    step === 1
      ? step1Ref.current
      : step === ZONES_STEP
        ? zonesStepRef.current
        : step === 2
          ? step2Ref.current
          : step3Ref.current;

  const goNext = () => {
    const error = validateStepPanel(currentStepPanel());
    if (error) {
      setState({ error, message: null, listingId: null });
      return;
    }
    setState(INITIAL);
    setStep(order[Math.min(order.length - 1, stepIndex + 1)]);
  };

  const goBack = () => {
    setState(INITIAL);
    setStep(order[Math.max(0, stepIndex - 1)]);
  };

  const goToStep = (next: number) => {
    if (next === step || !order.includes(next)) return;
    setState(INITIAL);
    setStep(next);
  };

  const changeMultiZone = (next: boolean) => {
    if (next === multiZone) return;
    if (!next && (zoneCount ?? 0) > 0) {
      const ok = window.confirm(
        'Chuyển về phòng lẻ sẽ ẩn các khu đã tạo (khu & phòng vẫn được giữ, bật lại để dùng tiếp). Tiếp tục?',
      );
      if (!ok) return;
    }
    setMultiZone(next);
    const id = draftIdRef.current || initialListing?.id;
    if (!next && id) void updateZoneSettingsAction(id, { isMultiZone: false });
  };

  const saveListing = (opts: { status: 'draft' | 'pending'; stay?: boolean }) => {
    const form = formRef.current;
    if (!form) return;

    const isDraftSave = opts.status === 'draft';
    if (!isDraftSave) {
      const stepError = validateStepPanel(currentStepPanel());
      if (stepError) {
        setState({ error: stepError, message: null, listingId: null });
        return;
      }
    }

    if (!isDraftSave && multiZone && !zoneCount) {
      setState({
        error: 'Cơ sở nhiều khu cần ít nhất 1 khu — thêm khu ở bước "Khu & phòng".',
        message: null,
        listingId: null,
      });
      setStep(ZONES_STEP);
      return;
    }

    if (!isDraftSave && !turnstileToken) {
      setState({
        error: 'Vui lòng hoàn tất xác minh “Tôi không phải robot” trước khi gửi tin.',
        message: null,
        listingId: null,
      });
      return;
    }

    const formData = new FormData(form);
    formData.set('status', opts.status);
    if (!isDraftSave && turnstileToken) formData.set(TURNSTILE_FIELD, turnstileToken);

    if (needsPosterRoleSelection) {
      const posterType = String(formData.get('posterType') || '').trim();
      if (!isSelectablePosterRole(posterType)) {
        setState({
          error: 'Vui lòng chọn vai trò người đăng: Chủ nhà, Môi giới hoặc Đang thuê.',
          message: null,
          listingId: null,
        });
        setStep(1);
        return;
      }
    }

    const id = draftIdRef.current || initialListing?.id;
    if (id) formData.set('id', id);

    if (!mediaRef.current) {
      setState({
        error: 'Không đọc được danh sách ảnh — tải lại trang và thử lại.',
        message: null,
        listingId: null,
      });
      return;
    }
    const mediaResult = mediaRef.current.appendToFormData(formData, {
      allowEmpty: isDraftSave,
    });
    if (mediaResult.error) {
      setState({ error: mediaResult.error, message: null, listingId: null });
      return;
    }

    const stay = opts.stay ?? isEdit;
    const updating = Boolean(id);

    if (autosaveLockRef.current) {
      setState({
        error: 'Đang lưu tin — vui lòng đợi giây lát rồi thử lại.',
        message: null,
        listingId: null,
      });
      return;
    }

    autosaveLockRef.current = true;
    startTransition(async () => {
      try {
        const next = updating
          ? await updateUserListingAction(INITIAL, formData)
          : await createUserListingAction(INITIAL, formData);
        setState(next);
        if (!next.listingId || !next.message) return;
        draftIdRef.current = next.listingId;
        setDraftId(next.listingId);
        if (next.savedImageUrls?.length) {
          mediaRef.current?.applySavedUrls(next.savedImageUrls);
        }
        if (opts.status !== 'draft') {
          skipLeaveSaveRef.current = true;
        }
        if (stay) {
          router.refresh();
          return;
        }
        skipLeaveSaveRef.current = true;
        router.push(`/dashboard/tin-dang/${next.listingId}`);
      } finally {
        autosaveLockRef.current = false;
        // Token Turnstile chỉ dùng 1 lần → lấy token mới cho lần gửi sau
        if (!isDraftSave) turnstileRef.current?.reset();
      }
    });
  };

  /** Không dùng type=submit — tránh click "Tiếp tục" bị ăn thành "Cập nhật tin" khi đổi bước 2→3. */
  const onSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (step !== 3) goNext();
  };

  const btnGhost =
    'rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60';
  const btnPrimary =
    'rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60';

  const initialImages =
    initialListing?.imageItems && initialListing.imageItems.length > 0
      ? initialListing.imageItems
      : (initialListing?.images || []).map((url, priority) => ({ url, priority }));

  const listingIdForForm = draftId || initialListing?.id;

  /** Nội dung AI đã chấp nhận → điền lại ô tiêu đề / mô tả của form (input không kiểm soát) */
  /**
   * Trợ lý AI đọc dữ liệu từ tin ĐÃ LƯU (không phải form) → lưu nháp trước rồi trả id tin.
   * - Chờ lượt tự lưu đang chạy (đổi bước) xong, tránh bỏ qua lần lưu.
   * - Lưu lỗi → trả error, không gọi AI.
   * - Đang sửa tin không phải nháp: không tự lưu (lưu sẽ gửi duyệt lại) → AI dùng dữ liệu đã lưu.
   */
  const ensureSavedForAi = useCallback(async (): Promise<{ listingId: string } | { error: string }> => {
    for (let i = 0; i < 60 && autosaveLockRef.current; i += 1) {
      await new Promise((resolve) => window.setTimeout(resolve, 150));
    }
    if (autosaveLockRef.current) return { error: 'Đang lưu tin — vui lòng thử lại sau giây lát.' };

    if (allowDraftAutosave) {
      maxStepRef.current = Math.max(maxStepRef.current, 2);
      const saved = await persistDraft({ silent: true });
      if (saved?.error) return { error: `Chưa lưu được nháp: ${saved.error}` };
      if (!saved && !draftIdRef.current) {
        return { error: 'Chưa lưu được nháp tin — kiểm tra lại thông tin bước 1 rồi thử lại.' };
      }
    }
    const id = draftIdRef.current || initialListing?.id;
    return id ? { listingId: id } : { error: 'Chưa có tin để tạo nội dung — hãy lưu nháp trước.' };
  }, [allowDraftAutosave, initialListing?.id, persistDraft]);

  const applyGeneratedContent = ({ title, description }: { title: string; description: string }) => {
    const form = formRef.current;
    if (!form) return;
    for (const [name, value] of [
      ['title', title],
      ['description', description],
    ] as const) {
      const el = form.elements.namedItem(name) as HTMLInputElement | HTMLTextAreaElement | null;
      if (!el) continue;
      el.value = value;
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }
    syncPreviewMeta();
  };

  return (
    <form
      ref={formRef}
      onSubmit={onSubmit}
      noValidate
      className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:p-6"
    >
      {listingIdForForm ? <input type="hidden" name="id" value={listingIdForForm} /> : null}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            {isEdit ? 'Chỉnh sửa tin đăng' : 'Đăng tin phòng trọ'}
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            {isEdit
              ? 'Cập nhật thông tin — tin sẽ được gửi lại chờ duyệt (trừ khi lưu nháp).'
              : `${order.length} bước · từ bước 2 trở đi, thoát trang sẽ tự lưu nháp`}
          </p>
        </div>
        <StepIndicator step={step} order={order} onSelect={goToStep} allowJump={isEdit} />
      </div>

      <div ref={step1Ref} className={step === 1 ? 'space-y-5' : 'hidden'}>
        {multiZone ? <input type="hidden" name="isMultiZone" value="1" /> : null}
        <fieldset className="space-y-2">
          <legend className={legendClass}>Hình thức tin</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {(
              [
                [false, 'Phòng lẻ', 'Một phòng / một căn — nhập giá, diện tích ngay bên dưới.'],
                [
                  true,
                  'Cơ sở nhiều khu (A, B, C…)',
                  'Một điểm, nhiều khu — mỗi khu có giá / loại / ảnh riêng, quản lý phòng trống & có người ở.',
                ],
              ] as const
            ).map(([value, title, hint]) => {
              const disabled = value && !canUseMultiZone(posterRole);
              return (
                <label
                  key={String(value)}
                  className={`flex gap-2.5 rounded-lg border p-3 text-sm ${
                    multiZone === value ? 'border-teal-600 bg-teal-50' : 'border-slate-200 bg-white'
                  } ${disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}
                >
                  <input
                    type="radio"
                    name="listingForm"
                    className="mt-0.5 accent-teal-700"
                    checked={multiZone === value}
                    disabled={disabled}
                    onChange={() => changeMultiZone(value)}
                  />
                  <span>
                    <span className="block font-semibold text-slate-800">{title}</span>
                    <span className="block text-xs text-slate-500">
                      {disabled ? 'Chỉ dành cho người đăng là Chủ nhà hoặc Môi giới.' : hint}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
        <fieldset className={fieldsetClass}>
          <legend className={`${legendClass} sm:col-span-2`}>Thông tin cơ bản</legend>
          <label className={`${labelClass} sm:col-span-2`}>
            <span className="font-medium text-slate-700">Tiêu đề *</span>
            <input
              name="title"
              required={step === 1}
              maxLength={160}
              defaultValue={initialListing?.title || ''}
              placeholder="VD: Phòng trọ gần ĐH Cần Thơ"
              className={inputClass}
            />
          </label>
          {multiZone ? (
            <p className="rounded-lg border border-teal-100 bg-teal-50 px-3 py-2 text-sm text-teal-900 sm:col-span-2">
              Giá, diện tích và loại phòng nhập theo <b>từng khu</b> ở bước tiếp theo. Giá hiển thị của tin tự
              lấy theo khu còn phòng trống rẻ nhất.
            </p>
          ) : null}
          <label className={`${labelClass} ${multiZone ? 'hidden' : ''}`}>
            <span className="font-medium text-slate-700">Giá thuê / tháng (đ) *</span>
            <ListingMoneyInput
              name="price"
              min={1}
              required={step === 1 && !multiZone}
              disabled={multiZone}
              defaultValue={initialListing?.price ?? ''}
              placeholder="2.200.000"
              className={`${inputClass} tabular-nums`}
            />
          </label>
          <label className={`${labelClass} ${multiZone ? 'hidden' : ''}`}>
            <span className="font-medium text-slate-700">Diện tích (m²) *</span>
            <input
              name="area"
              type="number"
              min={1}
              step={1}
              required={step === 1 && !multiZone}
              disabled={multiZone}
              defaultValue={initialListing?.area ?? ''}
              placeholder="22"
              className={inputClass}
            />
          </label>
          <label className={`${labelClass} ${multiZone ? 'hidden' : ''}`}>
            <span className="font-medium text-slate-700">Loại phòng</span>
            <select
              name="roomType"
              disabled={multiZone}
              defaultValue={defaultRoomType}
              onChange={(e) => setRoomType(e.target.value)}
              className={inputClass}
            >
              {roomTypes.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>
          {needsPosterRoleSelection ? (
            <label className={labelClass}>
              <span className="font-medium text-slate-700">Người đăng *</span>
              <select
                name="posterType"
                required={step === 1}
                onChange={(e) => {
                  setPosterRole(e.target.value);
                  if (!canUseMultiZone(e.target.value)) changeMultiZone(false);
                }}
                defaultValue={
                  isSelectablePosterRole(initialListing?.posterType)
                    ? initialListing!.posterType
                    : ''
                }
                className={inputClass}
              >
                <option value="" disabled>
                  Chọn vai trò…
                </option>
                {SELECTABLE_POSTER_ROLE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <span className="text-[11px] text-slate-500">
                Chỉ chọn một lần — gắn với tài khoản của bạn
              </span>
            </label>
          ) : isSelectablePosterRole(lockedPosterRole) ? (
            <input type="hidden" name="posterType" value={lockedPosterRole} />
          ) : isSelectablePosterRole(initialListing?.posterType) ? (
            <input type="hidden" name="posterType" value={initialListing!.posterType} />
          ) : null}
        </fieldset>

        <fieldset className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <legend className={`${legendClass} sm:col-span-2 lg:col-span-4`}>Chi phí đi kèm</legend>
          <label className={labelClass}>
            <span className="font-medium text-slate-700">Đặt cọc</span>
            <ListingMoneyInput
              name="deposit"
              min={0}
              defaultValue={initialListing?.deposit ?? 0}
              className={`${inputClass} tabular-nums`}
            />
          </label>
          <label className={labelClass}>
            <span className="font-medium text-slate-700">Điện (đ/kWh)</span>
            <ListingMoneyInput
              name="electricPrice"
              min={0}
              defaultValue={initialListing?.electricPrice ?? 3500}
              className={`${inputClass} tabular-nums`}
            />
          </label>
          <label className={labelClass}>
            <span className="font-medium text-slate-700">Nước (đ/m³)</span>
            <ListingMoneyInput
              name="waterPrice"
              min={0}
              defaultValue={initialListing?.waterPrice ?? 20000}
              className={`${inputClass} tabular-nums`}
            />
          </label>
          <label className={labelClass}>
            <span className="font-medium text-slate-700">Phí DV / tháng</span>
            <ListingMoneyInput
              name="serviceFee"
              min={0}
              defaultValue={initialListing?.serviceFee ?? 0}
              className={`${inputClass} tabular-nums`}
            />
          </label>
        </fieldset>

        <fieldset className={`grid gap-3 ${showBedrooms ? 'sm:grid-cols-4' : 'sm:grid-cols-3'}`}>
          <legend className={`${legendClass} sm:col-span-full`}>Chi tiết phòng</legend>
          {showBedrooms ? (
            <label className={labelClass}>
              <span className="font-medium text-slate-700">Phòng ngủ</span>
              <input
                name="bedrooms"
                type="number"
                min={0}
                defaultValue={initialListing?.bedrooms ?? 1}
                className={inputClass}
              />
            </label>
          ) : null}
          <label className={labelClass}>
            <span className="font-medium text-slate-700">WC</span>
            <input
              name="bathrooms"
              type="number"
              min={0}
              defaultValue={initialListing?.bathrooms ?? 1}
              className={inputClass}
            />
          </label>
          <label className={labelClass}>
            <span className="font-medium text-slate-700">Tầng</span>
            <input
              name="floor"
              placeholder="Tầng 2"
              defaultValue={initialListing?.floor || ''}
              className={inputClass}
            />
          </label>
          <ListingAvailableFromField compact initialAvailableFrom={initialListing?.availableFrom} />
        </fieldset>

        <ListingAmenitiesFields
          compact
          defaultSelected={initialListing?.amenities || []}
          groups={amenityGroups}
          specials={specialAmenities}
          rental={rentalConditions}
        />
      </div>

      <div
        ref={zonesStepRef}
        className={step === ZONES_STEP ? 'space-y-4' : 'hidden'}
        onKeyDown={(event) => {
          // Enter trong ô nhập của khu / phòng → không submit form tin (tránh nhảy sang bước Địa chỉ)
          const target = event.target as HTMLElement;
          if (event.key === 'Enter' && target.tagName === 'INPUT') event.preventDefault();
        }}
      >
        {multiZone ? (
          listingIdForForm ? (
            <ListingZonesManager
              listingId={listingIdForForm}
              listingImages={previewImages.filter((url) => /^https?:\/\//.test(url) || url.startsWith('/'))}
              posterTypeLabel={posterTypeLabel(posterRole || 'chu_nha')}
              embedded
              onStateChange={onZonesState}
            />
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-600">
              <p>Đang tạo bản nháp để quản lý khu &amp; phòng…</p>
              <button
                type="button"
                className={`${btnGhost} mt-3`}
                disabled={pending}
                onClick={() => void persistDraft()}
              >
                Thử lại
              </button>
            </div>
          )
        ) : null}
      </div>

      <div ref={step2Ref} className={step === 2 ? 'space-y-5' : 'hidden'}>
        <ListingLocationFields active={step === 2} compact initial={locationInitial} />
      </div>

      <div ref={step3Ref} className={step === 3 ? 'space-y-5' : 'hidden'}>
        <fieldset className={fieldsetClass}>
          <legend className={`${legendClass} sm:col-span-2`}>Mô tả · ảnh · review</legend>
          <div className={`${labelClass} sm:col-span-2`}>
            <ListingDescriptionEditor
              name="description"
              defaultValue={initialListing?.descriptionRich ?? initialListing?.description ?? ''}
              placeholder="Mô tả phòng, giờ giấc, ưu tiên người thuê…"
            />
          </div>
          <div className="sm:col-span-2">
            <ListingContentAssistant
              compact
              listingId={listingIdForForm}
              // Lưu nháp (tạo tin nếu chưa có) để AI dùng dữ liệu mới nhất của form
              ensureListingId={ensureSavedForAi}
              onAccepted={applyGeneratedContent}
              note={
                allowDraftAutosave
                  ? null
                  : 'AI dùng dữ liệu ĐÃ LƯU của tin — nếu vừa sửa giá, loại phòng hoặc địa chỉ, bấm "Cập nhật tin" trước.'
              }
            />
          </div>
          <ListingMediaFields
            ref={mediaRef}
            key={initialListing ? `listing-media-${initialListing.id}` : 'new-listing-media'}
            initialImages={initialImages}
            initialReviews={initialListing?.reviewLinks || []}
            onPreviewChange={setPreviewImages}
          />
        </fieldset>

        <fieldset className="space-y-3">
          <legend className={legendClass}>Xem trước thẻ tin đăng</legend>
          <p className="text-sm text-slate-500">
            Cách hiển thị ảnh trên trang{' '}
            <span className="font-medium text-slate-700">Tin đăng</span> — cập nhật theo thứ tự ảnh
            bạn chọn ở trên.
          </p>
          <ListingBrowseCardPreview
            title={previewMeta.title}
            price={previewMeta.price}
            area={previewMeta.area}
            roomType={previewMeta.roomType}
            images={previewImages}
            posterType={previewMeta.posterType}
          />
        </fieldset>

        <fieldset className={fieldsetClass}>
          <legend className={`${legendClass} sm:col-span-2`}>Liên hệ</legend>
          <label className={labelClass}>
            <span className="font-medium text-slate-700">Tên liên hệ</span>
            <input
              name="contactName"
              defaultValue={initialListing?.contactName || defaultContactName || ''}
              className={inputClass}
            />
          </label>
          <label className={labelClass}>
            <span className="font-medium text-slate-700">Số điện thoại</span>
            <input
              name="contactPhone"
              defaultValue={initialListing?.contactPhone || defaultContactPhone || ''}
              className={inputClass}
            />
          </label>
        </fieldset>
      </div>

      {/* Chống bot: hiện ở bước cuối (đăng mới) hoặc mọi bước khi sửa tin (có nút Cập nhật) */}
      {step === 3 || isEdit ? (
        <div className="flex flex-col gap-1.5 border-t border-slate-100 pt-4">
          <p className="text-xs font-medium text-slate-500">Xác minh chống spam trước khi gửi tin</p>
          <TurnstileWidget
            ref={turnstileRef}
            siteKey={TURNSTILE_SITE_KEY}
            action={TURNSTILE_ACTION_POST_LISTING}
            onToken={setTurnstileToken}
            className="w-full max-w-sm"
          />
        </div>
      ) : null}

      <NotificationBanner message={state.error} tone="error" />
      <ToastNotification message={state.message} tone="success" title="Tin đăng" />

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <div>
          {step > 1 ? (
            <button type="button" onClick={goBack} disabled={pending} className={btnGhost}>
              ← Quay lại
            </button>
          ) : (
            <span className="text-xs text-slate-500">
              Bước {stepIndex + 1}/{order.length}
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {step !== 3 ? (
            <>
              {isEdit ? (
                <button
                  type="button"
                  onClick={() => saveListing({ status: 'pending', stay: true })}
                  disabled={pending || !turnstileToken}
                  title={!turnstileToken ? 'Hoàn tất xác minh chống spam bên trên' : undefined}
                  className={btnGhost}
                >
                  {pending ? 'Đang lưu…' : 'Cập nhật'}
                </button>
              ) : null}
              <button type="button" onClick={goNext} disabled={pending} className={btnPrimary}>
                Tiếp tục →
              </button>
            </>
          ) : (
            <>
              {isEdit && listingIdForForm ? (
                <a
                  href={`/dashboard/tin-dang/${listingIdForForm}`}
                  className={`${btnGhost} inline-flex items-center`}
                >
                  Xem chi tiết
                </a>
              ) : null}
              <button
                type="button"
                disabled={pending}
                onClick={() => saveListing({ status: 'draft', stay: true })}
                className={btnGhost}
              >
                Lưu nháp
              </button>
              <button
                type="button"
                disabled={pending || !turnstileToken}
                title={!turnstileToken ? 'Hoàn tất xác minh chống spam bên trên' : undefined}
                onClick={() => saveListing({ status: 'pending', stay: isEdit })}
                className={btnPrimary}
              >
                {pending ? 'Đang lưu…' : isEdit ? 'Cập nhật tin' : 'Gửi tin'}
              </button>
            </>
          )}
        </div>
      </div>
    </form>
  );
}
