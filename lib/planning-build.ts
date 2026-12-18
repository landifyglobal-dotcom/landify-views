import type {
  CadastralLocation,
  PlanningBuildLocation,
  UploadBuildRow,
  UploadBuildState,
} from '@/lib/planning-types';

/**
 * Build ranh thửa của một lần upload. Dịch vụ quy hoạch build theo VỊ TRÍ (xã/phường mới, quận/huyện cũ) và
 * theo dõi bằng 2 nguồn: lịch hẹn (line_build_schedule, lưu DB) và job trong hàng đợi (chỉ giữ 100 job gần nhất,
 * mất khi khởi động lại). Hàm ở đây thuần tuý (không gọi mạng) để dùng chung cho server action và kiểm thử.
 */

/** "Build ngay" tối đa bấy nhiêu vị trí/lần: job được dịch vụ giữ 100 cái gần nhất nên nhiều hơn sẽ không theo dõi được. */
export const BUILD_NOW_MAX = 30;
/** Cùng giới hạn với POST /line-build/schedule/batch */
export const BUILD_LOCATIONS_MAX = 300;

const ID_RE = /^[A-Za-z0-9_-]{1,32}$/;

export function buildLocKey(l: CadastralLocation) {
  return l.ssn ? `new:${l.provinceNewId}/${l.wardNewId}` : `old:${l.provinceId}/${l.districtId}`;
}

/** Bỏ `label`, chỉ giữ phần dịch vụ build cần */
export function toCadastralLocation(l: PlanningBuildLocation): CadastralLocation {
  return l.ssn
    ? { ssn: true, provinceNewId: l.provinceNewId, wardNewId: l.wardNewId }
    : { ssn: false, provinceId: l.provinceId, districtId: l.districtId };
}

export type BuildLocationsCheck =
  | { ok: true; value: PlanningBuildLocation[] }
  | { ok: false; error: string };

/** Kiểm tra + làm sạch danh sách vị trí nhận từ trình duyệt (JSON hoặc mảng). Rỗng → ok với []. */
export function parseBuildLocations(raw: unknown): BuildLocationsCheck {
  if (raw === undefined || raw === null || raw === '') return { ok: true, value: [] };
  let arr: unknown = raw;
  if (typeof raw === 'string') {
    try {
      arr = JSON.parse(raw);
    } catch {
      return { ok: false, error: 'Danh sách vị trí build không hợp lệ.' };
    }
  }
  if (!Array.isArray(arr)) return { ok: false, error: 'Danh sách vị trí build không hợp lệ.' };
  if (arr.length > BUILD_LOCATIONS_MAX) {
    return { ok: false, error: `Tối đa ${BUILD_LOCATIONS_MAX} vị trí build mỗi lần tải lên.` };
  }
  const seen = new Set<string>();
  const out: PlanningBuildLocation[] = [];
  const id = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '');
  for (const it of arr as Array<Record<string, unknown>>) {
    const label =
      typeof it?.label === 'string' && it.label.trim() ? { label: it.label.trim().slice(0, 120) } : {};
    let loc: PlanningBuildLocation;
    if (it?.ssn === true && ID_RE.test(id(it.provinceNewId)) && ID_RE.test(id(it.wardNewId))) {
      loc = { ssn: true, provinceNewId: id(it.provinceNewId), wardNewId: id(it.wardNewId), ...label };
    } else if (it?.ssn === false && ID_RE.test(id(it.provinceId)) && ID_RE.test(id(it.districtId))) {
      loc = { ssn: false, provinceId: id(it.provinceId), districtId: id(it.districtId), ...label };
    } else {
      return { ok: false, error: 'Mã tỉnh / xã / huyện của vị trí build không hợp lệ.' };
    }
    const key = buildLocKey(loc);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(loc);
  }
  return { ok: true, value: out };
}

/** Lịch hẹn (line_build_schedule) — chỉ các trường dùng ở đây. `id` là bigint nên dịch vụ trả chuỗi. */
export type ScheduleItemLite = {
  id: string | number;
  loc_key: string;
  status: string;
  dry_run?: boolean;
  label?: string | null;
  requested_at: string;
  finished_at?: string | null;
  last_error?: string | null;
};

/** Job trong hàng đợi build (GET /line-build/jobs) */
export type BuildJobLite = {
  key: string;
  status: string;
  step?: string | null;
  createdAt: string;
  finishedAt?: string | null;
  error?: string | null;
};

/** Sự kiện cũ hơn lần upload (trừ dung sai) không thuộc về lần upload này */
const SLACK_MS = 60_000;

