import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { getPlanningApiBaseUrl } from "@/lib/planning-api";
import { requirePlanningAdmin } from "@/lib/server/planning-admin";

/**
 * Xem file quy hoạch trên bản đồ nội bộ — chuyển tiếp (có kiểm tra ADMIN) sang /v1/file-upload-planning/:id/…:
 *   tiles/{z}/{x}/{y}   tile raster của .mbtiles
 *   mvt/{z}/{x}/{y}     tile vector (MVT) của .geojson / .dgn đã lưu
 *   kmz                 .kmz: lớp ảnh + GeoJSON Placemark (JSON)
 *   kmz/image/{n}       ảnh của lớp ảnh thứ n trong .kmz
 * Chỉ các đường dẫn trên mới được chuyển; không chuyển query string.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED = [
  /^tiles\/\d{1,2}\/\d{1,7}\/\d{1,7}(\.\w+)?$/,
  /^mvt\/\d{1,2}\/\d{1,7}\/\d{1,7}(\.\w+)?$/,
  /^kmz$/,
  /^kmz\/image\/\d{1,4}$/,
];

/** Mỗi lần xem có hàng trăm yêu cầu tile → nhớ kết quả kiểm tra ADMIN theo cookie trong thời gian ngắn */
const ADMIN_TTL_MS = 30_000;
const adminCache = new Map<string, number>();

async function isAdmin(request: Request) {
  const cookie = request.headers.get("cookie") ?? "";
  const key = createHash("sha256").update(cookie).digest("hex");
  const now = Date.now();
  const until = adminCache.get(key);
  if (until && until > now) return { ok: true as const };
  const check = await requirePlanningAdmin();
  if (check.ok) {
    adminCache.set(key, now + ADMIN_TTL_MS);
    if (adminCache.size > 200)
      for (const [k, t] of adminCache) if (t <= now) adminCache.delete(k);
  }
  return check;
}

export async function GET(
  request: Request,
  { params }: { params: { id: string; path: string[] } },
) {
  const fail = (error: string, status: number) =>
    NextResponse.json({ data: null, error }, { status });

  const id = Number(params.id);
  const sub = (params.path ?? []).join("/");
  if (!Number.isInteger(id) || id < 1 || !ALLOWED.some((re) => re.test(sub)))
    return fail("Yêu cầu không hợp lệ.", 400);

  const admin = await isAdmin(request);
  if (!admin.ok) return fail(admin.error, admin.status);

  const base = getPlanningApiBaseUrl();
  const inm = request.headers.get("if-none-match");
  if (!base)
    return fail("Chưa cấu hình PLANNING_API_URL cho dịch vụ quy hoạch.", 503);

  try {
    const res = await fetch(`${base}/file-upload-planning/${id}/${sub}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
      headers: {
        Accept: sub === "kmz" ? "application/json" : "*/*",
        // tile raster: cho dịch vụ quy hoạch trả 304 khi trình duyệt đã có tile (không đọc lại, không truyền lại)
        ...(inm && sub.startsWith("tiles/") ? { "If-None-Match": inm } : {}),
      },
    });
    // tile mbtiles không đổi nội dung → giữ nguyên Cache-Control / ETag của dịch vụ quy hoạch để trình duyệt nhớ lâu
    const tileCache = sub.startsWith("tiles/")
      ? (res.headers.get("cache-control") ?? "private, max-age=60")
      : "private, max-age=60";
    if (res.status === 204 || res.status === 304) {
      const h = new Headers({ "Cache-Control": tileCache });
      const etag = res.headers.get("etag");
      if (etag) h.set("ETag", etag);
      return new NextResponse(null, { status: res.status, headers: h });
    }
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as {
        message?: string | string[];
      } | null;
      const msg = Array.isArray(body?.message)
        ? body?.message.join("; ")
        : body?.message;
      return fail(
        msg || `Dịch vụ quy hoạch trả lỗi ${res.status}.`,
        res.status === 404 ? 404 : res.status >= 500 ? 502 : res.status,
      );
    }
    // fetch đã giải nén (gzip) → không gửi lại Content-Encoding / Content-Length cũ
    const headers = new Headers();
    headers.set(
      "Content-Type",
      res.headers.get("content-type") ?? "application/octet-stream",
    );
    headers.set("Cache-Control", tileCache);
    const etag = res.headers.get("etag");
    if (etag && sub.startsWith("tiles/")) headers.set("ETag", etag);
    return new NextResponse(await res.arrayBuffer(), { status: 200, headers });
  } catch {
    return fail("Không kết nối được dịch vụ quy hoạch.", 502);
  }
}
