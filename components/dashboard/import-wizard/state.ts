'use client';

import type { ActiveSubscription } from '@/app/actions/land.actions';
import {
  getOrganizationMembers,
  type OrganizationMember,
} from '@/app/actions/organization.actions';
import type { OrganizationOwnerPickerRow } from '@/lib/organization-member-ui';
import {
  DC_TYPE,
  type DcType,
  fileExtension,
  inferDcTypeFromExtension,
  normalizeDcType,
} from '@/lib/dc-type';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  deleteMyFileUpload,
  fetchLocationOptions,
  fetchMyFileUploads,
  postDgnImport,
  type LocationMode,
  type MyUploadsPagination,
  type QueryMyFileUploadsParams,
  type SimpleOption,
  type ZoneWideDegrees,
} from './api';

export type DgnFileItem = {
  id: number;
  fileName: string;
  fileType: string;
  dcType: DcType | null;
  provinceId: string;
  districtId: string;
  wardId: string;
  ssn: boolean;
  provinceNewId:string;
  wardNewId:string;
  year: number;
  note: string;
  status: 'active' | 'inactive';
  address: string;
  address_new:string;
  uploadedAt: string;
  uploadedByAccountId?: number;
  uploadedByName?: string;
  uploadedByEmail?: string;
};

export const LEVELS = Array.from({ length: 63 }, (_, idx) => idx + 1);

function pickRecordString(row: Record<string, unknown>, keys: string[]) {
  for (const k of keys) {
    const v = row[k];
    if (typeof v === 'string' && v.trim()) return v.trim();
  }
  return '';
}

function mapFileUploadRowToDgnItem(row: unknown): DgnFileItem | null {
  if (!row || typeof row !== 'object') return null;
  const r = row as Record<string, unknown>;
  const id = typeof r.id === 'number' ? r.id : Number(r.id);
  if (!Number.isFinite(id)) return null;

  const originalFileName =
    pickRecordString(r, ['originalFileName', 'original_file_name']) ||
    (typeof r.originalFileName === 'string' ? r.originalFileName : '');

  const extRaw = pickRecordString(r, ['fileExt', 'file_ext']);
  const fileType =
    extRaw.replace(/^\./, '') ||
    (originalFileName.includes('.')
      ? originalFileName.split('.').pop()?.toLowerCase() ?? ''
      : '');

  const statusRaw = String(r.status ?? 'ACTIVE').toUpperCase();
  const status: DgnFileItem['status'] = statusRaw === 'INACTIVE' ? 'inactive' : 'active';

  const uploadedAtRaw =
    r.uploadedAt ?? r.uploaded_at ?? r.createdAt ?? r.created_at;
  const uploadedAt =
    uploadedAtRaw instanceof Date
      ? uploadedAtRaw.toISOString()
      : typeof uploadedAtRaw === 'string'
        ? uploadedAtRaw
        : '';

  const provinceId = pickRecordString(r, ['provinceId', 'province_id']);
  const districtId = pickRecordString(r, ['districtId', 'district_id']);
  const wardIdRaw = pickRecordString(r, ['wardId', 'ward_id']);
  const address = pickRecordString(r, ['address']);
  const addressNew = pickRecordString(r, ['address_new', 'addressNew']);
  const wardDisplay = address || addressNew || wardIdRaw;

  const ssnRaw = r.ssn;
  const ssn = ssnRaw === true || String(ssnRaw).toLowerCase() === 'true';
  const provinceNewId = pickRecordString(r, [
    'provinceNewId',
    'province_new_id',
    'provinceNewid',
    'province_newid',
  ]);
  const wardNewId = pickRecordString(r, ['wardNewId', 'ward_new_id']);

  const yearRaw = r.year;
  const year =
    typeof yearRaw === 'number' && Number.isFinite(yearRaw) ? yearRaw : Number(yearRaw);
  const yearSafe = Number.isFinite(year) ? year : 0;

  const note = pickRecordString(r, ['metadata']);

  const dcTypeRaw = r.dc_type ?? r.dcType;
  let dcType = normalizeDcType(dcTypeRaw);
  if (!dcType && note) {
    try {
      const meta = JSON.parse(note) as { dc_type?: unknown };
      dcType = normalizeDcType(meta.dc_type);
    } catch {
      // ignore invalid metadata JSON
    }
  }

  const ubaRaw = r.uploadedByAccountId ?? r.uploaded_by_account_id;
  const uploadedByAccountId =
    typeof ubaRaw === 'number' && Number.isFinite(ubaRaw)
      ? ubaRaw
      : Number(ubaRaw);
  const uploadedByAccountIdSafe = Number.isFinite(uploadedByAccountId)
    ? uploadedByAccountId
    : undefined;

  const uploadedByName = pickRecordString(r, ['uploadedByName', 'uploaded_by_name']);
  const uploadedByEmail = pickRecordString(r, ['uploadedByEmail', 'uploaded_by_email']);

  return {
    id,
    fileName: originalFileName.replace(/\.[^/.]+$/, '') || originalFileName || `upload-${id}`,
    fileType,
    dcType,
    provinceId,
    districtId,
    wardId: wardDisplay,
    ssn,
    provinceNewId,
    wardNewId,
    address,
    address_new: addressNew,
    year: yearSafe,
    note,
    status,
    uploadedAt,
    ...(uploadedByAccountIdSafe != null ? { uploadedByAccountId: uploadedByAccountIdSafe } : {}),
    ...(uploadedByName ? { uploadedByName } : {}),
    ...(uploadedByEmail ? { uploadedByEmail } : {}),
  };
}

