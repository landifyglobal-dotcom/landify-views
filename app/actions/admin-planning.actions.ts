"use server";

import { planningFetch } from "@/lib/server/planning-fetch";
import { requirePlanningAdmin } from "@/lib/server/planning-admin";
import { CADASTRAL_BATCH_MAX } from "@/lib/planning-api";
import {
  LAND_CODE_MAX,
  LAND_NAME_MAX,
  type LandGroupKey,
  type LandGroupList,
} from "@/lib/planning-land";
import {
  BUILD_NOW_MAX,
  buildLocKey,
  parseBuildLocations,
  resolveBuildRows,
  toCadastralLocation,
  type BuildJobLite,
  type ScheduleItemLite,
} from "@/lib/planning-build";
import type {
  ArticleOptions,
  PlanningArticleList,
} from "@/lib/planning-articles";
import {
  MAP_FILE_NOTE_MAX,
  MAP_FILE_STATUS_OPTIONS,
  MAP_FILE_TITLE_MAX,
  MAP_FILE_TYPES,
  type MapFileListQuery,
  type MapFilePatch,
  type PlanningMapFile,
  type PlanningMapFileList,
} from "@/lib/planning-files";
import {
  LOOKUP_LIMIT,
  parseLookup,
  type ParcelLookup,
} from "@/lib/planning-lookup";
import type {
  CadastralLocation,
  CadastralScheduleResult,
  CadastralServiceStatus,
  CadastralTileStats,
  CadastralSchedule,
  CadastralIssues,
  CadastralFilesSummary,
  PlanningBuildJobs,
  PlanningDgnConfig,
  PlanningDgnJob,
  PlanningFileUploadDetail,
  PlanningBuildLocation,
  PlanningFileUploadList,
  PlanningServiceStatus,
  PlanningUploadDeleteResult,
  UploadBuildStatus,
} from "@/lib/planning-types";

type ActionResult<T> =
  | { success: true; data: T }
  | { success: false; error: string; status: number };

/** Dữ liệu quy hoạch: dịch vụ có chạy không + cấu hình upload DGN. */
export async function getPlanningServiceStatusAction(): Promise<PlanningServiceStatus> {
  const admin = await requirePlanningAdmin();
  if (!admin.ok) return { online: false, dgn: null, error: admin.error };
  const dgn = await planningFetch<PlanningDgnConfig>("/dgn-planning/config", {
    timeoutMs: 5000,
  });
  return dgn.ok
    ? { online: true, dgn: dgn.data }
    : { online: false, dgn: null, error: dgn.error };
}

/** Dữ liệu địa chính (ranh thửa): tile, hàng đợi build, lịch build, vấn đề dữ liệu, dung lượng file. */
export async function getCadastralServiceStatusAction(): Promise<CadastralServiceStatus> {
  const admin = await requirePlanningAdmin();
  if (!admin.ok) {
    return {
      online: false,
      tile: null,
      build: null,
      schedule: null,
      issues: null,
      files: null,
      error: admin.error,
    };
  }
  const get = <T>(path: string) => planningFetch<T>(path, { timeoutMs: 8000 });
  const [tile, build, schedule, issues, files] = await Promise.all([
    get<CadastralTileStats>("/tile/stats"),
    get<PlanningBuildJobs>("/line-build/jobs"),
    get<CadastralSchedule>("/line-build/schedule"),
    get<CadastralIssues>("/line-build/issues"),
    get<CadastralFilesSummary>("/line-build/files/summary"),
  ]);

  const all = [tile, build, schedule, issues, files];
  const online = all.some((r) => r.ok);
  const firstError = all.find((r) => !r.ok);
  return {
    online,
    tile: tile.ok ? tile.data : null,
    build: build.ok ? build.data : null,
    schedule: schedule.ok ? schedule.data : null,
    issues: issues.ok ? issues.data : null,
    files: files.ok ? files.data : null,
    error:
      !online && firstError && !firstError.ok ? firstError.error : undefined,
  };
}

/** Danh sách job upload DGN. */
export async function listPlanningDgnJobsAction(opts?: {
  status?: string;
  limit?: number;
}): Promise<ActionResult<PlanningDgnJob[]>> {
  const admin = await requirePlanningAdmin();
  if (!admin.ok)
    return { success: false, error: admin.error, status: admin.status };
  const qs = new URLSearchParams();
  if (
    opts?.status &&
    ["queued", "running", "done", "failed"].includes(opts.status)
  )
    qs.set("status", opts.status);
  qs.set("limit", String(Math.min(Math.max(opts?.limit ?? 50, 1), 200)));

  const res = await planningFetch<{
    success?: boolean;
    data?: PlanningDgnJob[];
  }>(`/dgn-planning/jobs?${qs.toString()}`);
  if (!res.ok) return { success: false, error: res.error, status: res.status };

  return {
    success: true,
    data: Array.isArray(res.data?.data) ? res.data.data : [],
  };
}

