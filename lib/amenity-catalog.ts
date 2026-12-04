/** Catalog tiện ích trọ — quản lý bởi admin, dùng trên form đăng tin */

export type AmenityCatalogItem = {
  id: string;
  /** Giá trị lưu vào listing.amenities */
  label: string;
  hint?: string;
  sortOrder: number;
  active: boolean;
};

export type AmenityCatalogGroup = {
  id: string;
  label: string;
  description?: string;
  sortOrder: number;
  active: boolean;
  items: AmenityCatalogItem[];
};

/** Tiện ích đặc biệt (chip amber trên form) — có điểm ưu tiên maps */
export type AmenitySpecialItem = {
  id: string;
  label: string;
  hint?: string;
  /** Điểm cộng vào mapPriority khi tin chọn thuộc tính này */
  mapPriority: number;
  sortOrder: number;
  active: boolean;
  /**
   * newly_built: đánh dấu tin "trọ mới xây" (isNewlyBuilt)
   * none: chỉ là thuộc tính đặc biệt + ưu tiên maps
   */
  role: 'newly_built' | 'none';
};

/** Điều kiện thuê dạng cặp Có / Không / Chưa nêu */
export type AmenityRentalPair = {
  id: string;
  label: string;
  allowLabel: string;
  denyLabel: string;
  /** Giá trị lưu khi chọn “có/cho phép” */
  allow: string;
  /** Giá trị lưu khi chọn “không” */
  deny: string;
  sortOrder: number;
  active: boolean;
};

/** Ưu tiên đối tượng — chọn nhiều; cùng exclusiveGroup thì loại trừ lẫn nhau */
export type AmenityRentalPreference = {
  id: string;
  label: string;
  sortOrder: number;
  active: boolean;
  exclusiveGroup?: string;
};

export type AmenityCatalog = {
  version: 1;
  updatedAt: string;
  groups: AmenityCatalogGroup[];
  specials: AmenitySpecialItem[];
  rentalPairs: AmenityRentalPair[];
  rentalPreferences: AmenityRentalPreference[];
};

export const DEFAULT_SPECIAL_AMENITIES: AmenitySpecialItem[] = [
  {
    id: 'sp_newly_built',
    label: 'Trọ mới xây',
    hint: 'Ưu tiên nổi bật trên maps',
    mapPriority: 100,
    sortOrder: 0,
    active: true,
    role: 'newly_built',
  },
  {
    id: 'sp_shared',
    label: 'Ở ghép',
    hint: 'Tìm bạn ở chung phòng / căn',
    mapPriority: 40,
    sortOrder: 1,
    active: true,
    role: 'none',
  },
  {
    id: 'sp_pass',
    label: 'Pass trọ',
    hint: 'Sang nhượng hợp đồng đang thuê',
    mapPriority: 40,
    sortOrder: 2,
    active: true,
    role: 'none',
  },
];

export const DEFAULT_RENTAL_PAIRS: AmenityRentalPair[] = [
  {
    id: 'curfew',
    label: 'Giờ giấc',
    allowLabel: 'Tự do',
    denyLabel: 'Giới hạn giờ',
    allow: 'Giờ giấc tự do',
    deny: 'Giới hạn giờ',
    sortOrder: 0,
    active: true,
  },
  {
    id: 'pets',
    label: 'Nuôi thú cưng',
    allowLabel: 'Cho nuôi',
    denyLabel: 'Không cho nuôi',
    allow: 'Cho nuôi thú cưng',
    deny: 'Không cho nuôi thú cưng',
    sortOrder: 1,
    active: true,
  },
  {
    id: 'smoking',
    label: 'Hút thuốc',
    allowLabel: 'Được hút',
    denyLabel: 'Không hút',
    allow: 'Được hút thuốc',
    deny: 'Không hút thuốc',
    sortOrder: 2,
    active: true,
  },
  {
    id: 'landlord',
    label: 'Chung chủ',
    allowLabel: 'Không chung chủ',
    denyLabel: 'Chung chủ',
    allow: 'Không chung chủ',
    deny: 'Chung chủ',
    sortOrder: 3,
    active: true,
  },
];

