/** Nhãn tin chủ tin đã xoá (xoá mềm) — tin ẩn với người dùng, dữ liệu giữ cho thống kê */
export function DeletedByOwnerBadge({ deletedAt }: { deletedAt?: string | null }) {
  if (!deletedAt) return null;
  return (
    <span
      className="inline-flex rounded-md border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700"
      title={`Chủ tin đã xoá lúc ${new Date(deletedAt).toLocaleString('vi-VN')}`}
    >
      Người dùng đã xoá
    </span>
  );
}