/** Danh sách các lần upload (file_upload_layers), mới nhất trước. */
export async function listPlanningFileUploadsAction(opts?: {
  page?: number;
  pageSize?: number;
}): Promise<ActionResult<PlanningFileUploadList>> {
  const admin = await requirePlanningAdmin();
  if (!admin.ok)
    return { success: false, error: admin.error, status: admin.status };
  const page = Math.max(1, Math.floor(opts?.page ?? 1) || 1);
  const pageSize = Math.min(
    Math.max(Math.floor(opts?.pageSize ?? 20) || 20, 1),
    100,
  );

  const res = await planningFetch<
    { success?: boolean } & Partial<PlanningFileUploadList>
  >(`/file-upload-layers?page=${page}&pageSize=${pageSize}`);
  if (!res.ok) return { success: false, error: res.error, status: res.status };

  const d = res.data;
  return {
    success: true,
    data: {
      total: Number(d?.total) || 0,
      page: Number(d?.page) || page,
      pageSize: Number(d?.pageSize) || pageSize,
      data: Array.isArray(d?.data) ? d.data : [],
    },
  };
}

/** Chi tiết 1 lần upload: các file bên trong + số vùng của từng file. */
export async function getPlanningFileUploadAction(
  id: number,
): Promise<ActionResult<PlanningFileUploadDetail>> {
  const admin = await requirePlanningAdmin();
  if (!admin.ok)
    return { success: false, error: admin.error, status: admin.status };
  if (!Number.isInteger(id) || id <= 0) {
    return {
      success: false,
      error: "Mã lần upload không hợp lệ.",
      status: 400,
    };
  }
  const res = await planningFetch<{
    success?: boolean;
    data?: PlanningFileUploadDetail;
  }>(`/file-upload-layers/${id}`);
  if (!res.ok) return { success: false, error: res.error, status: res.status };
  if (!res.data?.data)
    return {
      success: false,
      error: "Dữ liệu trả về không hợp lệ.",
      status: 502,
    };
  return { success: true, data: res.data.data };
}

/** Giới hạn upload (công khai) — dùng để chặn file quá lớn ngay ở trình duyệt. */
export async function getPlanningUploadLimitAction(): Promise<{
  maxBytes: number | null;
}> {
  const admin = await requirePlanningAdmin();
  if (!admin.ok) return { maxBytes: null };
  const res = await planningFetch<{ maxBytes?: number }>(
    "/geojson/upload-config",
    {
      timeoutMs: 5000,
    },
  );
  const n = res.ok ? Number(res.data?.maxBytes) : NaN;
  return { maxBytes: Number.isFinite(n) && n > 0 ? n : null };
}

const ID_RE = /^[A-Za-z0-9_-]{1,32}$/;

/**
 * Hẹn lịch build ranh thửa cho nhiều xã/phường (mới) hoặc quận/huyện (cũ) — chạy trong khung giờ thấp tải.
 * Chỉ ADMIN.
 */
export async function scheduleCadastralBuildAction(
  locations: CadastralLocation[],
): Promise<ActionResult<CadastralScheduleResult>> {
  const admin = await requirePlanningAdmin();
  if (!admin.ok)
    return { success: false, error: admin.error, status: admin.status };

  if (!Array.isArray(locations) || locations.length === 0) {
    return { success: false, error: "Chưa chọn xã/phường nào.", status: 400 };
  }
  if (locations.length > CADASTRAL_BATCH_MAX) {
    return {
      success: false,
      error: `Tối đa ${CADASTRAL_BATCH_MAX} vị trí mỗi lần.`,
      status: 400,
    };
  }

  const clean: CadastralLocation[] = [];
  for (const l of locations) {
    if (
      l?.ssn === true &&
      ID_RE.test(String(l.provinceNewId)) &&
      ID_RE.test(String(l.wardNewId))
    ) {
      clean.push({
        ssn: true,
        provinceNewId: String(l.provinceNewId),
        wardNewId: String(l.wardNewId),
      });
    } else if (
      l?.ssn === false &&
      ID_RE.test(String(l.provinceId)) &&
      ID_RE.test(String(l.districtId))
    ) {
      clean.push({
        ssn: false,
        provinceId: String(l.provinceId),
        districtId: String(l.districtId),
      });
    } else {
      return {
        success: false,
        error: "Mã tỉnh / xã / huyện không hợp lệ.",
        status: 400,
      };
    }
  }

  const res = await planningFetch<{
    success?: boolean;
    total?: number;
    created?: number;
    existing?: number;
  }>("/line-build/schedule/batch", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ locations: clean }),
    timeoutMs: 60_000,
  });
  if (!res.ok) return { success: false, error: res.error, status: res.status };

  return {
    success: true,
    data: {
      total: Number(res.data?.total) || clean.length,
      created: Number(res.data?.created) || 0,
      existing: Number(res.data?.existing) || 0,
    },
  };
}

