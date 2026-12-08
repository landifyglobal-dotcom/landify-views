import type { ListingZoneFields } from '@/lib/listing-zones';
/** khach = Khách lẻ (mặc định, chưa xác thực chủ nhà / môi giới) */
export type RoomListingPosterType = 'chu_nha' | 'moi_gioi' | 'dang_thue' | 'khach';

export type SampleRoomListing = {
  id: string;
  /** Mã tin (unique) */
  code?: string;
  /** Tiêu đề không dấu — SEO */
  slug?: string;
  title: string;
  price: number;
  area: number;
  roomType: string;
  /** Id loại phòng — dùng so sánh giá thị trường */
  roomTypeId?: number;
  district: string;
  /** Id quận/huyện — dùng so sánh giá theo khu vực */
  districtId?: number;
  ward: string;
  /** Mã xã/phường (ma_xa) — trùng wardId DB */
  wardId?: string;
  /** FK road_name — cung đường gắn với tin */
  roadNameId?: string;
  /** Tên cung đường (denormalized hiển thị) */
  roadName?: string;
  address: string;
  lat: number;
  lng: number;
  /**
   * Ẩn vị trí (backend database/040): 0 công khai · 1 ẩn số nhà · 2 chỉ tên đường.
   * Mức > 0: lat/lng là ghim ước tính trên tuyến đường, vẽ vòng tròn bán kính privacyRadiusM.
   */
  privacyLevel?: 0 | 1 | 2;
  privacyRadiusM?: number;
  /** Mức ẩn đang chờ tính ghim công khai → không có toạ độ, không vẽ lên bản đồ */
  locationPending?: boolean;
  amenities: string[];
  deposit: number;
  electricPrice: number;
  waterPrice: number;
  serviceFee: number;
  posterType: RoomListingPosterType;
  verifiedBroker?: boolean;
  /** Chủ tin đã check-in GPS tại phòng — huy hiệu "Đã xác thực vị trí" */
  locationVerified?: boolean;
  locationVerifiedAt?: string | null;
  /** Văn bản thuần (SEO, thẻ tin, tìm kiếm) */
  description: string;
  /** Bản có thẻ định dạng; chỉ có khi tin dùng định dạng */
  descriptionRich?: string;
  images: string[];
  bedrooms?: number;
  bathrooms?: number;
  /** Điều kiện thuê (lib/rental-terms.ts) — null/undefined = không nêu */
  minLeaseMonths?: number | null;
  depositMonths?: number | null;
  maxOccupants?: number | null;
  floor?: string;
  /** Kích thước phòng (m) — tuỳ chọn; `area` là diện tích sử dụng */
  roomLength?: number;
  roomWidth?: number;
  /** Diện tích phòng (m²) — mặc định dài × rộng, người đăng có thể chỉnh */
  roomArea?: number;
  availableFrom?: string;
  postedAt: string;
  expiresAt: string;
  contactName: string;
  contactPhone: string;
  /** Ảnh đại diện tài khoản chủ tin (từ profile) */
  contactAvatarUrl?: string | null;
  /** Số tin đang hiển thị của người đăng */
  ownerListingCount?: number;
  /** Account id chủ tin — dùng nội bộ */
  ownerAccountId?: number;
  /** Mã định danh công khai 20 ký tự của người đăng */
  ownerPublicCode?: string | null;
  /** Cấp xác thực môi giới của người đăng: 0 chưa, 1 đã xác thực, 2 nâng cao */
  ownerBrokerLevel?: number;
  /** Số lần gia hạn / làm mới gần nhất — maps dùng để xếp ưu tiên hiển thị */
  renewalCount?: number;
  refreshedAt?: string | null;
  /** Lần cập nhật gần nhất (ISO) — chỉ có ở dữ liệu trang chi tiết */
  updatedAt?: string;
  /** Điểm chất lượng tin (0–100) */
  qualityScore?: number;
  /** Điểm uy tín người đăng (0–100) */
  posterReputation?: number;
  nearby: string[];
  /** Video phòng tải lên Landify (1 video / tin) */
  videoUrl?: string;
  /** Link video review TikTok / YouTube */
  reviewLinks?: Array<{ platform: 'tiktok' | 'youtube'; url: string }>;
  /** Có video (tải lên hoặc link YouTube / TikTok) — nhãn "Video" + bộ lọc "Có video" */
  hasVideo?: boolean;
} & ListingZoneFields;

