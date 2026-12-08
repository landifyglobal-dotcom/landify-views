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
  ListingTextImportButton,
  type ParseListingText,
} from '@/components/dashboard/listings/ListingTextImportDialog';
import { parseListingText } from '@/lib/listing-text-parser';
import {
  describeImport,
  importToListingValues,
  snapshotStep1Values,
  type TextImportResult,
} from '@/lib/listing-text-import';
import {
  updateZoneSettingsAction,
  type ListingZonesState,
} from '@/app/actions/listing-zones.actions';
import { ToastNotification } from '@/components/ui/NotificationToast';
import { TurnstileWidget, type TurnstileHandle } from '@/components/security/TurnstileWidget';
import { TURNSTILE_ACTION_POST_LISTING, TURNSTILE_FIELD, TURNSTILE_SITE_KEY } from '@/lib/turnstile';
import {
  AMENITY_OPTIONS,
  parseAddressParts,
  posterTypeLabel,
  ROOM_TYPE_OPTIONS,
  shouldShowBedrooms,
  shouldShowUnitDetails,
  type UserListing,
} from '@/lib/user-listings';
import { isSelectablePosterRole } from '@/lib/poster-role';
import { ListingDepositField } from '@/components/dashboard/listings/ListingDepositField';
import { ListingAreaFields } from '@/components/dashboard/listings/ListingAreaFields';
import {
  FieldLabel,
  formBtnGhostCls,
  formBtnPrimaryCls,
  formCardCls,
  formFieldCls,
  formGridCls,
  formHintCls,
  formInputCls,
  formLegendCls,
  WithUnit,
} from '@/components/dashboard/listings/form-styles';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { RentalTermsFields } from '@/components/dashboard/listings/RentalTermsFields';
import { ListingQualityMeter } from '@/components/dashboard/listings/ListingQualityMeter';
import { ListingPrivacyField } from '@/components/dashboard/listings/ListingPrivacyField';
import { PolicyModalLink } from '@/components/policy/PolicyModalLink';

const INITIAL: UserListingFormState = { error: null, message: null, listingId: null };

const inputClass = formInputCls;
const labelClass = formFieldCls;
const legendClass = formLegendCls;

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
/**
 * Người đăng mặc định là KHÁCH LẺ (đang có nhu cầu, miễn phí 1 tin) — không hỏi vai trò trong form.
 * Chủ nhà / Môi giới chỉ có sau khi xác thực ở trang quản lý riêng (VERIFY_ROLE_PATH); backend gán theo tài khoản.
 */
const DEFAULT_POSTER_ROLE = 'khach';
/** Trang xác thực vai trò (chủ nhà / môi giới) */
const VERIFY_ROLE_PATH = '/dashboard/xac-thuc-moi-gioi';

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

type FormField = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/** Tên trường để ghi trong thông báo: nhãn (FieldLabel) → aria-label → placeholder */
function fieldLabelText(field: FormField): string {
  const label = field.closest('label');
  const labelEl = label?.querySelector('[data-field-label]') ?? label?.querySelector('span');
  const fromLabel = labelEl?.textContent?.replace(/\*/g, '').trim();
  return fromLabel || field.getAttribute('aria-label')?.trim() || field.getAttribute('placeholder')?.trim() || 'Trường này';
}

/** Thông báo lỗi tiếng Việt theo loại vi phạm (không phụ thuộc ngôn ngữ trình duyệt) */
function fieldErrorMessage(field: FormField): string {
  const name = fieldLabelText(field);
  const v = field.validity;
  const fmt = (raw: string | null) => (raw ? Number(raw).toLocaleString('vi-VN') : '');
  if (v.customError) return `${name}: ${field.validationMessage}`;
  if (v.valueMissing) return `Vui lòng nhập ${name.toLowerCase()}.`;
  if (v.rangeUnderflow) return `${name}: tối thiểu ${fmt(field.getAttribute('min'))}.`;
  if (v.rangeOverflow) return `${name}: tối đa ${fmt(field.getAttribute('max'))}.`;
  if (v.stepMismatch) return `${name}: giá trị không hợp lệ (bước ${fmt(field.getAttribute('step'))}).`;
  if (v.tooLong) return `${name}: quá dài (tối đa ${field.getAttribute('maxlength')} ký tự).`;
  if (v.badInput || v.typeMismatch || v.patternMismatch) return `${name}: định dạng không hợp lệ.`;
  return `${name}: ${field.validationMessage || 'giá trị không hợp lệ.'}`;
}