// ===================== Build ranh thửa của 1 lần upload =====================

type SchedulePayload = {
  state?: {
    enabled?: boolean;
    windows?: string[];
    inWindow?: boolean;
    nextStartAt?: string | null;
  };
  items?: ScheduleItemLite[];
};
type JobsPayload = { jobs?: BuildJobLite[] };

/** Đọc lần upload + lịch hẹn + hàng đợi build rồi tính trạng thái từng vị trí. */
async function loadUploadBuild(uploadId: number): Promise<
  | {
      ok: true;
      upload: PlanningFileUploadDetail;
      status: UploadBuildStatus;
      schedule: ScheduleItemLite[];
    }
  | { ok: false; error: string; status: number }
> {
  if (!Number.isInteger(uploadId) || uploadId <= 0) {
    return { ok: false, error: "Mã lần upload không hợp lệ.", status: 400 };
  }
  const [up, sched, jobs] = await Promise.all([
    planningFetch<{ data?: PlanningFileUploadDetail }>(
      `/file-upload-layers/${uploadId}`,
    ),
    planningFetch<SchedulePayload>("/line-build/schedule?limit=500", {
      timeoutMs: 15_000,
    }),
    planningFetch<JobsPayload>("/line-build/jobs", { timeoutMs: 15_000 }),
  ]);
  if (!up.ok) return { ok: false, error: up.error, status: up.status };
  if (!up.data?.data)
    return { ok: false, error: "Dữ liệu trả về không hợp lệ.", status: 502 };
  if (!sched.ok) return { ok: false, error: sched.error, status: sched.status };
  if (!jobs.ok) return { ok: false, error: jobs.error, status: jobs.status };

  const upload = up.data.data;
  const items = Array.isArray(sched.data?.items) ? sched.data.items : [];
  const st = sched.data?.state;
  return {
    ok: true,
    upload,
    schedule: items,
    status: {
      rows: resolveBuildRows(
        upload.createdAt,
        upload.buildLocations ?? [],
        items,
        Array.isArray(jobs.data?.jobs) ? jobs.data.jobs : [],
      ),
      scheduler: st
        ? {
            enabled: !!st.enabled,
            windows: Array.isArray(st.windows) ? st.windows : [],
            inWindow: !!st.inWindow,
            nextStartAt: st.nextStartAt ?? null,
          }
        : null,
    },
  };
}

/** Trạng thái build của từng vị trí thuộc lần upload. Chỉ ADMIN. */
export async function getUploadBuildStatusAction(
  uploadId: number,
): Promise<ActionResult<UploadBuildStatus>> {
  const admin = await requirePlanningAdmin();
  if (!admin.ok)
    return { success: false, error: admin.error, status: admin.status };
  const r = await loadUploadBuild(uploadId);
  return r.ok
    ? { success: true, data: r.status }
    : { success: false, error: r.error, status: r.status };
}

export type UploadBuildActionResult = {
  /** số vị trí được xếp build / hẹn lịch */
  started: number;
  /** số vị trí bỏ qua vì đang chạy / đang chờ / không cần */
  skipped: number;
};

/**
 * BUILD NGAY các vị trí của lần upload: đưa vào hàng đợi build (chạy nền, không chờ khung giờ thấp tải).
 * Vị trí đang build / đang chờ trong hàng đợi thì bỏ qua. Lịch hẹn đang chờ của vị trí được huỷ để khỏi build lặp.
 * Tối đa BUILD_NOW_MAX vị trí/lần. Chỉ ADMIN.
 */