export { formatWhen, daysLeft } from '@/lib/quota-display';

export function csvLevels(levels: number[]) {
  return [...levels].sort((a, b) => a - b).join(',');
}

function mergeUploadLevels(levelLabel: number[], levelBorder: number[]) {
  return Array.from(new Set([...levelLabel, ...levelBorder])).sort((a, b) => a - b);
}

function joinAdminAddressParts(...parts: (string | undefined)[]) {
  return parts
    .map((p) => (typeof p === 'string' ? p.trim() : ''))
    .filter((p) => p.length > 0)
    .join(', ');
}

/** Chuỗi địa chỉ đọc được gửi kèm upload (Nest: `address` / `address_new`). */
function buildUploadLocationAddresses(
  mode: LocationMode,
  provinceId: string,
  districtId: string,
  wardId: string,
  wardFallback: string,
  provinceOptions: SimpleOption[],
  uploadDistrictOptions: SimpleOption[],
  uploadWardOptions: SimpleOption[],
): { address: string; address_new: string } {
  const province = provinceOptions.find((row) => row.id === provinceId);
  const provinceLine = province?.address?.trim() || province?.name || '';
  const wardRow = uploadWardOptions.find((row) => row.id === wardId);
  const wardLine =
    wardFallback.trim() ||
    wardRow?.address?.trim() ||
    wardRow?.name ||
    '';

  if (mode === 'old') {
    const district = uploadDistrictOptions.find((row) => row.id === districtId);
    const districtLine = district?.address?.trim() || district?.name || '';
    return {
      address: joinAdminAddressParts(wardLine, districtLine, provinceLine),
      address_new: '',
    };
  }

  return {
    address: '',
    address_new: joinAdminAddressParts(wardLine, provinceLine),
  };
}