/** Tọa độ mẫu quanh trung tâm TP. Cần Thơ (Ninh Kiều / Xuân Khánh / Cái Răng). */
export const CAN_THO_MAP_CENTER = {
  lat: 10.0452,
  lng: 105.7469,
  zoom: 13,
} as const;

/**
 * Khung giới hạn di chuyển bản đồ — TP. Cần Thơ (103 phường/xã, sau sáp nhập).
 * Bbox thực tế từ data/geo/xa_phuong_cantho.geojson: [105.2258, 9.2452, 106.2982, 10.3250],
 * nới thêm ~0.08° (~9 km) để ranh giới không dính sát mép khung nhìn.
 * Định dạng Mapbox: [[west, south], [east, north]].
 */
export const CAN_THO_MAP_MAX_BOUNDS: [[number, number], [number, number]] = [
  [105.14, 9.16],
  [106.38, 10.41],
];

/** Zoom nhỏ nhất cho phép (kết hợp maxBounds để không thu nhỏ ra ngoài vùng Cần Thơ). */
export const CAN_THO_MAP_MIN_ZOOM = 6.5;

const IMG = {
  room1: 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=80',
  room2: 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1200&q=80',
  room3: 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1200&q=80',
  room4: 'https://images.unsplash.com/photo-1493809842364-78817add7ffb?auto=format&fit=crop&w=1200&q=80',
  room5: 'https://images.unsplash.com/photo-1484154218962-a197022b5858?auto=format&fit=crop&w=1200&q=80',
  room6: 'https://images.unsplash.com/photo-1554995207-c18c203602cb?auto=format&fit=crop&w=1200&q=80',
  room7: 'https://images.unsplash.com/photo-1560185127-6ed189bf02f4?auto=format&fit=crop&w=1200&q=80',
  room8: 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1200&q=80',
} as const;