export async function buildUploadNowAction(
  uploadId: number,
): Promise<ActionResult<UploadBuildActionResult>> {
  const admin = await requirePlanningAdmin();
  if (!admin.ok)
    return { success: false, error: admin.error, status: admin.status };
  const r = await loadUploadBuild(uploadId);
  if (!r.ok) return { success: false, error: r.error, status: r.status };

  const locations = r.upload.buildLocations ?? [];
  if (locations.length === 0) {
    return {
      success: false,
      error: "Lần tải lên này không gắn vị trí build nào.",
      status: 400,
    };
  }
  if (locations.length > BUILD_NOW_MAX) {
    return {
      success: false,
      error: `Build ngay tối đa ${BUILD_NOW_MAX} vị trí mỗi lần (lần này có ${locations.length}). Hãy dùng “Hẹn lịch build”.`,
      status: 400,
    };
  }

  const stateByKey = new Map(r.status.rows.map((x) => [x.key, x.state]));
  const todo = locations.filter((l) => {
    const st = stateByKey.get(buildLocKey(l));
    return st !== "running" && st !== "queued";
  });
  if (todo.length === 0) {
    return { success: true, data: { started: 0, skipped: locations.length } };
  }

  const res = await planningFetch<{ queued?: number }>("/line-build/batch", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ locations: todo.map(toCadastralLocation) }),
    timeoutMs: 30_000,
  });
  if (!res.ok) return { success: false, error: res.error, status: res.status };

  // Huỷ lịch đang chờ của các vị trí vừa đưa vào hàng đợi (best-effort: lịch đã bị lấy đi thì bỏ qua)
  const todoKeys = new Set(todo.map(buildLocKey));
  const pending = r.schedule.filter(
    (s) => s.status === "pending" && !s.dry_run && todoKeys.has(s.loc_key),
  );
  await Promise.all(
    pending.map((s) =>
      planningFetch(
        `/line-build/schedule/${encodeURIComponent(String(s.id))}/cancel`,
        {
          method: "POST",
          timeoutMs: 10_000,
        },
      ),
    ),
  );

  return {
    success: true,
    data: {
      started: Number(res.data?.queued) || todo.length,
      skipped: locations.length - todo.length,
    },
  };
}

/**
 * HẸN LỊCH build các vị trí của lần upload chưa có lịch / job (hoặc lần trước lỗi / bị huỷ) — chạy trong khung giờ
 * thấp tải. Không giới hạn BUILD_NOW_MAX. Chỉ ADMIN.
 */
export async function scheduleUploadBuildAction(
  uploadId: number,
): Promise<ActionResult<UploadBuildActionResult>> {
  const admin = await requirePlanningAdmin();
  if (!admin.ok)
    return { success: false, error: admin.error, status: admin.status };
  const r = await loadUploadBuild(uploadId);
  if (!r.ok) return { success: false, error: r.error, status: r.status };

  const locations = r.upload.buildLocations ?? [];
  if (locations.length === 0) {
    return {
      success: false,
      error: "Lần tải lên này không gắn vị trí build nào.",
      status: 400,
    };
  }
  const redo = new Set(
    r.status.rows
      .filter((x) => ["none", "failed", "cancelled"].includes(x.state))
      .map((x) => x.key),
  );
  const todo = locations.filter((l) => redo.has(buildLocKey(l)));
  if (todo.length === 0)
    return { success: true, data: { started: 0, skipped: locations.length } };

  const res = await scheduleCadastralBuildAction(todo.map(toCadastralLocation));
  if (!res.success) return res;
  return {
    success: true,
    data: {
      started: res.data.created,
      skipped: locations.length - res.data.created,
    },
  };
}

/**
 * Gắn / đổi vị trí build (xã/phường mới hoặc quận/huyện cũ) của 1 lần upload — cho lần upload chưa có vị trí
 * (tải lên trước khi có tính năng này) hoặc cần đổi. Chỉ ADMIN.
 */
export async function setUploadBuildLocationsAction(
  uploadId: number,
  locations: PlanningBuildLocation[],
  /** các xã/phường CŨ đã chọn (địa chỉ cũ) */
  wardIds: string[] = [],
): Promise<ActionResult<{ buildLocations: PlanningBuildLocation[] }>> {
  const admin = await requirePlanningAdmin();
  if (!admin.ok)
    return { success: false, error: admin.error, status: admin.status };
  if (!Number.isInteger(uploadId) || uploadId <= 0) {
    return {
      success: false,
      error: "Mã lần upload không hợp lệ.",
      status: 400,
    };
  }
  const check = parseBuildLocations(locations);
  if (!check.ok) return { success: false, error: check.error, status: 400 };
  if (check.value.length === 0) {
    return { success: false, error: "Chưa chọn xã/phường nào.", status: 400 };
  }

  const res = await planningFetch<{
    data?: { buildLocations?: PlanningBuildLocation[] | null };
  }>(`/file-upload-layers/${uploadId}/build-locations`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ locations: check.value, wardId: wardIds }),
    timeoutMs: 15_000,
  });
  if (!res.ok) return { success: false, error: res.error, status: res.status };
  // Dịch vụ quy hoạch bản cũ chưa có cột này: PATCH sẽ 404 ở trên; còn trả về thiếu trường thì coi là chưa lưu được
  const saved = res.data?.data?.buildLocations;
  if (!Array.isArray(saved) || saved.length === 0) {
    return {
      success: false,
      error:
        "Dịch vụ quy hoạch không lưu được vị trí build (có thể đang chạy bản cũ — cần build lại và khởi động lại).",
      status: 502,
    };
  }
  return { success: true, data: { buildLocations: saved } };
}

