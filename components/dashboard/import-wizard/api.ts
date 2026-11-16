import { buildLocationDataQuery, importWizardRouter } from './router';
import { DC_TYPE, type DcType } from '@/lib/dc-type';

function mergeUploadMetadataForSubmit(payload: DgnImportPayload): string {
  let current: Record<string, unknown> = {};
  const rawNote = payload.metadata?.trim() ?? '';
  if (rawNote) {
    try {
      const parsed = JSON.parse(rawNote) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        current = { ...(parsed as Record<string, unknown>) };
      } else {
        current.note = rawNote;
      }
    } catch {
      current.note = rawNote;
    }
  }
  current.dc_type = payload.dcType;
  current.year = payload.year;
  current.central = payload.central;
  current.level_upload = payload.level_upload;
  current.level_label = payload.level_label;
  current.level_border = payload.level_border;
  return JSON.stringify(current);
}

function parseFilenameFromContentDisposition(header: string | null): string | null {
  if (!header) return null;
  const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(header);
  if (utf8?.[1]) {
    try {
      return decodeURIComponent(utf8[1].trim().replace(/^"+|"+$/g, ''));
    } catch {
      return utf8[1].trim();
    }
  }
  const plain = /filename="([^"]+)"/i.exec(header);
  if (plain?.[1]) return plain[1].trim();
  return null;
}

export type LocationMode = 'old' | 'new';
export type LocationQueryType = 'province' | 'district' | 'ward';
export type SimpleOption = {
  id: string;
  name: string;
  central?: string;
  /** Địa chỉ/ghi chú địa lý từ API (nếu có), ưu tiên khi ghép chuỗi hiển thị */
  address?: string;
};

function parseListResponse(payload: unknown) {
  if (!payload || typeof payload !== 'object') return [];
  const obj = payload as { data?: unknown };
  return Array.isArray(obj.data) ? obj.data : [];
}

function normalizeSimpleOption(row: unknown): SimpleOption | null {
  if (!row || typeof row !== 'object') return null;
  const item = row as Record<string, unknown>;
  const idCandidate =
    item.id ??
    item.provinceId ??
    item.provinceid ??
    item.districtId ??
    item.districtid ??
    item.wardId ??
    item.wardid;
  const nameCandidate = item.fullname ?? item.name ?? item.address;
  const centralCandidate =
    item.central_meridian ?? item.centralMeridian ?? item.central;
  const rawAddress = item.address;
  const addressLine =
    typeof rawAddress === 'string' && rawAddress.trim() && rawAddress.trim() !== String(nameCandidate).trim()
      ? rawAddress.trim()
      : undefined;
  const id =
    typeof idCandidate === 'string' || typeof idCandidate === 'number'
      ? String(idCandidate)
      : '';
  const name = typeof nameCandidate === 'string' ? nameCandidate : '';
  const central =
    typeof centralCandidate === 'string' || typeof centralCandidate === 'number'
      ? String(centralCandidate)
      : undefined;
  return id && name ? { id, name, central, ...(addressLine ? { address: addressLine } : {}) } : null;
}

export async function fetchLocationOptions(
  mode: LocationMode,
  type: LocationQueryType,
  parentId?: string,
): Promise<SimpleOption[]> {
  const res = await fetch(buildLocationDataQuery(mode, type, parentId), {
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`Không tải được dữ liệu địa bàn (${res.status}).`);
  }
  const json = (await res.json()) as unknown;
  return parseListResponse(json)
    .map(normalizeSimpleOption)
    .filter((v): v is SimpleOption => !!v);
}

export type ZoneWideDegrees = 3 | 6;

export type { DcType };

export type DgnImportPayload = {
  file: File;
  dcType: DcType;
  year: number;
  central: number;
  zoneWide: ZoneWideDegrees;
  level_upload: string[];
  level_label: string[];
  level_border: string[];
  provinceId: string;
  districtId: string;
  wardId: string;
  ssn: boolean;
  provinceNewId: string;
  wardNewId: string;
  uploadedByEmail: string;
  uploadedByName: string;
  metadata: string;
  /** SSN: xã/phường, quận/huyện, tỉnh/thành (chuỗi đọc được) */
  address: string;
  /** DCC: phường/xã mới, tỉnh/thành sau sáp nhập */
  address_new: string;
};

/** Tham số query khớp `QueryMyFileUploadsDto` (Nest: GET upload-data/my-uploads). */
export type QueryMyFileUploadsParams = {
  page?: number;
  limit?: number;
  year?: number;
  uploadedByAccountId?: number;
  provinceId?: string;
  districtId?: string;
  wardId?: string;
  fileExt?: string;
  search?: string;
  uploadedFrom?: string;
  uploadedTo?: string;
};

export type MyUploadsPagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export type MyUploadsApiResponse = {
  scope?: string;
  organizationAccountId?: number | null;
  fileUploads?: unknown[];
  /** Tổng item_file_uploads còn hiệu lực (đã loại xóa mềm / inactive), cộng dồn trong phạm vi GIS. */
  itemFileUploadsUsed?: number;
  pagination?: Partial<MyUploadsPagination>;
};