export const DEFAULT_RENTAL_PREFERENCES: AmenityRentalPreference[] = [
  { id: 'pref_student', label: 'Chỉ cho sinh viên', sortOrder: 0, active: true },
  { id: 'pref_female', label: 'Chỉ cho nữ', sortOrder: 1, active: true, exclusiveGroup: 'gender' },
  { id: 'pref_male', label: 'Chỉ cho nam', sortOrder: 2, active: true, exclusiveGroup: 'gender' },
  { id: 'pref_zone_f', label: 'Khu nữ riêng', sortOrder: 3, active: true, exclusiveGroup: 'zone' },
  { id: 'pref_zone_m', label: 'Khu nam riêng', sortOrder: 4, active: true, exclusiveGroup: 'zone' },
  { id: 'pref_worker', label: 'Ưu tiên người đi làm', sortOrder: 5, active: true },
];

/** Seed mặc định (đồng bộ với AMENITY_GROUPS ban đầu) */
export const DEFAULT_AMENITY_CATALOG: AmenityCatalog = {
  version: 1,
  updatedAt: new Date(0).toISOString(),
  specials: structuredClone(DEFAULT_SPECIAL_AMENITIES),
  rentalPairs: structuredClone(DEFAULT_RENTAL_PAIRS),
  rentalPreferences: structuredClone(DEFAULT_RENTAL_PREFERENCES),
  groups: [
    {
      id: 'equipment',
      label: 'Thiết bị',
      description: 'Tiện nghi trong phòng và đồ gia dụng',
      sortOrder: 0,
      active: true,
      items: [
        { id: 'ac', label: 'Máy lạnh', sortOrder: 0, active: true },
        { id: 'private_wc', label: 'WC riêng', sortOrder: 1, active: true },
        { id: 'water_heater', label: 'Nóng lạnh', sortOrder: 2, active: true },
        { id: 'wifi', label: 'Wifi', sortOrder: 3, active: true },
        { id: 'balcony', label: 'Ban công', sortOrder: 4, active: true },
        { id: 'wardrobe', label: 'Tủ quần áo', sortOrder: 5, active: true },
        { id: 'bed', label: 'Giường / nệm', sortOrder: 6, active: true },
        { id: 'kitchen', label: 'Bếp', sortOrder: 7, active: true },
        { id: 'fridge', label: 'Tủ lạnh', sortOrder: 8, active: true },
        { id: 'washer', label: 'Máy giặt', sortOrder: 9, active: true },
        { id: 'washer_shared', label: 'Máy giặt chung', sortOrder: 10, active: true },
        { id: 'table', label: 'Bàn ghế', sortOrder: 11, active: true },
      ],
    },
    {
      id: 'building',
      label: 'Khu vực & an ninh',
      description: 'Tiện ích chung / bảo vệ',
      sortOrder: 1,
      active: true,
      items: [
        { id: 'parking', label: 'Chỗ để xe', sortOrder: 0, active: true },
        { id: 'camera', label: 'Camera', sortOrder: 1, active: true },
        { id: 'security', label: 'Bảo vệ', sortOrder: 2, active: true },
        { id: 'elevator', label: 'Thang máy', sortOrder: 3, active: true },
      ],
    },
  ],
};

export function slugifyAmenityId(raw: string) {
  return (
    raw
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 48) || `item_${Date.now().toString(36)}`
  );
}

export function createAmenityGroupId(label: string) {
  const base = slugifyAmenityId(label) || 'group';
  return `g_${base}_${Date.now().toString(36).slice(-4)}`;
}

export function createAmenityItemId(label: string) {
  const base = slugifyAmenityId(label) || 'item';
  return `a_${base}_${Date.now().toString(36).slice(-4)}`;
}

export function createAmenitySpecialId(label: string) {
  const base = slugifyAmenityId(label) || 'special';
  return `sp_${base}_${Date.now().toString(36).slice(-4)}`;
}

export function createRentalPairId(label: string) {
  const base = slugifyAmenityId(label) || 'pair';
  return `rp_${base}_${Date.now().toString(36).slice(-4)}`;
}

export function createRentalPreferenceId(label: string) {
  const base = slugifyAmenityId(label) || 'pref';
  return `pf_${base}_${Date.now().toString(36).slice(-4)}`;
}

/** Nhóm + item đang bật, đã sắp xếp — dùng trên form đăng tin */
export function getActiveAmenityGroups(catalog: AmenityCatalog): AmenityCatalogGroup[] {
  return [...catalog.groups]
    .filter((g) => g.active)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((g) => ({
      ...g,
      items: [...g.items]
        .filter((item) => item.active)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    }))
    .filter((g) => g.items.length > 0);
}