/**
 * XOÁ toàn bộ dữ liệu của 1 lần upload (không hoàn tác): lần upload, các file, mọi vùng và thư mục giải nén (.zip).
 * Không đụng tới kết quả build. Chỉ ADMIN.
 */
export async function deletePlanningFileUploadAction(
  id: number,
): Promise<ActionResult<PlanningUploadDeleteResult>> {
  const admin = await requirePlanningAdmin();
  if (!admin.ok)
    return { success: false, error: admin.error, status: admin.status };
  if (!Number.isInteger(id) || id <= 0) {
    return {
      success: false,
      error: "Mã lần upload không hợp lệ.",
      status: 400,
    };
  }
  // xoá hàng trăm nghìn vùng có thể mất vài chục giây
  const res = await planningFetch<{ data?: PlanningUploadDeleteResult }>(
    `/file-upload-layers/${id}`,
    {
      method: "DELETE",
      timeoutMs: 5 * 60_000,
    },
  );
  if (!res.ok) return { success: false, error: res.error, status: res.status };
  if (!res.data?.data)
    return {
      success: false,
      error: "Dữ liệu trả về không hợp lệ.",
      status: 502,
    };
  return { success: true, data: res.data.data };
}

/**
 * Tra cứu tờ thửa theo toạ độ (bấm trên bản đồ nội bộ) — GET /file-upload-layers/lookup?lat=&lng=[&year=][&limit=].
 * Dịch vụ 4444 là dịch vụ ngoài, không xác thực: ADMIN được chặn ở đây. Chỉ ADMIN.
 */
export async function lookupParcelAction(input: {
  lat: number;
  lng: number;
  year?: number | null;
}): Promise<ActionResult<ParcelLookup>> {
  const admin = await requirePlanningAdmin();
  if (!admin.ok)
    return { success: false, error: admin.error, status: admin.status };

  const { lat, lng } = input;
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    Math.abs(lat) > 90 ||
    Math.abs(lng) > 180
  ) {
    return { success: false, error: "Toạ độ không hợp lệ.", status: 400 };
  }
  const year = input.year == null ? null : Math.floor(Number(input.year));
  if (year != null && (!Number.isInteger(year) || year < 1900 || year > 2100)) {
    return {
      success: false,
      error: "Năm phải là số nguyên 1900–2100.",
      status: 400,
    };
  }

  const qs = new URLSearchParams({
    lat: lat.toFixed(7),
    lng: lng.toFixed(7),
    limit: String(LOOKUP_LIMIT),
  });
  if (year != null) qs.set("year", String(year));
  const res = await planningFetch<{ data?: unknown }>(
    `/file-upload-layers/lookup?${qs.toString()}`,
  );
  if (!res.ok) return { success: false, error: res.error, status: res.status };
  const data = parseLookup(res.data?.data);
  if (!data)
    return {
      success: false,
      error: "Dữ liệu trả về không hợp lệ.",
      status: 502,
    };
  return { success: true, data };
}

/** Bài viết quy hoạch: giá trị cho form (loại bản đồ, tình trạng). Chỉ ADMIN. */
export async function getPlanningArticleOptionsAction(): Promise<
  ActionResult<ArticleOptions>
> {
  const admin = await requirePlanningAdmin();
  if (!admin.ok)
    return { success: false, error: admin.error, status: admin.status };
  const res = await planningFetch<{ data?: ArticleOptions }>(
    "/planning-articles/options",
  );
  if (!res.ok) return { success: false, error: res.error, status: res.status };
  if (!res.data?.data)
    return {
      success: false,
      error: "Dữ liệu trả về không hợp lệ.",
      status: 502,
    };
  return { success: true, data: res.data.data };
}