/** Đánh dấu ô lỗi (viền đỏ qua aria-invalid) cho tới khi người dùng sửa */
function markFieldInvalid(field: FormField) {
  field.setAttribute('aria-invalid', 'true');
  const clear = () => {
    field.removeAttribute('aria-invalid');
    field.removeEventListener('input', clear);
    field.removeEventListener('change', clear);
  };
  field.addEventListener('input', clear);
  field.addEventListener('change', clear);
}

/**
 * Kiểm tra các ô của bước hiện tại. Lỗi hiển thị qua Toast (không dùng bong bóng mặc định của trình duyệt):
 * trả thông báo kèm tên ô, đồng thời cuộn tới ô lỗi, focus và viền đỏ.
 */
function validateStepPanel(panel: HTMLElement | null): string | null {
  if (!panel) return 'Không tìm thấy bước hiện tại.';
  const fields = panel.querySelectorAll<FormField>('input, select, textarea');
  for (const field of fields) {
    if (field.disabled || field.type === 'hidden') continue;
    if (!field.checkValidity()) {
      markFieldInvalid(field);
      field.scrollIntoView({ behavior: 'smooth', block: 'center' });
      field.focus({ preventScroll: true });
      return fieldErrorMessage(field);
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
    roomCode: listing.roomCode,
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
  brokerLevel = 0,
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
  /** Cấp xác thực môi giới của hồ sơ: 0 chưa · 1 Môi giới xác minh · 2 Môi giới chuyên nghiệp (huy hiệu ở thẻ xem trước) */
  brokerLevel?: number;
}) {
  const initialRoomType = initialListing?.roomType;
  const roomTypes = useMemo(() => {
    const base = roomTypeOptions && roomTypeOptions.length > 0 ? roomTypeOptions : [...ROOM_TYPE_OPTIONS];
    return initialRoomType && !base.includes(initialRoomType) ? [...base, initialRoomType] : base;
  }, [roomTypeOptions, initialRoomType]);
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
  /** Thanh điểm chất lượng: video đã tải xong (ảnh đếm qua previewImages) */
  const [hasVideo, setHasVideo] = useState<boolean>(Boolean(initialListing?.videoUrl));
  /** Link YouTube / TikTok cũng tính là có video (quy ước listingHasVideo) */
  const [videoLinkCount, setVideoLinkCount] = useState<number>(initialListing?.reviewLinks?.length ?? 0);
  // Địa chỉ công khai theo mức ẩn vị trí (null / rỗng = chưa có hoặc mức 0 → dùng địa chỉ nhập)
  const [publicAddress, setPublicAddress] = useState('');
  const [previewMeta, setPreviewMeta] = useState({
    title: '',
    price: 0,
    area: 0,
    roomType: 'Phòng đơn',
    posterType: '',
    address: '',
    amenities: [] as string[],
    deposit: 0,
    depositMonths: null as number | null,
    electricPrice: 0,
    waterPrice: 0,
    serviceFee: 0,
  });
  const [draftId, setDraftId] = useState<string | null>(initialListing?.id ?? null);
  // Cơ sở nhiều khu (A, B, C...) — chọn ở bước 1, quản lý khu / phòng ở bước "Khu & phòng"
  // Vai trò hiệu lực: tài khoản đã xác thực (chủ nhà / môi giới / đang thuê) → theo tài khoản; còn lại → Khách lẻ
  const [posterRole] = useState<string>(() =>
    isSelectablePosterRole(lockedPosterRole) ? lockedPosterRole! : DEFAULT_POSTER_ROLE,
  );
  const [multiZone, setMultiZone] = useState<boolean>(initialListing?.isMultiZone === true);
  const [zoneCount, setZoneCount] = useState<number | null>(
    initialListing?.isMultiZone ? (initialListing.zones?.length ?? null) : null,
  );
  const [roomType, setRoomType] = useState<string>(defaultRoomType);
  /**
   * "Nhập từ văn bản": các ô bước 1 là ô không kiểm soát có state riêng → muốn điền từ ngoài phải dựng lại
   * (đổi `step1Key`) với giá trị khởi tạo mới. `prefill` = giá trị đang nhập + dữ liệu bóc tách từ bài dán; ô không có dữ liệu giữ nguyên.
   */
  const [prefill, setPrefill] = useState<Partial<UserListing> | null>(null);
  const [step1Key, setStep1Key] = useState(0);
  const [importNote, setImportNote] = useState<{ filled: number; warnings: string[]; address: string | null } | null>(
    null,
  );
  const s1: Partial<UserListing> | undefined = prefill ? { ...initialListing, ...prefill } : initialListing;
  const step1RoomType = s1?.roomType && roomTypes.includes(s1.roomType) ? s1.roomType : defaultRoomType;
  const showBedrooms = shouldShowBedrooms({ roomType, isMultiZone: multiZone });
  // WC / Tầng: chỉ Studio · Nguyên căn · Căn hộ mini (tin một căn)
  const showUnitDetails = shouldShowUnitDetails({ roomType, isMultiZone: multiZone });
  const order = stepOrder(multiZone);
  const stepIndex = Math.max(0, order.indexOf(step));
  const onZonesState = useCallback((s: ListingZonesState) => setZoneCount(s.zones.length), []);
  const [state, setState] = useState<UserListingFormState>(INITIAL);
  // Mỗi lần có lỗi → tăng key để Toast hiện lại kể cả khi lỗi trùng lần trước
  const [errorToastKey, setErrorToastKey] = useState(0);
  useEffect(() => {
    if (state.error) setErrorToastKey((k) => k + 1);
  }, [state]);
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
    const address = String((form.elements.namedItem('address') as HTMLInputElement | null)?.value || '');
    // Chi phí / tiện ích / cọc đọc như lúc lưu tin để thẻ xem trước khớp thẻ thật
    const v = snapshotStep1Values(form);
    setPreviewMeta({
      title,
      price,
      area,
      roomType,
      posterType,
      address,
      amenities: v.amenities ?? [],
      deposit: v.deposit ?? 0,
      depositMonths: v.depositMonths ?? null,
      electricPrice: v.electricPrice ?? 0,
      waterPrice: v.waterPrice ?? 0,
      serviceFee: v.serviceFee ?? 0,
    });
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
    [allowDraftAutosave],
  );

  useEffect(() => {
    maxStepRef.current = Math.max(maxStepRef.current, step);
    if (!allowDraftAutosave || step < 2) return;
    // Chỉ chuyển bước thì CHƯA tạo tin nháp mới (người dùng vẫn đang nhập — nháp sẽ được lưu khi rời trang
    // hoặc khi dùng trợ lý AI). Bắt buộc tạo ngay ở bước "Khu & phòng" vì API khu cần id tin; còn nháp
    // đã có sẵn thì cập nhật như cũ. Tạo nháp thất bại ở bước "Khu & phòng" thì phải báo cho người dùng.
    if (step !== ZONES_STEP && !draftIdRef.current) return;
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

  const btnGhost = formBtnGhostCls;
  const btnPrimary = formBtnPrimaryCls;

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

  /** Mọi nhãn tiện ích / điều kiện thuê form đang có — bóc tách chỉ chọn trong danh sách này */
  const amenityCatalog = useMemo(() => {
    const set = new Set<string>();
    const hasCatalog =
      (amenityGroups?.length ?? 0) > 0 || (specialAmenities?.length ?? 0) > 0 || (rentalConditions?.pairs.length ?? 0) > 0;
    if (!hasCatalog) return [...AMENITY_OPTIONS] as string[];
    for (const g of amenityGroups ?? []) for (const item of g.items) set.add(item);
    for (const sp of specialAmenities ?? []) set.add(sp.label);
    for (const pair of rentalConditions?.pairs ?? []) {
      set.add(pair.allow);
      set.add(pair.deny);
    }
    for (const pref of rentalConditions?.preferences ?? []) set.add(pref.label);
    return [...set];
  }, [amenityGroups, specialAmenities, rentalConditions]);

  const parseText = useCallback<ParseListingText>(
    (text) => parseListingText(text, { roomTypes, catalog: amenityCatalog }),
    [roomTypes, amenityCatalog],
  );

  /** Bóc tách xong → dựng lại các ô bước 1 với giá trị mới; mô tả (bước 3) điền qua ô ẩn của trình soạn thảo */
  const applyTextImport = useCallback(
    (result: TextImportResult) => {
      const form = formRef.current;
      if (!form) return;
      const current = snapshotStep1Values(form);
      const values = importToListingValues(result, current, { multiZone });
      const merged: Partial<UserListing> = { ...current, ...values };
      // Diện tích mới → kích thước cũ không còn khớp; diện tích phòng để form tự tính lại từ dài × rộng
      if (values.area != null || values.roomLength != null) {
        delete merged.roomArea;
        if (values.roomLength == null) {
          delete merged.roomLength;
          delete merged.roomWidth;
        }
      }
      setPrefill(merged);
      if (values.roomType) setRoomType(values.roomType);
      setStep1Key((k) => k + 1);
      if (result.description) {
        const el = form.elements.namedItem('description') as HTMLTextAreaElement | null;
        if (el) {
          el.value = result.description;
          el.dispatchEvent(new Event('input', { bubbles: true }));
        }
      }
      setImportNote({
        filled: describeImport(result, { multiZone }).length,
        warnings: result.warnings,
        address: result.address,
      });
    },
    [multiZone],
  );

  // Ô bước 1 vừa dựng lại → báo cho thanh điểm chất lượng / xem trước đọc lại form
  useEffect(() => {
    if (step1Key === 0) return;
    formRef.current?.dispatchEvent(new Event('input', { bubbles: true }));
    syncPreviewMeta();
  }, [step1Key, syncPreviewMeta]);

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
      className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5 shadow-sm sm:p-5"
    >
      {listingIdForForm ? <input type="hidden" name="id" value={listingIdForForm} /> : null}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[16px] font-bold text-slate-900">
            {isEdit ? 'Chỉnh sửa tin đăng' : 'Đăng tin phòng trọ'}
          </h2>
          <p className="mt-0.5 text-[12px] text-slate-500">
            {isEdit
              ? 'Cập nhật thông tin — tin sẽ được gửi lại chờ duyệt (trừ khi lưu nháp).'
              : `${order.length} bước · từ bước 2 trở đi, thoát trang sẽ tự lưu nháp`}
          </p>
        </div>
        <StepIndicator step={step} order={order} onSelect={goToStep} allowJump={isEdit} />
      </div>

      {/* Chấm điểm nháp theo nội dung đang nhập — gợi ý người đăng bổ sung cho tin đầy đủ hơn */}
      <ListingQualityMeter
        formRef={formRef}
        imageCount={previewImages.length}
        hasVideo={hasVideo}
        videoLinkCount={videoLinkCount}
        listingId={draftId}
        showSaved={isEdit}
        currentStep={step}
        canJumpTo={(target) => isEdit || order.indexOf(target) <= stepIndex}
        onJump={goToStep}
      />

      {step === 1 && allowDraftAutosave ? (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-teal-200 bg-teal-50/70 px-3.5 py-2.5">
            <p className="min-w-0 text-[13px] leading-5 text-teal-900">
              <b className="font-semibold">Đã có sẵn bài đăng?</b> Dán nội dung từ Facebook / Zalo, hệ thống tự nhận diện và điền form giúp bạn.
            </p>
            <ListingTextImportButton
              parse={parseText}
              onApply={applyTextImport}
              multiZone={multiZone}
            />
          </div>
          {importNote ? (
            <div role="status" className="space-y-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[13px] text-emerald-900">
              <div className="flex items-start justify-between gap-2">
                <p>
                  Đã điền <b>{importNote.filled}</b> mục từ bài đăng — hãy kiểm tra lại các ô bên dưới (đặc biệt giá,
                  diện tích, tiện ích) trước khi tiếp tục.
                </p>
                <button
                  type="button"
                  onClick={() => setImportNote(null)}
                  className="shrink-0 text-[12px] font-semibold text-emerald-700 hover:underline"
                >
                  Ẩn
                </button>
              </div>
              {importNote.address ? (
                <p>
                  Địa chỉ trong bài: <b>{importNote.address}</b> — chọn phường / đường tương ứng ở bước Địa chỉ.
                </p>
              ) : null}
              {importNote.warnings.map((w) => (
                <p key={w} className="text-amber-800">
                  ⚠ {w}
                </p>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      <div key={step1Key} ref={step1Ref} className={step === 1 ? 'space-y-3' : 'hidden'}>
        {multiZone ? <input type="hidden" name="isMultiZone" value="1" /> : null}
        <fieldset className={formCardCls}>
          <legend className="sr-only">Hình thức tin</legend>
          <p className={legendClass}>Hình thức tin</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {(
              [
                [false, 'Phòng lẻ', 'Một phòng / một căn — nhập giá, diện tích ngay bên dưới.'],
                [
                  true,
                  'Cơ sở nhiều khu (A, B, C…)',
                  'Một điểm, nhiều khu — mỗi khu có giá / loại / ảnh riêng, quản lý phòng trống.',
                ],
              ] as const
            ).map(([value, title, hint]) => {
              const disabled = value && !canUseMultiZone(posterRole);
              return (
                <label
                  key={String(value)}
                  className={`flex gap-2 rounded-lg border px-2.5 py-2 ${
                    multiZone === value ? 'border-teal-600 bg-teal-50' : 'border-slate-200 bg-white hover:border-slate-300'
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
                  <span className="min-w-0">
                    <span className="block text-[13px] font-semibold text-slate-800">{title}</span>
                    <span className={formHintCls}>
                      {disabled ? (
                        <>
                          Dành cho Chủ nhà / Môi giới đã xác thực —{' '}
                          <a href={VERIFY_ROLE_PATH} className="font-semibold text-teal-700 underline">
                            xác thực tại đây
                          </a>
                          .
                        </>
                      ) : (
                        hint
                      )}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <fieldset className={formCardCls}>
          <legend className="sr-only">Thông tin cơ bản &amp; chi tiết phòng</legend>
          <p className={legendClass}>Thông tin cơ bản</p>
          {/* Tiêu đề → Kích thước & diện tích → Giá · Loại phòng · (Phòng ngủ · WC · Tầng theo loại hình) · Nhận phòng */}
          <div className={`${formGridCls} grid-cols-2 sm:grid-cols-3 lg:grid-cols-4`}>
            <label className={`${labelClass} col-span-2 sm:col-span-3 lg:col-span-4`}>
              <FieldLabel required>Tiêu đề</FieldLabel>
              <input
                name="title"
                required={step === 1}
                maxLength={160}
                defaultValue={s1?.title || ''}
                placeholder="VD: Phòng trọ gần ĐH Cần Thơ, có gác, giờ tự do"
                className={inputClass}
              />
            </label>
            {multiZone ? (
              <p className="col-span-2 rounded-lg border border-teal-100 bg-teal-50 px-2.5 py-1.5 text-[12px] text-teal-900 sm:col-span-3 lg:col-span-4">
                Giá, diện tích và loại phòng nhập theo <b>từng khu</b> ở bước tiếp theo. Giá hiển thị của tin tự lấy
                theo khu còn phòng trống rẻ nhất.
              </p>
            ) : null}
            {/* Kích thước (dài × rộng, tuỳ chọn) → diện tích phòng; diện tích sử dụng bắt buộc (field area) */}
            <ListingAreaFields
              className={`col-span-2 sm:col-span-3 lg:col-span-4 ${multiZone ? 'hidden' : ''}`}
              initialArea={s1?.area}
              initialLength={s1?.roomLength}
              initialWidth={s1?.roomWidth}
              initialRoomArea={s1?.roomArea}
              required={step === 1 && !multiZone}
              disabled={multiZone}
            />
            <label className={`${labelClass} ${multiZone ? 'hidden' : ''}`}>
              <FieldLabel required>Giá thuê / tháng</FieldLabel>
              <WithUnit unit="đ">
                <ListingMoneyInput
                  name="price"
                  min={1}
                  required={step === 1 && !multiZone}
                  disabled={multiZone}
                  defaultValue={s1?.price ?? ''}
                  placeholder="2.200.000"
                  className={`${inputClass} pr-7 tabular-nums`}
                />
              </WithUnit>
            </label>
            <label className={`${labelClass} ${multiZone ? 'hidden' : ''}`}>
              <FieldLabel>Loại phòng</FieldLabel>
              <select
                name="roomType"
                disabled={multiZone}
                defaultValue={step1RoomType}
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
            {showBedrooms ? (
              <label className={labelClass}>
                <FieldLabel>Phòng ngủ</FieldLabel>
                <input
                  name="bedrooms"
                  type="number"
                  min={0}
                  defaultValue={s1?.bedrooms ?? 1}
                  className={`${inputClass} tabular-nums`}
                />
              </label>
            ) : null}
            {showUnitDetails ? (
              <>
                <label className={labelClass}>
                  <FieldLabel>WC</FieldLabel>
                  <input
                    name="bathrooms"
                    type="number"
                    min={0}
                    defaultValue={s1?.bathrooms ?? 1}
                    className={`${inputClass} tabular-nums`}
                  />
                </label>
                <label className={labelClass}>
                  <FieldLabel>Tầng</FieldLabel>
                  <input
                    name="floor"
                    placeholder="VD: Tầng 2"
                    defaultValue={s1?.floor || ''}
                    className={inputClass}
                  />
                </label>
              </>
            ) : null}
            {/* 2 cột: chip "Ngay / Từ ngày" và ô chọn ngày nằm cùng một hàng */}
            <div className="col-span-2">
              <ListingAvailableFromField compact initialAvailableFrom={s1?.availableFrom} />
            </div>
          </div>
          {/* Không hỏi vai trò: Khách lẻ mặc định, hoặc vai trò đã xác thực của tài khoản (backend kiểm lại) */}
          <input type="hidden" name="posterType" value={posterRole} />
        </fieldset>

        <fieldset className={formCardCls}>
          <legend className="sr-only">Chi phí đi kèm</legend>
          <p className={legendClass}>Chi phí đi kèm</p>
          {/* 1 hàng: Đặt cọc (ô kép, rộng gấp đôi) · Điện · Nước · Phí DV — điện thoại: cọc 1 hàng, 3 ô còn lại bên dưới */}
          <div className={`${formGridCls} grid-cols-2 sm:grid-cols-3 lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))]`}>
            {/* Gộp "Đặt cọc" (số tiền) + "Điều kiện cọc" (số tháng) thành 1 trường */}
            <ListingDepositField
              className="col-span-2 sm:col-span-3 lg:col-span-1"
              initialDeposit={s1?.deposit}
              initialMonths={s1?.depositMonths}
            />
            <label className={labelClass}>
              <FieldLabel>Giá điện</FieldLabel>
              <WithUnit unit="đ/kWh">
                <ListingMoneyInput
                  name="electricPrice"
                  min={0}
                  defaultValue={s1?.electricPrice ?? 3500}
                  className={`${inputClass} pr-14 tabular-nums`}
                />
              </WithUnit>
            </label>
            <label className={labelClass}>
              <FieldLabel>Giá nước</FieldLabel>
              <WithUnit unit="đ/m³">
                <ListingMoneyInput
                  name="waterPrice"
                  min={0}
                  defaultValue={s1?.waterPrice ?? 20000}
                  className={`${inputClass} pr-12 tabular-nums`}
                />
              </WithUnit>
            </label>
            <label className={labelClass}>
              <FieldLabel>Phí dịch vụ</FieldLabel>
              <WithUnit unit="đ/th">
                <ListingMoneyInput
                  name="serviceFee"
                  min={0}
                  defaultValue={s1?.serviceFee ?? 0}
                  className={`${inputClass} pr-11 tabular-nums`}
                />
              </WithUnit>
            </label>
          </div>
        </fieldset>


        {/* 2 thẻ: "Điều kiện thuê" (gộp thuê tối thiểu / số người + Có·Không·Chưa nêu + ưu tiên) → "Tiện ích trọ" */}
        <ListingAmenitiesFields
          compact
          defaultSelected={s1?.amenities || []}
          groups={amenityGroups}
          specials={specialAmenities}
          rental={rentalConditions}
          rentalTerms={<RentalTermsFields initial={s1} bare />}
          cardClassName={formCardCls}
          legendClassName={legendClass}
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
              posterTypeLabel={posterTypeLabel(posterRole || DEFAULT_POSTER_ROLE)}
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

      <div ref={step2Ref} className={step === 2 ? 'space-y-3' : 'hidden'}>
        {initialListing?.locationVerified ? (
          <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[13px] text-emerald-800">
            Tin đã <strong>xác thực vị trí</strong> (check-in GPS tại phòng). Dời ghim quá 50 m hoặc đổi phường / đường /
            số nhà sẽ mất huy hiệu — cần check-in lại.
          </p>
        ) : null}
        {importNote?.address ? (
          <p className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-[13px] text-teal-900">
            Địa chỉ trong bài đăng bạn đã dán: <b>{importNote.address}</b> — chọn phường / đường tương ứng bên dưới.
          </p>
        ) : null}
        <div className={formCardCls}>
          <ListingLocationFields active={step === 2} compact initial={locationInitial} />
        </div>
      </div>

      <div ref={step3Ref} className={step === 3 ? 'space-y-3' : 'hidden'}>
        <fieldset className={formCardCls}>
          <legend className="sr-only">Mô tả · ảnh · review</legend>
          <p className={legendClass}>Mô tả · ảnh · review</p>
          <div className="space-y-3">
            <ListingDescriptionEditor
              name="description"
              defaultValue={initialListing?.descriptionRich ?? initialListing?.description ?? ''}
              placeholder="Mô tả phòng, giờ giấc, ưu tiên người thuê…"
            />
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
            <ListingMediaFields
              ref={mediaRef}
              key={initialListing ? `listing-media-${initialListing.id}` : 'new-listing-media'}
              initialImages={initialImages}
              initialReviews={initialListing?.reviewLinks || []}
              initialVideoUrl={initialListing?.videoUrl}
              onPreviewChange={setPreviewImages}
              onVideoChange={setHasVideo}
              onVideoLinksChange={setVideoLinkCount}
            />
          </div>
        </fieldset>

        {/* Ẩn số nhà / chỉ hiện tên đường — đặt ngay trên thẻ Xem trước để thấy địa chỉ đổi theo */}
        <div className={formCardCls}>
          <ListingPrivacyField
            formRef={formRef}
            initialLevel={initialListing?.requestedPrivacyLevel ?? initialListing?.privacyLevel ?? 0}
            listingId={draftId}
            onPublicAddress={setPublicAddress}
          />
        </div>

        {/* Xem trước + Liên hệ: hai thẻ riêng, song song và cao bằng nhau (xếp dọc trên mobile) */}
        <div className="grid items-stretch gap-3 md:grid-cols-2">
          <fieldset className={formCardCls}>
            <legend className="sr-only">Xem trước thẻ tin đăng</legend>
            <p className={legendClass}>Xem trước thẻ tin đăng</p>
            <p className={`${formHintCls} mb-2`}>
              Cách tin hiển thị trên trang <b className="font-semibold text-slate-600">Tin đăng</b> — cập nhật theo thứ
              tự ảnh bạn chọn ở trên.
            </p>
            <ListingBrowseCardPreview
              title={previewMeta.title}
              price={previewMeta.price}
              area={previewMeta.area}
              roomType={previewMeta.roomType}
              images={previewImages}
              posterType={previewMeta.posterType}
              // Thẻ xem trước hiện địa chỉ như người xem sẽ thấy (đã ẩn số nhà nếu chọn ẩn)
              address={publicAddress || previewMeta.address}
              amenities={previewMeta.amenities}
              deposit={previewMeta.deposit}
              depositMonths={previewMeta.depositMonths}
              electricPrice={previewMeta.electricPrice}
              waterPrice={previewMeta.waterPrice}
              serviceFee={previewMeta.serviceFee}
              hasVideo={hasVideo}
              verifiedBroker={brokerLevel >= 1 && previewMeta.posterType === 'moi_gioi'}
              brokerLevel={brokerLevel}
            />
          </fieldset>

          <fieldset className={formCardCls}>
            <legend className="sr-only">Liên hệ</legend>
            <p className={legendClass}>Liên hệ</p>
            <div className={formGridCls}>
              <label className={labelClass}>
                <FieldLabel>Tên liên hệ</FieldLabel>
                <input
                  name="contactName"
                  autoComplete="name"
                  defaultValue={initialListing?.contactName || defaultContactName || ''}
                  className={inputClass}
                />
              </label>
              <label className={labelClass}>
                <FieldLabel>Số điện thoại</FieldLabel>
                <input
                  name="contactPhone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  defaultValue={initialListing?.contactPhone || defaultContactPhone || ''}
                  className={`${inputClass} tabular-nums`}
                />
              </label>
            </div>
          </fieldset>
        </div>
      </div>

      {/* Chống bot: hiện ở bước cuối (đăng mới) hoặc mọi bước khi sửa tin (có nút Cập nhật) */}
      {step === 3 || isEdit ? (
        <div className={`${formCardCls} flex flex-col gap-1.5`}>
          <p className={formHintCls}>Xác minh chống spam trước khi gửi tin</p>
          <TurnstileWidget
            ref={turnstileRef}
            siteKey={TURNSTILE_SITE_KEY}
            action={TURNSTILE_ACTION_POST_LISTING}
            onToken={setTurnstileToken}
            className="w-full max-w-sm"
          />
        </div>
      ) : null}

      {/* Lỗi nhập / lỗi lưu tin: Toast góc trên phải (lâu hơn để kịp đọc) */}
      <ToastNotification
        message={state.error}
        tone="error"
        title="Chưa thể tiếp tục"
        durationMs={5000}
        showKey={errorToastKey}
      />
      <ToastNotification message={state.message} tone="success" title="Tin đăng" />

      {step === 3 ? (
        <p className="text-[12px] leading-5 text-slate-500">
          Bằng việc nhấn <strong className="font-semibold text-slate-700">{isEdit ? 'Cập nhật tin' : 'Gửi tin'}</strong>,
          bạn xác nhận đã đọc và đồng ý tuân thủ <PolicyModalLink /> của nền tảng.
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
        <div>
          {step > 1 ? (
            <button type="button" onClick={goBack} disabled={pending} className={btnGhost}>
              ← Quay lại
            </button>
          ) : (
            <span className="text-[12px] text-slate-500">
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
                  className={btnGhost}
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