/** Tham số query khớp `QueryMyItemFileUploadsDto` (Nest: GET upload-data/my-item-file-uploads). */
export type QueryMyItemFileUploadsParams = {
  page?: number;
  limit?: number;
  year?: number;
  uploadedByAccountId?: number;
  provinceId?: string;
  districtId?: string;
  wardId?: string;
  /** DCC: lọc theo tỉnh/thành sau sáp nhập (cột provinceNewId) */
  provinceNewId?: string;
  /** DCC: lọc theo phường/xã sau sáp nhập (cột wardNewId) */
  wardNewId?: string;
  fileExt?: string;
  search?: string;
  parentFileSearch?: string;
  fileUploadId?: number;
  idtobando?: number;
  createdFrom?: string;
  createdTo?: string;
};

export type MyItemFileUploadsApiResponse = {
  scope?: string;
  organizationAccountId?: number | null;
  itemFileUploads?: unknown[];
  pagination?: Partial<MyUploadsPagination>;
};

export async function fetchMyItemFileUploads(
  params: QueryMyItemFileUploadsParams,
): Promise<MyItemFileUploadsApiResponse> {
  const searchParams = new URLSearchParams();
  if (params.page != null) searchParams.set('page', String(params.page));
  if (params.limit != null) searchParams.set('limit', String(params.limit));
  if (params.year != null && Number.isFinite(params.year)) {
    searchParams.set('year', String(params.year));
  }
  if (params.uploadedByAccountId != null && Number.isFinite(params.uploadedByAccountId)) {
    searchParams.set('uploadedByAccountId', String(params.uploadedByAccountId));
  }
  if (params.provinceId?.trim()) searchParams.set('provinceId', params.provinceId.trim());
  if (params.districtId?.trim()) searchParams.set('districtId', params.districtId.trim());
  if (params.wardId?.trim()) searchParams.set('wardId', params.wardId.trim());
  if (params.provinceNewId?.trim()) searchParams.set('provinceNewId', params.provinceNewId.trim());
  if (params.wardNewId?.trim()) searchParams.set('wardNewId', params.wardNewId.trim());
  if (params.fileExt?.trim()) {
    searchParams.set('fileExt', params.fileExt.trim().replace(/^\./, '').toLowerCase());
  }
  if (params.search?.trim()) searchParams.set('search', params.search.trim());
  if (params.parentFileSearch?.trim()) searchParams.set('parentFileSearch', params.parentFileSearch.trim());
  if (params.fileUploadId != null && Number.isFinite(params.fileUploadId) && params.fileUploadId > 0) {
    searchParams.set('fileUploadId', String(params.fileUploadId));
  }
  if (params.idtobando != null && Number.isFinite(params.idtobando) && params.idtobando > 0) {
    searchParams.set('idtobando', String(params.idtobando));
  }
  if (params.createdFrom?.trim()) searchParams.set('createdFrom', params.createdFrom.trim());
  if (params.createdTo?.trim()) searchParams.set('createdTo', params.createdTo.trim());

  const qs = searchParams.toString();
  const url = qs
    ? `${importWizardRouter.api.myItemFileUploads}?${qs}`
    : importWizardRouter.api.myItemFileUploads;

  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `Không tải được danh sách phân mảnh (${res.status}).`);
  }
  return (await res.json()) as MyItemFileUploadsApiResponse;
}

export async function fetchMyFileUploads(
  params: QueryMyFileUploadsParams,
): Promise<MyUploadsApiResponse> {
  const searchParams = new URLSearchParams();
  if (params.page != null) searchParams.set('page', String(params.page));
  if (params.limit != null) searchParams.set('limit', String(params.limit));
  if (params.year != null && Number.isFinite(params.year)) {
    searchParams.set('year', String(params.year));
  }
  if (params.uploadedByAccountId != null && Number.isFinite(params.uploadedByAccountId)) {
    searchParams.set('uploadedByAccountId', String(params.uploadedByAccountId));
  }
  if (params.provinceId?.trim()) searchParams.set('provinceId', params.provinceId.trim());
  if (params.districtId?.trim()) searchParams.set('districtId', params.districtId.trim());
  if (params.wardId?.trim()) searchParams.set('wardId', params.wardId.trim());
  if (params.fileExt?.trim()) {
    searchParams.set('fileExt', params.fileExt.trim().replace(/^\./, '').toLowerCase());
  }
  if (params.search?.trim()) searchParams.set('search', params.search.trim());
  if (params.uploadedFrom?.trim()) searchParams.set('uploadedFrom', params.uploadedFrom.trim());
  if (params.uploadedTo?.trim()) searchParams.set('uploadedTo', params.uploadedTo.trim());

  const qs = searchParams.toString();
  const url = qs
    ? `${importWizardRouter.api.myUploads}?${qs}`
    : importWizardRouter.api.myUploads;

  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `Không tải được danh sách upload (${res.status}).`);
  }
  return (await res.json()) as MyUploadsApiResponse;
}