/** Danh sách bài viết quy hoạch (ghim trước, mới nhất trước). Chỉ ADMIN. */
export async function listPlanningArticlesAction(input: {
  page: number;
  pageSize: number;
  q?: string;
  status?: string;
}): Promise<ActionResult<PlanningArticleList>> {
  const admin = await requirePlanningAdmin();
  if (!admin.ok)
    return { success: false, error: admin.error, status: admin.status };
  const qs = new URLSearchParams({
    page: String(Math.max(1, Math.floor(Number(input.page)) || 1)),
    pageSize: String(
      Math.min(100, Math.max(1, Math.floor(Number(input.pageSize)) || 20)),
    ),
  });
  const q = input.q?.trim().slice(0, 100);
  if (q) qs.set("q", q);
  if (input.status === "active" || input.status === "inactive")
    qs.set("status", input.status);
  const res = await planningFetch<PlanningArticleList & { success?: boolean }>(
    `/planning-articles?${qs.toString()}`,
  );
  if (!res.ok) return { success: false, error: res.error, status: res.status };
  if (!Array.isArray(res.data?.data))
    return {
      success: false,
      error: "Dữ liệu trả về không hợp lệ.",
      status: 502,
    };
  const { total, page, pageSize, data } = res.data;
  return { success: true, data: { total, page, pageSize, data } };
}

/** Xoá 1 bài viết quy hoạch + ảnh (không hoàn tác). Chỉ ADMIN. */
export async function deletePlanningArticleAction(
  id: number,
): Promise<ActionResult<{ id: number; title: string }>> {
  const admin = await requirePlanningAdmin();
  if (!admin.ok)
    return { success: false, error: admin.error, status: admin.status };
  if (!Number.isInteger(id) || id <= 0)
    return { success: false, error: "Mã bài viết không hợp lệ.", status: 400 };
  const res = await planningFetch<{ data?: { id: number; title: string } }>(
    `/planning-articles/${id}`,
    { method: "DELETE" },
  );
  if (!res.ok) return { success: false, error: res.error, status: res.status };
  if (!res.data?.data)
    return {
      success: false,
      error: "Dữ liệu trả về không hợp lệ.",
      status: 502,
    };
  return { success: true, data: res.data.data };
}

const mapFileIdOk = (id: number) => Number.isInteger(id) && id > 0;

/** Danh sách file mbtiles / kmz / geojson / dgn đã upload (lọc theo tiêu đề/mã, loại, trạng thái, năm). Chỉ ADMIN. */
export async function listPlanningMapFilesAction(
  input: MapFileListQuery,
): Promise<ActionResult<PlanningMapFileList>> {
  const admin = await requirePlanningAdmin();
  if (!admin.ok)
    return { success: false, error: admin.error, status: admin.status };
  const qs = new URLSearchParams({
    page: String(Math.max(1, Math.floor(Number(input.page)) || 1)),
    pageSize: String(
      Math.min(100, Math.max(1, Math.floor(Number(input.pageSize)) || 20)),
    ),
  });
  const q = input.q?.trim().slice(0, 100);
  if (q) qs.set("q", q);
  // một loại hoặc nhiều loại cách nhau dấu phẩy (vd "mbtiles,kmz")
  const types = String(input.type ?? "")
    .split(",")
    .map((t) => t.trim())
    .filter((t) => MAP_FILE_TYPES.some((o) => o.value === t));
  if (types.length) qs.set("type", Array.from(new Set(types)).join(","));
  if (MAP_FILE_STATUS_OPTIONS.some((o) => o.value === input.status))
    qs.set("status", String(input.status));
  const year = Number(input.year);
  if (Number.isInteger(year) && year >= 1900 && year <= 2100)
    qs.set("year", String(year));
  if (typeof input.ssn === "boolean") qs.set("ssn", String(input.ssn));
  for (const k of [
    "provinceId",
    "districtId",
    "wardId",
    "provinceNewId",
    "wardNewId",
  ] as const) {
    const v = input[k];
    if (typeof v === "string" && /^[A-Za-z0-9_-]{1,32}$/.test(v)) qs.set(k, v);
  }
  const res = await planningFetch<PlanningMapFileList & { success?: boolean }>(
    `/file-upload-planning?${qs.toString()}`,
  );
  if (!res.ok) return { success: false, error: res.error, status: res.status };
  if (!Array.isArray(res.data?.data))
    return {
      success: false,
      error: "Dữ liệu trả về không hợp lệ.",
      status: 502,
    };
  const { total, page, pageSize, data } = res.data;
  return { success: true, data: { total, page, pageSize, data } };
}