const ts = (s: string | null | undefined) => {
  const n = s ? Date.parse(s) : NaN;
  return Number.isFinite(n) ? n : 0;
};

/**
 * Trạng thái build từng vị trí của 1 lần upload.
 *  - Đang chạy / đang chờ (job hoặc lịch đang mở) luôn được tính, dù tạo trước lần upload: build sẽ lấy cả dữ liệu mới.
 *  - Đã xong / lỗi chỉ tính khi xảy ra SAU lần upload, nếu không đó là build của dữ liệu cũ.
 *  - Ưu tiên: running > queued > scheduled > kết quả mới nhất (done / failed) > cancelled > none.
 *  - Lịch chạy thử (dry_run) bị bỏ qua vì không ghi ra bản build thật.
 */
export function resolveBuildRows(
  uploadCreatedAt: string,
  locations: PlanningBuildLocation[],
  schedule: ScheduleItemLite[],
  jobs: BuildJobLite[],
): UploadBuildRow[] {
  const since = ts(uploadCreatedAt) - SLACK_MS;
  const jobsByKey = new Map<string, BuildJobLite[]>();
  for (const j of jobs) jobsByKey.set(j.key, [...(jobsByKey.get(j.key) ?? []), j]);
  const schedByKey = new Map<string, ScheduleItemLite[]>();
  for (const s of schedule) {
    if (s.dry_run) continue;
    schedByKey.set(s.loc_key, [...(schedByKey.get(s.loc_key) ?? []), s]);
  }

  return locations.map((loc): UploadBuildRow => {
    const key = buildLocKey(loc);
    const js = jobsByKey.get(key) ?? [];
    const ss = schedByKey.get(key) ?? [];
    const base = { key, ssn: loc.ssn, label: loc.label || ss.find((s) => s.label)?.label || key };
    const row = (state: UploadBuildState, extra: Partial<UploadBuildRow> = {}): UploadBuildRow => ({
      ...base,
      state,
      step: null,
      error: null,
      at: null,
      ...extra,
    });

    const jobRunning = js.find((j) => j.status === 'running');
    const schedRunning = ss.find((s) => s.status === 'running');
    if (jobRunning) return row('running', { step: jobRunning.step ?? null, at: jobRunning.createdAt });
    if (schedRunning) return row('running', { at: schedRunning.requested_at });

    const jobQueued = js.find((j) => j.status === 'queued');
    if (jobQueued) return row('queued', { at: jobQueued.createdAt });
    const schedPending = ss.find((s) => s.status === 'pending');
    if (schedPending) {
      // lỗi lần trước còn lưu khi lịch được xếp lại để thử lại
      return row('scheduled', { at: schedPending.requested_at, error: schedPending.last_error ?? null });
    }

    type Done = { state: 'done' | 'failed'; at: number; error: string | null; iso: string };
    const finished: Done[] = [];
    for (const j of js) {
      if ((j.status === 'done' || j.status === 'failed') && ts(j.createdAt) >= since) {
        const iso = j.finishedAt ?? j.createdAt;
        finished.push({ state: j.status, at: ts(iso), error: j.error ?? null, iso });
      }
    }
    for (const s of ss) {
      if ((s.status === 'done' || s.status === 'failed') && ts(s.requested_at) >= since) {
        const iso = s.finished_at ?? s.requested_at;
        finished.push({ state: s.status, at: ts(iso), error: s.last_error ?? null, iso });
      }
    }
    if (finished.length) {
      const last = finished.reduce((a, b) => (b.at > a.at ? b : a));
      return row(last.state, { at: last.iso, error: last.state === 'failed' ? last.error : null });
    }

    const cancelled = ss
      .filter((s) => s.status === 'cancelled' && ts(s.requested_at) >= since)
      .sort((a, b) => ts(b.requested_at) - ts(a.requested_at))[0];
    if (cancelled) return row('cancelled', { at: cancelled.finished_at ?? cancelled.requested_at });
    return row('none');
  });
}

export function countBuildStates(rows: UploadBuildRow[]) {
  const c: Record<UploadBuildState, number> = {
    none: 0,
    scheduled: 0,
    queued: 0,
    running: 0,
    done: 0,
    failed: 0,
    cancelled: 0,
  };
  for (const r of rows) c[r.state] += 1;
  return c;
}

/** Còn đang chạy / chờ trong hàng đợi → nên tự làm mới */
export const isBuildActive = (r: UploadBuildRow) => r.state === 'running' || r.state === 'queued';