export type DeleteFileUploadResponse = {
  message?: string;
  id?: number;
  alreadyDeleted?: boolean;
};

export async function deleteMyFileUpload(fileUploadId: number): Promise<DeleteFileUploadResponse> {
  if (!Number.isFinite(fileUploadId) || fileUploadId <= 0) {
    throw new Error('Mã bản ghi upload không hợp lệ.');
  }
  const res = await fetch(importWizardRouter.api.fileUploadDelete(fileUploadId), {
    method: 'DELETE',
    cache: 'no-store',
  });
  const text = await res.text();
  let parsed: unknown = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = { message: text };
  }
  const body = (parsed && typeof parsed === 'object' ? parsed : { message: text }) as Record<
    string,
    unknown
  >;
  if (!res.ok) {
    const msg =
      typeof body.message === 'string' && body.message.trim()
        ? body.message.trim()
        : `Xóa thất bại (${res.status}).`;
    throw new Error(msg);
  }
  return {
    message: typeof body.message === 'string' ? body.message : undefined,
    id: typeof body.id === 'number' ? body.id : undefined,
    alreadyDeleted: body.alreadyDeleted === true,
  };
}

export type DeleteItemFileUploadResponse = {
  message?: string;
  id?: number;
  alreadyDeleted?: boolean;
};

export async function deleteMyItemFileUpload(
  itemFileUploadId: number,
): Promise<DeleteItemFileUploadResponse> {
  if (!Number.isFinite(itemFileUploadId) || itemFileUploadId <= 0) {
    throw new Error('Mã bản ghi phân mảnh không hợp lệ.');
  }
  const res = await fetch(importWizardRouter.api.itemFileUploadDelete(itemFileUploadId), {
    method: 'DELETE',
    cache: 'no-store',
  });
  const text = await res.text();
  let parsed: unknown = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = { message: text };
  }
  const body = (parsed && typeof parsed === 'object' ? parsed : { message: text }) as Record<
    string,
    unknown
  >;
  if (!res.ok) {
    const msg =
      typeof body.message === 'string' && body.message.trim()
        ? body.message.trim()
        : `Xóa phân mảnh thất bại (${res.status}).`;
    throw new Error(msg);
  }
  return {
    message: typeof body.message === 'string' ? body.message : undefined,
    id: typeof body.id === 'number' ? body.id : undefined,
    alreadyDeleted: body.alreadyDeleted === true,
  };
}

export async function downloadMyFileUploadBlob(
  fileUploadId: number,
  fallbackBaseName: string,
): Promise<{ blob: Blob; filename: string }> {
  if (!Number.isFinite(fileUploadId) || fileUploadId <= 0) {
    throw new Error('Mã upload không hợp lệ.');
  }
  const res = await fetch(importWizardRouter.api.fileUploadDownload(fileUploadId), {
    cache: 'no-store',
  });
  const fromHeader = parseFilenameFromContentDisposition(res.headers.get('Content-Disposition'));
  const fallback =
    fallbackBaseName?.trim() ||
    `upload-${fileUploadId}`;
  if (!res.ok) {
    const text = await res.text();
    let msg = text.trim();
    try {
      const j = JSON.parse(text) as { message?: string };
      if (typeof j?.message === 'string' && j.message.trim()) msg = j.message.trim();
    } catch {
      if (!msg) msg = `Tải file thất bại (${res.status}).`;
    }
    throw new Error(msg || `Tải file thất bại (${res.status}).`);
  }
  const blob = await res.blob();
  return { blob, filename: fromHeader || fallback };
}

export async function postDgnImport(payload: DgnImportPayload) {
  const formData = new FormData();
  formData.append('file', payload.file);
  formData.append('dc_type', payload.dcType);
  if (payload.dcType === DC_TYPE.TONG) {
    formData.append('splitDcTong', 'true');
  }
  formData.append('year', String(payload.year));
  formData.append('central', String(payload.central));
  formData.append('zone_wide', String(payload.zoneWide));
  formData.append('level_upload', JSON.stringify(payload.level_upload));
  formData.append('level_label', JSON.stringify(payload.level_label));
  formData.append('level_border', JSON.stringify(payload.level_border));
  formData.append('provinceId', payload.provinceId);
  formData.append('districtId', payload.districtId);
  formData.append('wardId', payload.wardId);
  formData.append('ssn', String(payload.ssn));
  formData.append('provinceNewId', payload.provinceNewId);
  formData.append('wardNewId', payload.wardNewId);
  formData.append('address', payload.address);
  formData.append('address_new', payload.address_new);
  formData.append('uploadedByEmail', payload.uploadedByEmail);
  formData.append('uploadedByName', payload.uploadedByName);
  formData.append('metadata', mergeUploadMetadataForSubmit(payload));

  const response = await fetch(importWizardRouter.api.dgnImport, {
    method: 'POST',
    body: formData,
  });
  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(errorText || 'Upload thất bại.');
  }
  return response.json().catch(() => ({}));
}