/** Chi tiết 1 file (khung bao, zoom, metadata…) theo id hoặc mã code (vd. "xgg3z5ladg"). Chỉ ADMIN. */
export async function getPlanningMapFileAction(
  ref: number | string,
): Promise<ActionResult<PlanningMapFile>> {
  const admin = await requirePlanningAdmin();
  if (!admin.ok)
    return { success: false, error: admin.error, status: admin.status };
  let id = typeof ref === "number" ? ref : Number.NaN;
  if (typeof ref === "string") {
    const t = ref.trim().toLowerCase();
    if (/^\d{1,10}$/.test(t)) id = Number(t);
    else if (/^[a-z0-9_-]{1,10}$/.test(t)) {
      // mã code → id: tìm theo mã rồi lấy đúng file trùng mã
      const found = await planningFetch<{
        data?: Array<{ id: number; code: string | null }>;
      }>(`/file-upload-planning?q=${encodeURIComponent(t)}&pageSize=20`);
      if (!found.ok)
        return { success: false, error: found.error, status: found.status };
      const hit = found.data?.data?.find((x) => x.code === t);
      if (!hit)
        return {
          success: false,
          error: `Không tìm thấy file có mã "${t}".`,
          status: 404,
        };
      id = hit.id;
    }
  }
  if (!mapFileIdOk(id))
    return { success: false, error: "Mã file không hợp lệ.", status: 400 };
  const res = await planningFetch<{ data?: PlanningMapFile }>(
    `/file-upload-planning/${id}`,
  );
  if (!res.ok) return { success: false, error: res.error, status: res.status };
  if (!res.data?.data)
    return {
      success: false,
      error: "Dữ liệu trả về không hợp lệ.",
      status: 502,
    };
  return { success: true, data: res.data.data };
}

/** Danh sách land_code / land_name của file DGN / GeoJSON (gộp theo nhóm, phân trang). Chỉ ADMIN. */
export async function listPlanningLandGroupsAction(
  fileId: number,
  input: { page: number; pageSize: number; q?: string },
): Promise<ActionResult<LandGroupList>> {
  const admin = await requirePlanningAdmin();
  if (!admin.ok)
    return { success: false, error: admin.error, status: admin.status };
  if (!mapFileIdOk(fileId))
    return { success: false, error: "Mã file không hợp lệ.", status: 400 };
  const qs = new URLSearchParams({
    page: String(Math.max(1, Math.floor(Number(input.page)) || 1)),
    pageSize: String(
      Math.min(100, Math.max(1, Math.floor(Number(input.pageSize)) || 15)),
    ),
  });
  const q = input.q?.trim().slice(0, 100);
  if (q) qs.set("q", q);
  const res = await planningFetch<LandGroupList & { success?: boolean }>(
    `/file-upload-planning/${fileId}/land-groups?${qs.toString()}`,
  );
  if (!res.ok) return { success: false, error: res.error, status: res.status };
  if (!Array.isArray(res.data?.data))
    return {
      success: false,
      error: "Dữ liệu trả về không hợp lệ.",
      status: 502,
    };
  const { total, totalRows, page, pageSize, data } = res.data;
  return { success: true, data: { total, totalRows, page, pageSize, data } };
}

/** Sửa land_code / land_name của mọi vùng trong 1 nhóm (đổi sang mã đã có = gộp nhóm). Chỉ ADMIN. */
export async function renamePlanningLandGroupAction(
  fileId: number,
  input: { from: LandGroupKey; landCode?: string; landName?: string },
): Promise<ActionResult<{ updated: number }>> {
  const admin = await requirePlanningAdmin();
  if (!admin.ok)
    return { success: false, error: admin.error, status: admin.status };
  if (!mapFileIdOk(fileId))
    return { success: false, error: "Mã file không hợp lệ.", status: 400 };
  const bad = (error: string) => ({
    success: false as const,
    error,
    status: 400,
  });
  const norm = (v: string | undefined, label: string, max: number) => {
    if (v === undefined) return { value: undefined as string | undefined };
    const t = v.trim().replace(/\s+/g, " ");
    if (!t) return { error: `${label} không được để trống.` };
    if (t.length > max) return { error: `${label} tối đa ${max} ký tự.` };
    return { value: t };
  };
  const code = norm(input.landCode, "Mã đất (land_code)", LAND_CODE_MAX);
  if ("error" in code) return bad(code.error as string);
  const name = norm(input.landName, "Tên đất (land_name)", LAND_NAME_MAX);
  if ("error" in name) return bad(name.error as string);
  if (code.value === undefined && name.value === undefined)
    return bad("Không có thay đổi nào.");
  const keyOk = (v: unknown) => v === null || typeof v === "string";
  const f = input.from;
  if (!f || !keyOk(f.level) || !keyOk(f.landCode) || !keyOk(f.landName))
    return bad("Nhóm cần sửa không hợp lệ.");

  const res = await planningFetch<{ data?: { updated: number } }>(
    `/file-upload-planning/${fileId}/land-groups`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        from: f,
        landCode: code.value,
        landName: name.value,
      }),
    },
  );
  if (!res.ok) return { success: false, error: res.error, status: res.status };
  if (!res.data?.data)
    return {
      success: false,
      error: "Dữ liệu trả về không hợp lệ.",
      status: 502,
    };
  return { success: true, data: res.data.data };
}