export const SAMPLE_ROOM_LISTINGS: SampleRoomListing[] = [
  {
    id: 'ct-001',
    title: 'Phòng trọ gần ĐH Cần Thơ — có máy lạnh',
    price: 2_200_000,
    area: 22,
    roomType: 'Phòng đơn',
    district: 'Ninh Kiều',
    ward: 'Xuân Khánh',
    address: 'Đường 3/2, P. Xuân Khánh, Q. Ninh Kiều',
    lat: 10.0298,
    lng: 105.7682,
    amenities: ['Máy lạnh', 'WC riêng', 'Wifi', 'Chỗ để xe'],
    deposit: 2_200_000,
    electricPrice: 3_500,
    waterPrice: 20_000,
    serviceFee: 50_000,
    posterType: 'chu_nha',
    description:
      'Phòng khép kín, máy lạnh, WC riêng, wifi ổn định. Cách cổng chính ĐH Cần Thơ khoảng 800m, tiện đi học. Khu vực an ninh, giờ giấc linh hoạt. Ưu tiên sinh viên / người đi làm sạch sẽ.',
    images: [IMG.room1, IMG.room2, IMG.room3],
    bedrooms: 1,
    bathrooms: 1,
    floor: 'Tầng 2',
    availableFrom: '2026-07-15',
    postedAt: '2026-07-01',
    expiresAt: '2026-07-31',
    contactName: 'Anh Minh',
    contactPhone: '0901 234 567',
    nearby: ['ĐH Cần Thơ 0.8 km', 'Chợ Xuân Khánh 0.5 km', 'Siêu thị 1.2 km'],
  },
  {
    id: 'ct-002',
    title: 'Studio full nội thất — gần bến Ninh Kiều',
    price: 3_500_000,
    area: 28,
    roomType: 'Studio',
    district: 'Ninh Kiều',
    ward: 'Tân An',
    address: 'Hai Bà Trưng, P. Tân An, Q. Ninh Kiều',
    lat: 10.0345,
    lng: 105.7831,
    amenities: ['Máy lạnh', 'Nóng lạnh', 'Bếp', 'Tủ lạnh'],
    deposit: 3_500_000,
    electricPrice: 4_000,
    waterPrice: 25_000,
    serviceFee: 100_000,
    posterType: 'moi_gioi',
    verifiedBroker: true,
    description:
      'Studio đầy đủ nội thất: giường, tủ, bếp, tủ lạnh, máy lạnh, nóng lạnh. View thoáng, gần bến Ninh Kiều và trung tâm. Phù hợp cặp đôi hoặc người đi làm. Hỗ trợ xem phòng nhanh.',
    images: [IMG.room2, IMG.room4, IMG.room5, IMG.room1],
    bedrooms: 1,
    bathrooms: 1,
    floor: 'Tầng 5',
    availableFrom: '2026-07-10',
    postedAt: '2026-06-28',
    expiresAt: '2026-07-28',
    contactName: 'Chị Hằng (MG)',
    contactPhone: '0912 888 333',
    nearby: ['Bến Ninh Kiều 0.6 km', 'Chợ đêm 0.7 km', 'Bệnh viện 1.5 km'],
  },
  {
    id: 'ct-003',
    title: 'Ở ghép 1 nữ — gần ĐH Nam Cần Thơ',
    price: 1_400_000,
    area: 18,
    roomType: 'Ở ghép',
    district: 'Cái Răng',
    ward: 'Lê Bình',
    address: 'Nguyễn Văn Cừ nối dài, P. Lê Bình, Q. Cái Răng',
    lat: 10.0156,
    lng: 105.7604,
    amenities: ['Wifi', 'WC riêng', 'Máy giặt chung', 'Ở ghép'],
    deposit: 700_000,
    electricPrice: 3_500,
    waterPrice: 18_000,
    serviceFee: 40_000,
    posterType: 'chu_nha',
    description:
      'Tìm 1 bạn nữ ở ghép, phòng sạch sẽ, WC riêng, có máy giặt chung. Gần ĐH Nam Cần Thơ, thuận tiện đi lại. Ưu tiên sinh viên năm 2 trở lên, không nuôi thú cưng.',
    images: [IMG.room3, IMG.room6],
    bedrooms: 1,
    bathrooms: 1,
    floor: 'Tầng 1',
    availableFrom: '2026-07-20',
    postedAt: '2026-07-05',
    expiresAt: '2026-08-04',
    contactName: 'Bạn Lan',
    contactPhone: '0933 111 222',
    nearby: ['ĐH Nam Cần Thơ 1 km', 'Siêu thị 0.9 km', 'Chợ Lê Bình 1.3 km'],
  },
  {
    id: 'ct-004',
    title: 'Phòng khép kín — gần chợ An Hòa',
    price: 1_800_000,
    area: 20,
    roomType: 'Phòng đơn',
    district: 'Ninh Kiều',
    ward: 'An Hòa',
    address: 'Trần Hưng Đạo, P. An Hòa, Q. Ninh Kiều',
    lat: 10.0412,
    lng: 105.7598,
    amenities: ['WC riêng', 'Chỗ để xe', 'Giờ giấc tự do'],
    deposit: 1_800_000,
    electricPrice: 3_800,
    waterPrice: 20_000,
    serviceFee: 30_000,
    posterType: 'chu_nha',
    description:
      'Phòng khép kín gần chợ An Hòa, thuận tiện mua sắm. Có chỗ để xe miễn phí, giờ giấc tự do. Điện nước tính theo đồng hồ, minh bạch.',
    images: [IMG.room4, IMG.room7, IMG.room2],
    bedrooms: 1,
    bathrooms: 1,
    floor: 'Tầng 3',
    availableFrom: '2026-07-12',
    postedAt: '2026-07-02',
    expiresAt: '2026-08-01',
    contactName: 'Chú Hùng',
    contactPhone: '0987 654 321',
    nearby: ['Chợ An Hòa 0.3 km', 'Trường THCS 0.8 km', 'Siêu thị 1.1 km'],
  },
  {
    id: 'ct-005',
    title: 'Căn hộ mini 1PN — gần Vincom Xuân Khánh',
    price: 4_200_000,
    area: 35,
    roomType: 'Căn hộ mini',
    district: 'Ninh Kiều',
    ward: 'Xuân Khánh',
    address: 'Mậu Thân, P. Xuân Khánh, Q. Ninh Kiều',
    lat: 10.0271,
    lng: 105.7725,
    amenities: ['Máy lạnh', 'Bếp', 'Ban công', 'Thang máy'],
    deposit: 4_200_000,
    electricPrice: 3_500,
    waterPrice: 22_000,
    serviceFee: 150_000,
    posterType: 'moi_gioi',
    verifiedBroker: true,
    description:
      'Căn hộ mini 1 phòng ngủ, có ban công và thang máy. Full nội thất cơ bản, gần Vincom Xuân Khánh. Phù hợp gia đình nhỏ hoặc cặp đôi. Hỗ trợ xem nhà trong ngày.',
    images: [IMG.room5, IMG.room1, IMG.room8, IMG.room3],
    bedrooms: 1,
    bathrooms: 1,
    floor: 'Tầng 8',
    availableFrom: '2026-07-08',
    postedAt: '2026-06-25',
    expiresAt: '2026-07-25',
    contactName: 'Anh Khoa (MG)',
    contactPhone: '0909 777 888',
    nearby: ['Vincom Xuân Khánh 0.4 km', 'ĐH Cần Thơ 1.5 km', 'Bệnh viện 2 km'],
  },
  {
    id: 'ct-006',
    title: 'Phòng giá rẻ sinh viên — gần ĐH Y Dược',
    price: 1_500_000,
    area: 16,
    roomType: 'Phòng đơn',
    district: 'Ninh Kiều',
    ward: 'An Khánh',
    address: 'Nguyễn Văn Cừ, P. An Khánh, Q. Ninh Kiều',
    lat: 10.0458,
    lng: 105.7669,
    amenities: ['Wifi', 'WC riêng', 'Chỗ để xe'],
    deposit: 1_500_000,
    electricPrice: 3_500,
    waterPrice: 15_000,
    serviceFee: 20_000,
    posterType: 'chu_nha',
    description:
      'Phòng giá rẻ dành cho sinh viên gần ĐH Y Dược. Wifi sẵn, WC riêng, chỗ để xe. Phòng đơn giản, sạch sẽ, phù hợp ngân sách sinh viên.',
    images: [IMG.room6, IMG.room3],
    bedrooms: 1,
    bathrooms: 1,
    floor: 'Tầng 1',
    availableFrom: '2026-07-18',
    postedAt: '2026-07-04',
    expiresAt: '2026-08-03',
    contactName: 'Cô Mai',
    contactPhone: '0977 222 111',
    nearby: ['ĐH Y Dược 0.7 km', 'Chợ An Khánh 0.9 km', 'Siêu thị 1.4 km'],
  },
  {
    id: 'ct-007',
    title: 'Phòng trọ mới xây — khu Cái Răng',
    price: 2_000_000,
    area: 24,
    roomType: 'Phòng đơn',
    district: 'Cái Răng',
    ward: 'Hưng Phú',
    address: 'Quốc lộ 1A, P. Hưng Phú, Q. Cái Răng',
    lat: 10.0024,
    lng: 105.7876,
    amenities: ['Máy lạnh', 'WC riêng', 'Nóng lạnh', 'Wifi'],
    deposit: 2_000_000,
    electricPrice: 3_500,
    waterPrice: 20_000,
    serviceFee: 50_000,
    posterType: 'chu_nha',
    description:
      'Dãy trọ mới xây tại Cái Răng, phòng rộng 24m², máy lạnh + nóng lạnh. Khu vực yên tĩnh, thuận đường về trung tâm và các KCN.',
    images: [IMG.room7, IMG.room5, IMG.room4],
    bedrooms: 1,
    bathrooms: 1,
    floor: 'Tầng trệt',
    availableFrom: '2026-07-11',
    postedAt: '2026-07-01',
    expiresAt: '2026-07-31',
    contactName: 'Anh Tuấn',
    contactPhone: '0966 555 444',
    nearby: ['Chợ Hưng Phú 1 km', 'Trạm xe buýt 0.4 km', 'Siêu thị 1.8 km'],
  },
  {
    id: 'ct-008',
    title: 'Sang nhượng phòng gần cầu Cần Thơ',
    price: 1_900_000,
    area: 20,
    roomType: 'Phòng đơn',
    district: 'Cái Răng',
    ward: 'Ba Láng',
    address: 'Võ Nguyên Giáp, P. Ba Láng, Q. Cái Răng',
    lat: 10.0089,
    lng: 105.8012,
    amenities: ['Máy lạnh', 'WC riêng', 'Chỗ để xe', 'Pass trọ'],
    deposit: 1_000_000,
    electricPrice: 3_800,
    waterPrice: 20_000,
    serviceFee: 40_000,
    posterType: 'chu_nha',
    description:
      'Sang nhượng phòng đang thuê gần cầu Cần Thơ do chuyển công tác. Cọc còn lại 1 tháng, nội thất để lại: máy lạnh, giường, tủ. Nhận phòng ngay.',
    images: [IMG.room8, IMG.room2, IMG.room6],
    bedrooms: 1,
    bathrooms: 1,
    floor: 'Tầng 2',
    availableFrom: '2026-07-09',
    postedAt: '2026-07-03',
    expiresAt: '2026-08-02',
    contactName: 'Anh Phong',
    contactPhone: '0944 333 222',
    nearby: ['Cầu Cần Thơ 1.2 km', 'Trạm xăng 0.5 km', 'Chợ Ba Láng 1 km'],
  },
];