export function useImportWizardState(
  activeSubscription: ActiveSubscription | null,
  currentUser: { email: string; fullname: string },
  accountType: 'INDIVIDUAL' | 'ORGANIZATION',
  enableOrgMemberUploadFilter: boolean,
  organizationOwnerForPicker: OrganizationOwnerPickerRow | null,
) {
  const [files, setFiles] = useState<DgnFileItem[]>([]);
  const [uploadListPagination, setUploadListPagination] = useState<MyUploadsPagination>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });
  const uploadListPaginationRef = useRef(uploadListPagination);
  uploadListPaginationRef.current = uploadListPagination;

  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [deletingUploadId, setDeletingUploadId] = useState<number | null>(null);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);

  const currentYear = new Date().getFullYear();
  const [locationMode, setLocationMode] = useState<LocationMode>('old');
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationChildInFlight, setLocationChildInFlight] = useState(0);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [provinceOptions, setProvinceOptions] = useState<SimpleOption[]>([]);
  const [searchDistrictOptions, setSearchDistrictOptions] = useState<
    SimpleOption[]
  >([]);
  const [searchWardOptions, setSearchWardOptions] = useState<SimpleOption[]>([]);
  const [uploadDistrictOptions, setUploadDistrictOptions] = useState<
    SimpleOption[]
  >([]);
  const [uploadWardOptions, setUploadWardOptions] = useState<SimpleOption[]>([]);

  const [searchName, setSearchName] = useState('');
  const [searchProvince, setSearchProvince] = useState('');
  const [searchDistrict, setSearchDistrict] = useState('');
  const [searchWard, setSearchWard] = useState('');
  const [searchYear, setSearchYear] = useState('');
  const [searchFileExt, setSearchFileExt] = useState('');
  const [searchUploadedFrom, setSearchUploadedFrom] = useState('');
  const [searchUploadedTo, setSearchUploadedTo] = useState('');
  const [searchLimit, setSearchLimit] = useState('20');
  const [searchUploadedByAccountId, setSearchUploadedByAccountId] = useState('');
  const [organizationMembers, setOrganizationMembers] = useState<OrganizationMember[]>([]);
  const [orgMembersLoading, setOrgMembersLoading] = useState(false);

  const [pickedFile, setPickedFileState] = useState<File | null>(null);
  const [dcType, setDcType] = useState<DcType>(DC_TYPE.LE);
  const [provinceId, setProvinceId] = useState('');
  const [districtId, setDistrictId] = useState('');
  const [wardId, setWardId] = useState('');
  const [ward, setWard] = useState('');
  const [year, setYear] = useState(String(currentYear));
  const [central, setCentral] = useState('');
  const [zoneWide, setZoneWide] = useState<ZoneWideDegrees>(3);
  const [levelLabel, setLevelLabel] = useState<number[]>([13, 2, 4, 50]);
  const [levelBorder, setLevelBorder] = useState<number[]>([10, 31, 32, 23]);
  const [levelUpload, setLevelUpload] = useState<number[]>(
    mergeUploadLevels([13, 2, 4, 50], [10, 31, 32, 23]),
  );
  const [provinceNewId, setProvinceNewId] = useState('');
  const [provinceNewid, setProvinceNewid] = useState('');
  const [wardNewId, setWardNewId] = useState('');
  const [uploadedByEmail, setUploadedByEmail] = useState(currentUser.email || '');
  const [uploadedByName, setUploadedByName] = useState(currentUser.fullname || '');
  const [metadata, setMetadata] = useState('');

  const setPickedFile = useCallback((file: File | null) => {
    setPickedFileState(file);
    if (!file) {
      setDcType(DC_TYPE.LE);
      return;
    }
    setDcType(inferDcTypeFromExtension(fileExtension(file.name)));
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLocationLoading(true);
    setLocationError(null);
    setSearchProvince('');
    setSearchDistrict('');
    setSearchWard('');
    setProvinceId('');
    setDistrictId('');
    setWardId('');
    setWard('');
    setCentral('');
    setSearchDistrictOptions([]);
    setSearchWardOptions([]);
    setUploadDistrictOptions([]);
    setUploadWardOptions([]);

    fetchLocationOptions(locationMode, 'province')
      .then((rows) => {
        if (!cancelled) setProvinceOptions(rows);
      })
      .catch((error) => {
        if (!cancelled) {
          setProvinceOptions([]);
          setLocationError(
            error instanceof Error
              ? error.message
              : 'Không tải được location-data.',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLocationLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [locationMode]);

  useEffect(() => {
    let cancelled = false;
    if (!searchProvince) {
      setSearchDistrictOptions([]);
      setSearchWardOptions([]);
      setSearchDistrict('');
      setSearchWard('');
      return;
    }
    if (locationMode === 'new') {
      setSearchDistrict('');
      setLocationChildInFlight((n) => n + 1);
      fetchLocationOptions(locationMode, 'ward', searchProvince)
        .then((rows) => {
          if (!cancelled) setSearchWardOptions(rows);
        })
        .catch(() => {
          if (!cancelled) setSearchWardOptions([]);
        })
        .finally(() => {
          setLocationChildInFlight((n) => Math.max(0, n - 1));
        });
      return () => {
        cancelled = true;
      };
    }
    setLocationChildInFlight((n) => n + 1);
    fetchLocationOptions(locationMode, 'district', searchProvince)
      .then((rows) => {
        if (!cancelled) setSearchDistrictOptions(rows);
      })
      .catch(() => {
        if (!cancelled) setSearchDistrictOptions([]);
      })
      .finally(() => {
        setLocationChildInFlight((n) => Math.max(0, n - 1));
      });
    setSearchWardOptions([]);
    setSearchDistrict('');
    setSearchWard('');
    return () => {
      cancelled = true;
    };
  }, [locationMode, searchProvince]);

  useEffect(() => {
    let cancelled = false;
    if (!searchDistrict) {
      setSearchWardOptions([]);
      setSearchWard('');
      return;
    }
    if (!searchProvince) {
      setSearchWardOptions([]);
      setSearchWard('');
      return;
    }
    setLocationChildInFlight((n) => n + 1);
    fetchLocationOptions(locationMode, 'ward', searchDistrict)
      .then((rows) => {
        if (!cancelled) setSearchWardOptions(rows);
      })
      .catch(() => {
        if (!cancelled) setSearchWardOptions([]);
      })
      .finally(() => {
        setLocationChildInFlight((n) => Math.max(0, n - 1));
      });
    return () => {
      cancelled = true;
    };
  }, [locationMode, searchDistrict, searchProvince]);

  useEffect(() => {
    let cancelled = false;
    if (!provinceId) {
      setUploadDistrictOptions([]);
      setUploadWardOptions([]);
      setDistrictId('');
      setWardId('');
      setWard('');
      setCentral('');
      return;
    }
    if (locationMode === 'new') {
      setDistrictId('');
      setWardId('');
      setLocationChildInFlight((n) => n + 1);
      fetchLocationOptions(locationMode, 'ward', provinceId)
        .then((rows) => {
          if (!cancelled) setUploadWardOptions(rows);
        })
        .catch(() => {
          if (!cancelled) setUploadWardOptions([]);
        })
        .finally(() => {
          setLocationChildInFlight((n) => Math.max(0, n - 1));
        });
      return () => {
        cancelled = true;
      };
    }
    setLocationChildInFlight((n) => n + 1);
    fetchLocationOptions(locationMode, 'district', provinceId)
      .then((rows) => {
        if (!cancelled) setUploadDistrictOptions(rows);
      })
      .catch(() => {
        if (!cancelled) setUploadDistrictOptions([]);
      })
      .finally(() => {
        setLocationChildInFlight((n) => Math.max(0, n - 1));
      });
    setUploadWardOptions([]);
    setDistrictId('');
    setWardId('');
    setWard('');
    return () => {
      cancelled = true;
    };
  }, [locationMode, provinceId]);

  useEffect(() => {
    let cancelled = false;
    if (!districtId) {
      setUploadWardOptions([]);
      setWardId('');
      setWard('');
      return;
    }
    if (!provinceId) {
      setUploadWardOptions([]);
      setWardId('');
      setWard('');
      return;
    }
    setLocationChildInFlight((n) => n + 1);
    fetchLocationOptions(locationMode, 'ward', districtId)
      .then((rows) => {
        if (!cancelled) setUploadWardOptions(rows);
      })
      .catch(() => {
        if (!cancelled) setUploadWardOptions([]);
      })
      .finally(() => {
        setLocationChildInFlight((n) => Math.max(0, n - 1));
      });
    return () => {
      cancelled = true;
    };
  }, [locationMode, districtId, provinceId]);

  useEffect(() => {
    setProvinceNewId(provinceId);
    setProvinceNewid(provinceId);
    const selectedProvince = provinceOptions.find((item) => item.id === provinceId);
    setCentral(selectedProvince?.central ?? '');
  }, [provinceId, provinceOptions]);

  useEffect(() => {
    setWardNewId(wardId);
  }, [wardId]);

  useEffect(() => {
    setLevelUpload((prev) =>
      Array.from(new Set([...prev, ...levelLabel, ...levelBorder])).sort(
        (a, b) => a - b,
      ),
    );
  }, [levelLabel, levelBorder]);

  useEffect(() => {
    setUploadedByEmail(currentUser.email || '');
    setUploadedByName(currentUser.fullname || '');
  }, [currentUser.email, currentUser.fullname]);

  useEffect(() => {
    if (!enableOrgMemberUploadFilter) {
      setOrganizationMembers([]);
      setOrgMembersLoading(false);
      return;
    }

    let cancelled = false;
    setOrgMembersLoading(true);

    (async () => {
      let merged: OrganizationMember[] = [];
      let page = 1;
      const limit = 100;
      try {
        while (!cancelled) {
          const res = await getOrganizationMembers({ page, limit });
          if (!res?.items?.length) break;
          merged.push(...res.items);
          const totalPages = Math.max(1, res.pagination?.totalPages ?? 1);
          if (page >= totalPages || res.items.length < limit) break;
          page += 1;
        }

        if (organizationOwnerForPicker) {
          const oid = organizationOwnerForPicker.accountId;
          const hasOwner = merged.some((m) => m.memberAccountId === oid);
          if (!hasOwner) {
            const ownerRow: OrganizationMember = {
              memberAccountId: oid,
              email: organizationOwnerForPicker.email,
              fullname: organizationOwnerForPicker.fullname,
              phone: '',
              accountType: 'ORGANIZATION',
              role: 'OWNER',
              joinedAt: '',
            };
            merged = [ownerRow, ...merged];
          }
        }

        if (!cancelled) setOrganizationMembers(merged);
      } catch {
        if (!cancelled) setOrganizationMembers([]);
      } finally {
        if (!cancelled) setOrgMembersLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [enableOrgMemberUploadFilter, organizationOwnerForPicker]);

  const locationOptionsBusy = locationLoading || locationChildInFlight > 0;

  const listParamsRef = useRef({
    searchName,
    searchProvince,
    searchDistrict,
    searchWard,
    searchYear,
    searchFileExt,
    searchUploadedFrom,
    searchUploadedTo,
    searchLimit,
    searchUploadedByAccountId,
    enableOrgMemberUploadFilter,
  });
  listParamsRef.current = {
    searchName,
    searchProvince,
    searchDistrict,
    searchWard,
    searchYear,
    searchFileExt,
    searchUploadedFrom,
    searchUploadedTo,
    searchLimit,
    searchUploadedByAccountId,
    enableOrgMemberUploadFilter,
  };

  const loadMyUploads = useCallback(async (pageNum: number) => {
    const q = listParamsRef.current;
    const limitNum = Math.min(100, Math.max(1, Math.floor(Number(q.searchLimit) || 20)));
    setListLoading(true);
    setListError(null);
    let outcome = { itemCount: 0, page: pageNum, totalPages: 0 };
    try {
      const yearTrimmed = q.searchYear.trim();
      const yearParsed = yearTrimmed ? Number(yearTrimmed) : Number.NaN;
      const yearOpt = Number.isFinite(yearParsed) ? yearParsed : undefined;

      const ubaStr = q.searchUploadedByAccountId.trim();
      const ubaParsed = ubaStr ? Number(ubaStr) : Number.NaN;
      const uploadedByAccountId =
        q.enableOrgMemberUploadFilter && Number.isFinite(ubaParsed) && ubaParsed > 0
          ? ubaParsed
          : undefined;

      const payload: QueryMyFileUploadsParams = {
        page: pageNum,
        limit: limitNum,
        search: q.searchName.trim() || undefined,
        provinceId: q.searchProvince.trim() || undefined,
        districtId: q.searchDistrict.trim() || undefined,
        wardId: q.searchWard.trim() || undefined,
        year: yearOpt,
        fileExt: q.searchFileExt.trim() || undefined,
        uploadedFrom: q.searchUploadedFrom.trim() || undefined,
        uploadedTo: q.searchUploadedTo.trim() || undefined,
        ...(uploadedByAccountId != null ? { uploadedByAccountId } : {}),
      };

      const data = await fetchMyFileUploads(payload);
      const rawItems = Array.isArray(data.fileUploads) ? data.fileUploads : [];
      const mapped = rawItems
        .map(mapFileUploadRowToDgnItem)
        .filter((v): v is DgnFileItem => v != null);
      setFiles(mapped);
      const p = data.pagination ?? {};
      const resolvedPage = typeof p.page === 'number' && p.page > 0 ? p.page : pageNum;
      const resolvedTotalPages = typeof p.totalPages === 'number' ? p.totalPages : 0;
      setUploadListPagination({
        page: resolvedPage,
        limit: typeof p.limit === 'number' && p.limit > 0 ? p.limit : limitNum,
        total: typeof p.total === 'number' ? p.total : 0,
        totalPages: resolvedTotalPages,
      });
      outcome = {
        itemCount: mapped.length,
        page: resolvedPage,
        totalPages: resolvedTotalPages,
      };
    } catch (e) {
      setListError(
        e instanceof Error ? e.message : 'Không tải được danh sách upload.',
      );
      setFiles([]);
      setUploadListPagination({
        page: pageNum,
        limit: limitNum,
        total: 0,
        totalPages: 0,
      });
    } finally {
      setListLoading(false);
    }
    return outcome;
  }, []);

  const deleteMyFileUploadRow = useCallback(
    async (fileUploadId: number) => {
      if (!Number.isFinite(fileUploadId) || fileUploadId <= 0) return;
      const ok = window.confirm(
        'Xóa mềm bản ghi upload này (file_uploads + item con, đồng bộ DGN)? Thao tác không hoàn tác.',
      );
      if (!ok) return;

      setDeletingUploadId(fileUploadId);
      setListError(null);
      try {
        await deleteMyFileUpload(fileUploadId);
        const page = uploadListPaginationRef.current.page;
        const { itemCount, totalPages } = await loadMyUploads(page);
        if (itemCount === 0 && page > 1) {
          const nextPage = totalPages > 0 ? Math.min(page, totalPages) : page - 1;
          await loadMyUploads(Math.max(1, nextPage));
        }
      } catch (e) {
        setListError(e instanceof Error ? e.message : 'Không xóa được bản ghi upload.');
      } finally {
        setDeletingUploadId(null);
      }
    },
    [loadMyUploads],
  );

  useEffect(() => {
    void loadMyUploads(1);
  }, [loadMyUploads]);

  const resetSearch = () => {
    setSearchName('');
    setSearchProvince('');
    setSearchDistrict('');
    setSearchWard('');
    setSearchYear('');
    setSearchFileExt('');
    setSearchUploadedFrom('');
    setSearchUploadedTo('');
    setSearchLimit('20');
    setSearchUploadedByAccountId('');
    void loadMyUploads(1);
  };

  const resetUploadForm = () => {
    setPickedFile(null);
    setDcType(DC_TYPE.LE);
    setProvinceId('');
    setDistrictId('');
    setWardId('');
    setWard('');
    setYear(String(currentYear));
    setCentral('');
    setZoneWide(3);
    setLevelLabel([13, 2, 4, 50]);
    setLevelBorder([10, 31, 32, 23]);
    setLevelUpload(mergeUploadLevels([13, 2, 4, 50], [10, 31, 32, 23]));
    setProvinceNewId('');
    setProvinceNewid('');
    setWardNewId('');
    setUploadedByEmail(currentUser.email || '');
    setUploadedByName(currentUser.fullname || '');
    setMetadata('');
    setSubmitError(null);
  };

  const submitImport = async () => {
    if (!pickedFile) {
      setSubmitError('Vui lòng chọn tập tin DGN/DXF.');
      return;
    }
    if (!provinceId.trim()) {
      setSubmitError('Vui lòng chọn tỉnh/thành phố.');
      return;
    }
    if (locationMode === 'old' && !districtId.trim()) {
      setSubmitError('Vui lòng chọn quận/huyện.');
      return;
    }
    if (!wardId.trim()) {
      setSubmitError('Vui lòng chọn xã/phường.');
      return;
    }
    const yearTrimmed = year.trim();
    if (!yearTrimmed) {
      setSubmitError('Vui lòng nhập năm.');
      return;
    }
    const parsedYear = Number(yearTrimmed);
    if (!Number.isInteger(parsedYear) || parsedYear < 2000 || parsedYear > 3000) {
      setSubmitError('Năm không hợp lệ (2000-3000).');
      return;
    }
    const centralTrimmed = central.trim();
    if (!centralTrimmed) {
      setSubmitError('Vui lòng nhập kinh tuyến trục (central).');
      return;
    }
    const parsedCentral = Number(centralTrimmed);
    if (!Number.isFinite(parsedCentral)) {
      setSubmitError('Giá trị central không hợp lệ.');
      return;
    }
    if (!levelLabel.length || !levelBorder.length) {
      setSubmitError('Vui lòng chọn ít nhất 1 level cho label và border.');
      return;
    }
    if (!levelUpload.length) {
      setSubmitError('Vui lòng chọn ít nhất 1 level upload.');
      return;
    }

    const fileExt = fileExtension(pickedFile.name);
    if (dcType === DC_TYPE.TONG && fileExt !== 'dgn') {
      setSubmitError('DC tổng chỉ áp dụng cho file .dgn V8.');
      return;
    }
    if (dcType === DC_TYPE.ZIP && fileExt !== 'zip') {
      setSubmitError('Loại ZIP chỉ áp dụng cho file .zip.');
      return;
    }
    if (dcType === DC_TYPE.LE && fileExt === 'zip') {
      setSubmitError('File .zip cần chọn loại ZIP (nhiều DC lẻ).');
      return;
    }

    setSubmitError(null);
    setSubmitSuccess(null);
    setIsUploading(true);
    try {
      const resolvedProvinceNewId = provinceId;
      const resolvedWardNewId = wardId;
      const { address, address_new } = buildUploadLocationAddresses(
        locationMode,
        provinceId,
        districtId,
        wardId,
        ward,
        provinceOptions,
        uploadDistrictOptions,
        uploadWardOptions,
      );

      await postDgnImport({
        file: pickedFile,
        dcType,
        year: parsedYear,
        central: parsedCentral,
        zoneWide,
        level_upload: levelUpload.map((level) => String(level)),
        level_label: levelLabel.map((level) => String(level)),
        level_border: levelBorder.map((level) => String(level)),
        provinceId,
        districtId,
        wardId,
        ssn: locationMode === 'new',
        provinceNewId: resolvedProvinceNewId,
        wardNewId: resolvedWardNewId,
        uploadedByEmail,
        uploadedByName,
        metadata,
        address,
        address_new,
      });

      setSubmitSuccess('Đã gửi dữ liệu import thành công.');
      setShowUploadModal(false);
      resetUploadForm();
      void loadMyUploads(1);
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : 'Không thể gọi API import.',
      );
    } finally {
      setIsUploading(false);
    }
  };

  const fileCount = uploadListPagination.total;

  return {
    files,
    showUploadModal,
    isUploading,
    submitError,
    submitSuccess,
    locationMode,
    locationLoading,
    locationOptionsBusy,
    locationError,
    provinceOptions,
    searchDistrictOptions,
    searchWardOptions,
    uploadDistrictOptions,
    uploadWardOptions,
    searchName,
    searchProvince,
    searchDistrict,
    searchWard,
    searchYear,
    searchFileExt,
    searchUploadedFrom,
    searchUploadedTo,
    searchLimit,
    searchUploadedByAccountId,
    uploadListPagination,
    listLoading,
    listError,
    deletingUploadId,
    deleteMyFileUploadRow,
    enableOrgMemberUploadFilter,
    organizationMembers,
    orgMembersLoading,
    organizationOwnerAccountId: organizationOwnerForPicker?.accountId ?? null,
    pickedFile,
    dcType,
    provinceId,
    districtId,
    wardId,
    ward,
    year,
    central,
    zoneWide,
    levelUpload,
    levelLabel,
    levelBorder,
    provinceNewId,
    provinceNewid,
    wardNewId,
    uploadedByEmail,
    uploadedByName,
    metadata,
    filteredFiles: files,
    fileCount,
    setFiles,
    setShowUploadModal,
    setSubmitError,
    setSubmitSuccess,
    setLocationMode,
    setSearchName,
    setSearchProvince,
    setSearchDistrict,
    setSearchWard,
    setSearchYear,
    setSearchFileExt,
    setSearchUploadedFrom,
    setSearchUploadedTo,
    setSearchLimit,
    setSearchUploadedByAccountId,
    loadMyUploads,
    setPickedFile,
    setDcType,
    setProvinceId,
    setDistrictId,
    setWardId,
    setWard,
    setYear,
    setCentral,
    setZoneWide,
    setLevelUpload,
    setLevelLabel,
    setLevelBorder,
    setProvinceNewId,
    setProvinceNewid,
    setWardNewId,
    setUploadedByEmail,
    setUploadedByName,
    setMetadata,
    resetSearch,
    resetUploadForm,
    submitImport,
  };
}

export type UseImportWizardStateResult = ReturnType<typeof useImportWizardState>;
