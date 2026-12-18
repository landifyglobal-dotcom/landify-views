import { AdminInternalMap } from "@/components/admin/maps/AdminInternalMap";
import { getPlanningApiBaseUrl } from "@/lib/planning-api";
import { UPLOAD_CODE_RE } from "@/lib/planning-map";
import { requirePlanningAdmin } from "@/lib/server/planning-admin";

export const dynamic = "force-dynamic";

/** Bản đồ nội bộ: chỉ xem file quy hoạch được chọn từ quản lý (?file=100020 hoặc ?file=<mã code>). Chỉ ADMIN. */
export default async function AdminMapsPage({
  searchParams,
}: {
  searchParams?: { file?: string | string[]; code?: string | string[] };
}) {
  const admin = await requirePlanningAdmin();
  if (!admin.ok) {
    return (
      <p className="rounded-2xl bg-amber-50 p-5 text-sm text-amber-900">
        {admin.error}
      </p>
    );
  }
  const apiBase = getPlanningApiBaseUrl();
  if (!apiBase) {
    return (
      <p className="rounded-2xl bg-amber-50 p-5 text-sm text-amber-900">
        Chưa cấu hình <code className="font-semibold">PLANNING_API_URL</code>{" "}
        (địa chỉ dịch vụ quy hoạch) trong <code>.env</code>.
      </p>
    );
  }

  // ?file=100020 hoặc ?file=xgg3z5ladg,10: id hoặc mã code của file quy hoạch (tối đa 6)
  const rawFile = Array.isArray(searchParams?.file)
    ? searchParams?.file.join(",")
    : (searchParams?.file ?? "");
  const initialFileRefs = Array.from(
    new Set(
      rawFile
        .split(",")
        .map((v) => v.trim().toLowerCase())
        .filter(
          (v) =>
            /^[a-z0-9_-]{1,10}$/.test(v) &&
            !(/^\d+$/.test(v) && Number(v) <= 0),
        ),
    ),
  ).slice(0, 6);

  // ?code=uv6j8crrfm: mã code (file quy hoạch hoặc lần upload line) — tự phóng tới vị trí
  const rawCode = Array.isArray(searchParams?.code)
    ? searchParams?.code[0]
    : searchParams?.code;
  const code = rawCode?.trim().toLowerCase();
  const initialUploadCode = code && UPLOAD_CODE_RE.test(code) ? code : null;

  return (
    <AdminInternalMap
      apiBase={apiBase}
      initialUploadCode={initialUploadCode}
      initialFileRefs={initialFileRefs}
    />
  );
}
