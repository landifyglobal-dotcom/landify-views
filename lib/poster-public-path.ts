/** Đường dẫn trang tin theo người đăng — ưu tiên mã 20 ký tự. */
export function buildPosterPublicPath(opts: {
  publicCode?: string | null;
  accountId?: string | number | null;
}) {
  const code = String(opts.publicCode || '').trim();
  if (/^[A-Za-z0-9]{20}$/.test(code)) {
    return `/nguoi-dang/${encodeURIComponent(code)}`;
  }
  const id = Number(opts.accountId);
  if (Number.isFinite(id) && id > 0) {
    return `/nguoi-dang/${id}`;
  }
  return '/tin-dang-tro';
}
