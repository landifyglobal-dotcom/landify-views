/** Kiểu dữ liệu trả về từ dịch vụ quy hoạch (QUYHOACH_LANDIFY_MAIN) — chỉ những trường frontend dùng. */

export type PlanningUploadConfig = {
  enabled: boolean;
  requireAuth: boolean;
  folders: string[];
  defaultFolder: string;
  maxBytes: number;
  accept: string[];
};

export type PlanningDgnConfig = PlanningUploadConfig & {
  levels: string;
  levelOrder: string;
  levelOrders: string[];
  ktt: string;
};

export type PlanningBuildJobs = {
  running: number;
  queued: number;
  concurrency: number;
  jobs: Array<Record<string, unknown>>;
};

export type PlanningTileStats = {
  version: string;
  catalog: {
    files: number;
    gridCells: number;
    indexZoom: number;
    version: string;
    lastSync: string | null;
    byYear: Record<string, number>;
  };
};

export type PlanningDgnJobStatus = 'queued' | 'running' | 'done' | 'failed';

export type PlanningDgnJob = {
  id: string;
  filename: string;
  folder: string;
  levels: string[];
  ktt: string;
  size: number;
  status: PlanningDgnJobStatus;
  stage: string;
  failedStage: string | null;
  error: { message: string; status: number } | null;
  extract: { count: number; ms: number; outputSize: number; warnings: string[] } | null;
  planningId: number | null;
  saved: unknown | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

/** Dữ liệu quy hoạch (DGN): tình trạng dịch vụ + cấu hình upload */
export type PlanningServiceStatus = {
  online: boolean;
  dgn: PlanningDgnConfig | null;
  error?: string;
};

export type CadastralSchedule = {
  state: {
    enabled: boolean;
    windows: string[];
    timeZone: string;
    inWindow: boolean;
    localTime: string;
    nextStartAt: string | null;
    busy: boolean;
  };
  counts: Record<string, number>;
  items: unknown[];
};

export type CadastralIssues = { wideBboxDeg: number; total: number; issues: unknown[] };

export type CadastralFilesSummary = {
  disk: { files: number; bytes: number };
  active: { records: number; files: number; bytes: number };
  missing: unknown[];
  orphans: { files: number; bytes: number };
  intermediate: { files: number; bytes: number };
};

export type CadastralTileStats = PlanningTileStats & {
  reader?: { openConnections: number; maxOpen: number; badFiles: number; hitRate: number };
};

/** Dữ liệu địa chính (ranh thửa MBTiles): từng phần có thể lỗi riêng */
export type CadastralServiceStatus = {
  online: boolean;
  tile: CadastralTileStats | null;
  build: PlanningBuildJobs | null;
  schedule: CadastralSchedule | null;
  issues: CadastralIssues | null;
  files: CadastralFilesSummary | null;
  error?: string;
};

/** file_upload_layers — 1 lần upload .zip (nhiều .dgn) hoặc .geojson / .json */
export type PlanningUploadType = 'zip' | 'geojson';

export type PlanningFileUpload = {
  id: number;
  /** mã 10 ký tự (a-z, 0-9) của lần upload; null = lần upload cũ chưa có mã */
  code: string | null;
  /** tâm khung bao các vùng của lần upload (WGS84); null = chưa có hình */
  latlng: { lat: number; lng: number } | null;
  originalFilename: string;
  uploadType: PlanningUploadType;
  sizeBytes: string;
  folder: string | null;
  accountId: string | null;
  uploadedBy: string | null;
  uploadedIp: string | null;
  /** năm dữ liệu (tuỳ chọn) */
  year: number | null;
  /** level DGN 1–63 — chỉ .zip */
  levels: number[] | null;
  /** kinh tuyến trục, vd "105.00" — chỉ .zip */
  centralMeridian: string | null;
  /** vị trí build ranh thửa chọn lúc upload (xã/phường mới hoặc quận/huyện cũ); null = không gắn vị trí */
  buildLocations: PlanningBuildLocation[] | null;
  /**
   * Vị trí lấy từ form upload. Địa chỉ cũ: province_id · district_id · ward_id — địa chỉ mới: provinceNewId · wardNewId.
   * Tỉnh / quận-huyện chỉ có giá trị khi xác định duy nhất; xã/phường là danh sách mọi xã đã chọn.
   */
  provinceId: string | null;
  districtId: string | null;
  wardId: string[] | null;
  provinceNewId: string | null;
  wardNewId: string[] | null;
  createdAt: string;
  updatedAt: string;
};

export type PlanningFileItem = {
  id: number;
  fileUploadLayerId: number;
  filename: string;
  relativePath: string | null;
  extension: string;
  sizeBytes: string;
  createdAt: string;
  polygonCount?: number;
};

export type PlanningFileUploadDetail = PlanningFileUpload & { items: PlanningFileItem[] };

export type PlanningFileUploadList = {
  total: number;
  page: number;
  pageSize: number;
  data: PlanningFileUpload[];
};

/** Kết quả upload: zip có skippedFiles, geojson có polygonCount + skippedFeatures */
export type PlanningFileUploadResult = PlanningFileUploadDetail & {
  skippedFiles?: unknown[];
  polygonCount?: number;
  skippedFeatures?: number;
};

/** Vị trí build ranh thửa: mới = xã/phường (provinceNewId + wardNewId), cũ = quận/huyện (provinceId + districtId) */
export type CadastralLocation =
  | { ssn: true; provinceNewId: string; wardNewId: string }
  | { ssn: false; provinceId: string; districtId: string };

export type CadastralScheduleResult = {
  total: number;
  /** lịch mới được tạo */
  created: number;
  /** vị trí đã có lịch đang chờ / chạy từ trước */
  existing: number;
};

/** Kết quả xoá 1 lần upload */
export type PlanningUploadDeleteResult = {
  id: number;
  originalFilename: string;
  deletedItems: number;
  deletedPolygons: number;
  /** .zip: thư mục giải nén đã xoá */
  folderRemoved: boolean;
};

/** Vị trí build kèm tên hiển thị (label chỉ để hiển thị, không gửi cho API build) */
export type PlanningBuildLocation = CadastralLocation & { label?: string };

/**
 * Trạng thái build của 1 vị trí thuộc lần upload:
 *  none = chưa có lịch / job · scheduled = đã hẹn lịch, chờ khung giờ thấp tải · queued = chờ trong hàng đợi build
 *  running = đang build · done / failed = đã xong / lỗi · cancelled = lịch bị huỷ
 */
export type UploadBuildState = 'none' | 'scheduled' | 'queued' | 'running' | 'done' | 'failed' | 'cancelled';

export type UploadBuildRow = {
  key: string;
  label: string;
  /** true = xã/phường (địa chỉ mới), false = quận/huyện (địa chỉ cũ) */
  ssn: boolean;
  state: UploadBuildState;
  /** bước đang chạy (export | clean | tippecanoe | register) khi running */
  step: string | null;
  error: string | null;
  /** thời điểm của sự kiện gần nhất (xong / lỗi / hẹn lịch) */
  at: string | null;
};

export type UploadBuildStatus = {
  rows: UploadBuildRow[];
  scheduler: {
    enabled: boolean;
    windows: string[];
    inWindow: boolean;
    nextStartAt: string | null;
  } | null;
};