export function getActiveSpecialAmenities(catalog: AmenityCatalog): AmenitySpecialItem[] {
  return [...(catalog.specials || [])]
    .filter((item) => item.active)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export function getActiveRentalPairs(catalog: AmenityCatalog): AmenityRentalPair[] {
  return [...(catalog.rentalPairs || [])]
    .filter((item) => item.active)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export function getActiveRentalPreferences(catalog: AmenityCatalog): AmenityRentalPreference[] {
  return [...(catalog.rentalPreferences || [])]
    .filter((item) => item.active)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export function listActiveAmenityLabels(catalog: AmenityCatalog): string[] {
  return getActiveAmenityGroups(catalog).flatMap((g) => g.items.map((item) => item.label));
}

/** Nhóm lọc public (browse/maps): Đặc biệt + các group admin đang bật */
export type AmenityFilterGroup = {
  id: string;
  label: string;
  items: string[];
};

export function buildAmenityFilterGroups(
  catalog: AmenityCatalog,
): AmenityFilterGroup[] {
  const specials = getActiveSpecialAmenities(catalog);
  const groups = getActiveAmenityGroups(catalog);
  const result: AmenityFilterGroup[] = [];
  if (specials.length > 0) {
    result.push({
      id: 'special',
      label: 'Đặc biệt',
      items: specials.map((item) => item.label),
    });
  }
  for (const group of groups) {
    result.push({
      id: group.id,
      label: group.label,
      items: group.items.map((item) => item.label),
    });
  }
  return result;
}

export function buildMarketingFilterLabels(catalog: AmenityCatalog): string[] {
  const base = [
    'Khoảng giá',
    'Diện tích',
    'Loại phòng',
    'Khu vực',
    'Đặt cọc',
    'Điện / nước',
    'Phí dịch vụ',
  ];
  const fromCatalog: string[] = [];
  const specials = getActiveSpecialAmenities(catalog);
  if (specials.length > 0) {
    fromCatalog.push('Tin đặc biệt');
  }
  for (const group of getActiveAmenityGroups(catalog)) {
    // Nhóm an ninh: ưu tiên nhãn ngắn trên marketing
    if (
      group.id === 'building' ||
      /an\s*ninh/i.test(group.label) ||
      /bảo\s*vệ/i.test(group.label)
    ) {
      fromCatalog.push('An ninh');
      continue;
    }
    fromCatalog.push(group.label);
  }
  // Giữ thứ tự: base + catalog, bỏ trùng
  const seen = new Set<string>();
  const out: string[] = [];
  for (const label of [...base.slice(0, 4), ...fromCatalog, ...base.slice(4)]) {
    if (seen.has(label)) continue;
    seen.add(label);
    out.push(label);
  }
  return out;
}

export function buildMarketingFilterSummary(catalog: AmenityCatalog): string {
  const specials = getActiveSpecialAmenities(catalog).map((s) => s.label);
  const securityGroup = getActiveAmenityGroups(catalog).find(
    (g) =>
      g.id === 'building' ||
      /an\s*ninh/i.test(g.label) ||
      /bảo\s*vệ/i.test(g.label),
  );
  const securityItems = (securityGroup?.items || [])
    .map((i) => i.label)
    .filter((label) => /camera|bảo\s*vệ|khóa|an\s*ninh/i.test(label));

  const parts = [
    'Đặt cọc, điện, nước, phí dịch vụ',
    securityItems.length
      ? `an ninh (${securityItems.join(', ')})`
      : 'an ninh',
    specials.length
      ? `tin đặc biệt (${specials.join(', ')})`
      : 'tin đặc biệt',
  ];
  return `${parts.join(', ')} được tách thành trường riêng để lọc và so sánh trực tiếp — không còn ẩn trong mô tả.`;
}

export function listActiveSpecialAmenityLabels(catalog: AmenityCatalog): string[] {
  return getActiveSpecialAmenities(catalog).map((item) => item.label);
}

export function computeMapPriorityFromSpecials(
  amenities: string[] | undefined,
  specials: AmenitySpecialItem[],
  opts?: { isNewlyBuilt?: boolean },
) {
  const set = new Set(amenities || []);
  let score = 0;
  for (const item of specials) {
    if (!item.active) continue;
    if (item.role === 'newly_built' && opts?.isNewlyBuilt) {
      score += item.mapPriority;
      continue;
    }
    if (set.has(item.label)) score += item.mapPriority;
  }
  return score;
}

export function isNewlyBuiltFromSpecials(
  amenities: string[] | undefined,
  specials: AmenitySpecialItem[],
) {
  const set = new Set(amenities || []);
  return specials.some((item) => item.active && item.role === 'newly_built' && set.has(item.label));
}

function normalizeSpecial(item: Partial<AmenitySpecialItem> | undefined, index: number): AmenitySpecialItem {
  const role = item?.role === 'newly_built' ? 'newly_built' : 'none';
  const label = String(item?.label || '').trim() || `Đặc biệt ${index + 1}`;
  return {
    id: String(item?.id || `sp_${index}`),
    label,
    hint: item?.hint ? String(item.hint).trim() : undefined,
    mapPriority: Number.isFinite(Number(item?.mapPriority))
      ? Math.max(0, Math.trunc(Number(item?.mapPriority)))
      : 0,
    sortOrder: Number.isFinite(Number(item?.sortOrder)) ? Number(item?.sortOrder) : index,
    active: item?.active !== false,
    role:
      role === 'newly_built' || label === 'Trọ mới xây'
        ? 'newly_built'
        : 'none',
  };
}

function normalizeRentalPair(
  item: Partial<AmenityRentalPair> | undefined,
  index: number,
): AmenityRentalPair {
  const label = String(item?.label || '').trim() || `Điều kiện ${index + 1}`;
  const allowLabel = String(item?.allowLabel || '').trim() || 'Có';
  const denyLabel = String(item?.denyLabel || '').trim() || 'Không';
  return {
    id: String(item?.id || `rp_${index}`),
    label,
    allowLabel,
    denyLabel,
    allow: String(item?.allow || '').trim() || `${label} — ${allowLabel}`,
    deny: String(item?.deny || '').trim() || `${label} — ${denyLabel}`,
    sortOrder: Number.isFinite(Number(item?.sortOrder)) ? Number(item?.sortOrder) : index,
    active: item?.active !== false,
  };
}

function normalizeRentalPreference(
  item: Partial<AmenityRentalPreference> | undefined,
  index: number,
): AmenityRentalPreference {
  const exclusiveGroup = item?.exclusiveGroup ? String(item.exclusiveGroup).trim() : undefined;
  return {
    id: String(item?.id || `pf_${index}`),
    label: String(item?.label || '').trim() || `Ưu tiên ${index + 1}`,
    sortOrder: Number.isFinite(Number(item?.sortOrder)) ? Number(item?.sortOrder) : index,
    active: item?.active !== false,
    exclusiveGroup: exclusiveGroup || undefined,
  };
}

export function normalizeAmenityCatalog(raw: unknown): AmenityCatalog {
  if (!raw || typeof raw !== 'object') {
    return structuredClone(DEFAULT_AMENITY_CATALOG);
  }
  const data = raw as Partial<AmenityCatalog>;
  if (!Array.isArray(data.groups) || data.groups.length === 0) {
    return structuredClone(DEFAULT_AMENITY_CATALOG);
  }

  const groups: AmenityCatalogGroup[] = data.groups.map((g, gi) => ({
    id: String(g?.id || `group_${gi}`),
    label: String(g?.label || `Nhóm ${gi + 1}`).trim() || `Nhóm ${gi + 1}`,
    description: g?.description ? String(g.description).trim() : undefined,
    sortOrder: Number.isFinite(Number(g?.sortOrder)) ? Number(g.sortOrder) : gi,
    active: g?.active !== false,
    items: Array.isArray(g?.items)
      ? g.items.map((item, ii) => ({
          id: String(item?.id || `item_${gi}_${ii}`),
          label: String(item?.label || '').trim() || `Tiện ích ${ii + 1}`,
          hint: item?.hint ? String(item.hint).trim() : undefined,
          sortOrder: Number.isFinite(Number(item?.sortOrder)) ? Number(item.sortOrder) : ii,
          active: item?.active !== false,
        }))
      : [],
  }));

  const specials: AmenitySpecialItem[] =
    Array.isArray(data.specials) && data.specials.length > 0
      ? data.specials.map((item, i) => normalizeSpecial(item, i))
      : structuredClone(DEFAULT_SPECIAL_AMENITIES);

  let seenNewly = false;
  for (const item of specials) {
    if (item.role === 'newly_built') {
      if (seenNewly) item.role = 'none';
      else seenNewly = true;
    }
  }

  const rentalPairs: AmenityRentalPair[] =
    Array.isArray(data.rentalPairs) && data.rentalPairs.length > 0
      ? data.rentalPairs.map((item, i) => normalizeRentalPair(item, i))
      : structuredClone(DEFAULT_RENTAL_PAIRS);

  const rentalPreferences: AmenityRentalPreference[] =
    Array.isArray(data.rentalPreferences) && data.rentalPreferences.length > 0
      ? data.rentalPreferences.map((item, i) => normalizeRentalPreference(item, i))
      : structuredClone(DEFAULT_RENTAL_PREFERENCES);

  return {
    version: 1,
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : new Date().toISOString(),
    groups,
    specials,
    rentalPairs,
    rentalPreferences,
  };
}

// ---------- Hiển thị tiện nghi trên trang chi tiết tin ----------

export type ListingAmenityGroup = {
  id: string;
  label: string;
  /** 'special' tô màu nổi bật (trọ mới xây, ở ghép…); 'rules' là nội quy / đối tượng thuê */
  tone: 'special' | 'default' | 'rules';
  items: string[];
};

const amenityKey = (s: string) => s.normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('vi');

/**
 * Xếp tiện nghi của tin theo cấu hình admin: Đặc biệt → từng nhóm (thứ tự nhóm / mục như cấu hình)
 * → Nội quy & đối tượng (cặp Có/Không, ưu tiên nam/nữ) → Khác (giá trị không có trong cấu hình,
 * giữ thứ tự người đăng). Mục / nhóm đã tắt vẫn xếp đúng chỗ vì tin cũ có thể còn giá trị đó. Bỏ nhóm rỗng.
 *
 * Khớp theo nhãn (không phân biệt hoa thường). Tin cũ lưu nhãn trước khi admin đổi tên
 * ("Nóng lạnh" → "Máy nóng lạnh", "Camera" → "Camera 24/7") → khớp mục đầu tiên có chứa trọn cụm từ đó.
 * Chỉ dùng để xếp nhóm / thứ tự — chip vẫn hiện đúng chữ người đăng đã chọn.
 */
export function groupListingAmenities(amenities: string[], catalog: AmenityCatalog): ListingAmenityGroup[] {
  const bySort = <T extends { sortOrder: number }>(list: T[]) => [...list].sort((a, b) => a.sortOrder - b.sortOrder);
  const sections: Array<Omit<ListingAmenityGroup, 'items'> & { labels: string[] }> = [
    { id: 'special', label: 'Đặc biệt', tone: 'special', labels: bySort(catalog.specials).map((s) => s.label) },
    ...bySort(catalog.groups).map((g) => ({
      id: g.id,
      label: g.label,
      tone: 'default' as const,
      labels: bySort(g.items).map((i) => i.label),
    })),
    {
      id: 'rules',
      label: 'Nội quy & đối tượng',
      tone: 'rules',
      labels: [
        ...bySort(catalog.rentalPairs).flatMap((p) => [p.allow, p.deny]),
        ...bySort(catalog.rentalPreferences).map((p) => p.label),
      ],
    },
  ];
  // Vị trí (nhóm, thứ tự) của từng nhãn cấu hình, theo đúng thứ tự hiển thị
  const slots: Array<{ key: string; section: number; order: number }> = [];
  sections.forEach((sec, si) =>
    sec.labels.forEach((l, li) => slots.push({ key: amenityKey(l), section: si, order: li })),
  );
  const exact = new Map<string, (typeof slots)[number]>();
  for (const slot of slots) if (!exact.has(slot.key)) exact.set(slot.key, slot);

  const placed: Array<Array<{ value: string; order: number }>> = sections.map(() => []);
  const other: string[] = [];
  const seen = new Set<string>();
  for (const raw of amenities) {
    const value = raw.trim();
    const key = amenityKey(value);
    if (!value || seen.has(key)) continue;
    seen.add(key);
    const slot = exact.get(key) ?? slots.find((s) => ` ${s.key} `.includes(` ${key} `));
    if (slot) placed[slot.section].push({ value, order: slot.order });
    else other.push(value);
  }

  const out: ListingAmenityGroup[] = sections.map((sec, si) => ({
    id: sec.id,
    label: sec.label,
    tone: sec.tone,
    items: placed[si].sort((a, b) => a.order - b.order).map((x) => x.value),
  }));
  out.push({ id: 'other', label: 'Khác', tone: 'default', items: other });
  return out.filter((g) => g.items.length > 0);
}