/** Sửa tiêu đề / năm / ghi chú / trạng thái / vị trí (không đổi nội dung file). Chỉ ADMIN. */
export async function updatePlanningMapFileAction(
  id: number,
  patch: MapFilePatch,
): Promise<ActionResult<PlanningMapFile>> {
  const admin = await requirePlanningAdmin();
  if (!admin.ok)
    return { success: false, error: admin.error, status: admin.status };
  if (!mapFileIdOk(id))
    return { success: false, error: "Mã file không hợp lệ.", status: 400 };

  const bad = (error: string) => ({
    success: false as const,
    error,
    status: 400,
  });
  const body: Record<string, unknown> = {};
  if ("title" in patch) {
    const t = patch.title?.trim() ?? "";
    if (t.length > MAP_FILE_TITLE_MAX)
      return bad(`Tiêu đề tối đa ${MAP_FILE_TITLE_MAX} ký tự.`);
    body.title = t || null;
  }
  if ("note" in patch) {
    const n = patch.note?.trim() ?? "";
    if (n.length > MAP_FILE_NOTE_MAX)
      return bad(`Ghi chú tối đa ${MAP_FILE_NOTE_MAX} ký tự.`);
    body.note = n || null;
  }
  if ("year" in patch) {
    if (patch.year == null) body.year = null;
    else if (
      !Number.isInteger(patch.year) ||
      patch.year < 1900 ||
      patch.year > 2100
    )
      return bad("Năm phải là số nguyên 1900–2100.");
    else body.year = patch.year;
  }
  if (patch.status !== undefined) {
    if (!MAP_FILE_STATUS_OPTIONS.some((o) => o.value === patch.status))
      return bad("Trạng thái không hợp lệ.");
    body.status = patch.status;
  }
  const loc = patch.location;
  if (loc) {
    const idOk = (v: unknown) =>
      v == null || (typeof v === "string" && /^[A-Za-z0-9_-]{1,32}$/.test(v));
    const wards = (loc.ssn ? loc.wardNewId : loc.wardId) ?? [];
    if (!Array.isArray(wards) || wards.length > 1000 || !wards.every(idOk))
      return bad("Mã xã/phường không hợp lệ.");
    if (loc.ssn) {
      if (!idOk(loc.provinceNewId)) return bad("Mã tỉnh không hợp lệ.");
      Object.assign(body, {
        ssn: true,
        provinceNewId: loc.provinceNewId,
        wardNewId: wards,
      });
    } else {
      if (!idOk(loc.provinceId) || !idOk(loc.districtId))
        return bad("Mã tỉnh / quận-huyện không hợp lệ.");
      Object.assign(body, {
        ssn: false,
        provinceId: loc.provinceId,
        districtId: loc.districtId,
        wardId: wards,
      });
    }
  }
  if (!Object.keys(body).length) return bad("Không có thông tin nào để sửa.");

  const res = await planningFetch<{ data?: PlanningMapFile }>(
    `/file-upload-planning/${id}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
  );
  if (!res.ok) return { success: false, error: res.error, status: res.status };
  if (!res.data?.data)
    return {
      success: false,
      error: "Dữ liệu trả về không hợp lệ.",
      status: 502,
    };
  return { success: true, data: res.data.data };
}

/** XOÁ file đã upload: dòng ghi nhận + file trên đĩa (không hoàn tác). Chỉ ADMIN. */
export async function deletePlanningMapFileAction(
  id: number,
): Promise<ActionResult<{ id: number; code: string | null }>> {
  const admin = await requirePlanningAdmin();
  if (!admin.ok)
    return { success: false, error: admin.error, status: admin.status };
  if (!mapFileIdOk(id))
    return { success: false, error: "Mã file không hợp lệ.", status: 400 };
  // file mbtiles lớn: xoá trên đĩa có thể mất vài giây
  const res = await planningFetch<{
    data?: { id: number; code: string | null };
  }>(`/file-upload-planning/${id}`, {
    method: "DELETE",
    timeoutMs: 60_000,
  });
  if (!res.ok) return { success: false, error: res.error, status: res.status };
  if (!res.data?.data)
    return {
      success: false,
      error: "Dữ liệu trả về không hợp lệ.",
      status: 502,
    };
  return { success: true, data: res.data.data };
}
