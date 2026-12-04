export type AdminUsersParsedQuery = {
  page: number;
  limit: number;
  keyword?: string;
  accountType?: string;
  status?: string;
  role?: string;
  registeredFrom?: string;
  registeredTo?: string;
  newWithinDays?: number;
  /** '1' = được duyệt tin tự động, '0' = kiểm duyệt thường */
  listingAutoApprove?: '1' | '0';
  sortBy: 'created_at' | 'updated_at';
  sortOrder: 'ASC' | 'DESC';
};

function first(raw: Record<string, string | string[] | undefined>, key: string): string | undefined {
  const v = raw[key];
  if (v === undefined) return undefined;
  const s = Array.isArray(v) ? v[0] : v;
  if (s === '' || s === undefined) return undefined;
  return s;
}

/** Chuỗi ngày `YYYY-MM-DD` hoặc ISO đầy đủ → ISO gửi API (đầu/cuối ngày UTC). */
function normalizeRegisteredBoundary(
  value: string | undefined,
  endOfDay: boolean,
): string | undefined {
  if (!value?.trim()) return undefined;
  const v = value.trim();
  const dayOnly = /^(\d{4}-\d{2}-\d{2})$/.exec(v);
  if (dayOnly) {
    return endOfDay ? `${dayOnly[1]}T23:59:59.999Z` : `${dayOnly[1]}T00:00:00.000Z`;
  }
  return v;
}

export function parseAdminUsersSearchParams(
  raw: Record<string, string | string[] | undefined>,
): AdminUsersParsedQuery {
  const page = Math.max(1, parseInt(first(raw, 'page') || '1', 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(first(raw, 'limit') || '20', 10) || 20));
  const keyword = first(raw, 'keyword')?.trim() || undefined;

  const at = first(raw, 'accountType');
  const accountType =
    at === 'PERSONAL' || at === 'ORGANIZATION' ? at : undefined;

  const st = first(raw, 'status');
  const status = st === 'ACTIVE' || st === 'INACTIVE' ? st : undefined;

  const rl = first(raw, 'role');
  const role =
    rl === 'ADMIN' || rl === 'MANAGER' || rl === 'CUSTOMER' ? rl : undefined;

  const rawFrom = first(raw, 'registeredFrom')?.trim();
  const rawTo = first(raw, 'registeredTo')?.trim();
  const registeredFrom = normalizeRegisteredBoundary(rawFrom, false);
  const registeredTo = normalizeRegisteredBoundary(rawTo, true);

  let newWithinDays: number | undefined;
  const nwd = first(raw, 'newWithinDays');
  if (nwd !== undefined) {
    const n = parseInt(nwd, 10);
    if (Number.isFinite(n) && n >= 1 && n <= 365) {
      newWithinDays = n;
    }
  }

  const la = first(raw, 'listingAutoApprove');
  const listingAutoApprove = la === '1' || la === '0' ? la : undefined;

  const sb = first(raw, 'sortBy');
  const sortBy: 'created_at' | 'updated_at' = sb === 'updated_at' ? 'updated_at' : 'created_at';

  const so = first(raw, 'sortOrder')?.toUpperCase();
  const sortOrder: 'ASC' | 'DESC' = so === 'ASC' ? 'ASC' : 'DESC';

  return {
    page,
    limit,
    keyword,
    accountType,
    status,
    role,
    registeredFrom,
    registeredTo,
    newWithinDays,
    listingAutoApprove,
    sortBy,
    sortOrder,
  };
}

/** Query string for `/admin/users` (relative URL). */
export function buildAdminUsersHref(
  query: AdminUsersParsedQuery,
  overrides?: Partial<AdminUsersParsedQuery>,
): string {
  const q = { ...query, ...overrides };
  const p = new URLSearchParams();
  p.set('page', String(q.page));
  p.set('limit', String(q.limit));
  if (q.keyword) p.set('keyword', q.keyword);
  if (q.accountType) p.set('accountType', q.accountType);
  if (q.status) p.set('status', q.status);
  if (q.role) p.set('role', q.role);
  const fromParam = toUrlDateParam(q.registeredFrom) ?? q.registeredFrom;
  const toParam = toUrlDateParam(q.registeredTo) ?? q.registeredTo;
  if (fromParam) p.set('registeredFrom', fromParam);
  if (toParam) p.set('registeredTo', toParam);
  if (q.newWithinDays != null) p.set('newWithinDays', String(q.newWithinDays));
  if (q.listingAutoApprove) p.set('listingAutoApprove', q.listingAutoApprove);
  p.set('sortBy', q.sortBy);
  p.set('sortOrder', q.sortOrder);
  return `/admin/users?${p.toString()}`;
}

function toUrlDateParam(iso: string | undefined): string | undefined {
  if (!iso?.trim()) return undefined;
  const m = iso.trim().match(/^(\d{4}-\d{2}-\d{2})/);
  return m?.[1];
}

/** Giá trị `defaultValue` cho `<input type="date" />` từ ISO đã parse. */
export function isoToDateInputValue(iso: string | undefined): string {
  if (!iso?.trim()) return '';
  const m = iso.trim().match(/^(\d{4}-\d{2}-\d{2})/);
  return m?.[1] ?? '';
}

/** Query string for Nest `GET /account/admin/users`. */
export function buildAdminUsersApiQuery(query: AdminUsersParsedQuery): string {
  const p = new URLSearchParams();
  p.set('page', String(query.page));
  p.set('limit', String(query.limit));
  if (query.keyword) p.set('keyword', query.keyword);
  if (query.accountType) p.set('accountType', query.accountType);
  if (query.status) p.set('status', query.status);
  if (query.role) p.set('role', query.role);
  const apiFrom = query.registeredFrom;
  const apiTo = query.registeredTo;
  if (apiFrom) p.set('registeredFrom', apiFrom);
  if (apiTo) p.set('registeredTo', apiTo);
  if (query.newWithinDays != null) p.set('newWithinDays', String(query.newWithinDays));
  if (query.listingAutoApprove) p.set('listingAutoApprove', query.listingAutoApprove);
  p.set('sortBy', query.sortBy);
  p.set('sortOrder', query.sortOrder);
  return p.toString();
}