export const POSTER_TYPE_LABEL: Record<RoomListingPosterType, string> = {
  chu_nha: 'Chủ nhà',
  moi_gioi: 'Môi giới',
  // Quy ước: người có nhu cầu pass trọ / share phòng đều hiển thị là Khách lẻ
  dang_thue: 'Khách lẻ',
  khach: 'Khách lẻ',
};

/** Chuẩn hóa posterType cũ (o_ghep) → phân loại người dùng */
export function normalizePosterType(raw: string | undefined | null): RoomListingPosterType {
  if (raw === 'moi_gioi') return 'moi_gioi';
  if (raw === 'dang_thue') return 'dang_thue';
  if (raw === 'chu_nha') return 'chu_nha';
  return 'khach';
}

export function formatVnd(value: number): string {
  return new Intl.NumberFormat('vi-VN').format(value) + 'đ';
}

export function getSampleListingById(id: string): SampleRoomListing | undefined {
  return SAMPLE_ROOM_LISTINGS.find((item) => item.id === id);
}

export function formatListingDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

/** Hiển thị nhận phòng: ngay hoặc từ ngày … trở đi */
export function formatAvailableFromLabel(availableFrom?: string, today = new Date()): string {
  if (!availableFrom) return '—';
  const raw = availableFrom.slice(0, 10);
  const d = new Date(`${raw}T00:00:00`);
  if (Number.isNaN(d.getTime())) return availableFrom;

  const todayStart = new Date(today);
  todayStart.setHours(0, 0, 0, 0);
  if (d.getTime() <= todayStart.getTime()) {
    return 'Có thể nhận ngay';
  }
  return `Từ ${formatListingDate(raw)} trở đi`;
}

export function todayIsoDate(today = new Date()): string {
  const y = today.getFullYear();
  const m = String(today.getMonth() + 1).padStart(2, '0');
  const d = String(today.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
