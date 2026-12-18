import {
  ARTICLE_IMAGE_MAX_BYTES,
  ARTICLE_IMAGE_TYPES,
  type PlanningArticle,
} from "@/lib/planning-articles";
import { requirePlanningAdmin } from "@/lib/server/planning-admin";
import { planningFetch } from "@/lib/server/planning-fetch";
import { NextResponse } from "next/server";

/** Các trường form được chuyển sang dịch vụ quy hoạch (mọi trường khác bị bỏ). Dịch vụ kiểm tra giá trị lần nữa. */
const FIELDS = [
  "title",
  "status",
  "mapType",
  "ssn",
  "provinceId",
  "districtId",
  "wardId",
  "provinceNewId",
  "wardNewId",
  "addressText",
  "lat",
  "lng",
  "condition",
  "year",
  "pinned",
  "filePlanningId",
  "fileVectorId",
  "decisionUrl",
] as const;

/**
 * Chuyển form tạo / sửa bài viết sang dịch vụ quy hoạch. Dùng Route Handler (server action Next 14 chặn body > 1MB).
 * Chỉ ADMIN — kiểm tra trước khi đọc file.
 */
export async function forwardArticleForm(
  request: Request,
  {
    method,
    path,
    imageRequired,
  }: { method: "POST" | "PATCH"; path: string; imageRequired: boolean },
) {
  const fail = (error: string, status: number) =>
    NextResponse.json({ data: null, error }, { status });

  const admin = await requirePlanningAdmin();
  if (!admin.ok) return fail(admin.error, admin.status);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail("Không đọc được dữ liệu form.", 400);
  }

  const out = new FormData();
  for (const k of FIELDS) {
    const v = form.get(k);
    if (typeof v === "string") out.append(k, v);
  }

  const image = form.get("image");
  if (image instanceof File && image.size > 0) {
    if (!ARTICLE_IMAGE_TYPES.includes(image.type))
      return fail("Ảnh phải là PNG, JPEG hoặc WebP.", 400);
    if (image.size > ARTICLE_IMAGE_MAX_BYTES)
      return fail("Ảnh tối đa 5 MB.", 400);
    out.append("image", image, image.name);
  } else if (imageRequired) {
    return fail("Chưa chọn hình ảnh.", 400);
  }

  const res = await planningFetch<{ data?: PlanningArticle }>(path, {
    method,
    body: out,
    timeoutMs: 60_000,
  });
  if (!res.ok) return fail(res.error, res.status || 502);
  if (!res.data?.data)
    return fail("Dịch vụ quy hoạch trả dữ liệu không hợp lệ.", 502);
  return NextResponse.json({ data: res.data.data, error: null });
}
