export type UploadMemberStatRow = {
  accountId: number;
  fullname: string;
  email: string;
  totalUploads: number;
  uploadsThisMonth: number;
  deletedCount: number;
};

export type UploadStatsSummary = {
  totalUploads: number;
  uploadsThisMonth: number;
  deletedCount: number;
  /** Số tài khoản đã từng upload (phạm vi tổ chức) */
  uploadersCount: number;
  formatBreakdown: Array<{
    fileExt: string;
    totalUploads: number;
  }>;
  memberUploadBreakdown: Array<{
    accountId: number;
    fullname: string;
    email: string;
    totalUploads: number;
  }>;
  members: UploadMemberStatRow[];
};

export type UploadStatisticsPayload = {
  generatedAt: string;
  individual: UploadStatsSummary;
  organization: UploadStatsSummary | null;
};

export type FetchUploadStatisticsInput = {
  viewerDisplayName: string;
  viewerEmail: string;
  includeOrganization: boolean;
  fromDate?: string;
  toDate?: string;
};

type ItemUploadStatsApiRow = {
  uploadedByAccountId: number;
  uploadedByEmail: string | null;
  uploadedByName: string | null;
  totalItemFileUploads: number;
  deletedItemFileUploads: number;
  allItemsCreatedInSelectedMonth: number;
};

type ItemUploadStatsApiResponse = {
  scope?: string;
  monthYear?: string;
  rangeMode?: 'month' | 'custom';
  selectedRangeUtc?: { from: string; to: string };
  totalItemFileUploads?: number;
  deletedItemFileUploads?: number;
  allItemsCreatedInSelectedMonth?: number;
  memberAccountsWithUploads?: number;
  formatBreakdownInSelectedRange?: Array<{
    fileExt: string;
    totalItemFileUploads: number;
  }>;
  memberFileUploadBreakdownInSelectedRange?: Array<{
    uploadedByAccountId: number;
    uploadedByEmail: string | null;
    uploadedByName: string | null;
    totalFileUploads: number;
  }>;
  byMember?: ItemUploadStatsApiRow[];
  message?: string;
};

function toDateKey(value: Date): string {
  const y = value.getFullYear();
  const m = String(value.getMonth() + 1).padStart(2, '0');
  const d = String(value.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function resolveDefaultDateRange() {
  const now = new Date();
  const from = new Date(now.getFullYear(), now.getMonth(), 1);
  return {
    fromDate: toDateKey(from),
    toDate: toDateKey(now),
  };
}

function mapApiSummary(payload: ItemUploadStatsApiResponse): UploadStatsSummary {
  const members: UploadMemberStatRow[] = (payload.byMember ?? []).map((row) => ({
    accountId: Number(row.uploadedByAccountId) || 0,
    fullname:
      String(row.uploadedByName || '').trim() ||
      String(row.uploadedByEmail || '').trim() ||
      `Tài khoản #${Number(row.uploadedByAccountId) || 0}`,
    email: String(row.uploadedByEmail || '').trim(),
    totalUploads: Number(row.totalItemFileUploads) || 0,
    uploadsThisMonth: Number(row.allItemsCreatedInSelectedMonth) || 0,
    deletedCount: Number(row.deletedItemFileUploads) || 0,
  }));

  return {
    totalUploads: Number(payload.totalItemFileUploads) || 0,
    uploadsThisMonth: Number(payload.allItemsCreatedInSelectedMonth) || 0,
    deletedCount: Number(payload.deletedItemFileUploads) || 0,
    uploadersCount: Number(payload.memberAccountsWithUploads) || 0,
    formatBreakdown: (payload.formatBreakdownInSelectedRange ?? []).map((row) => ({
      fileExt: String(row.fileExt || 'unknown'),
      totalUploads: Number(row.totalItemFileUploads) || 0,
    })),
    memberUploadBreakdown: (payload.memberFileUploadBreakdownInSelectedRange ?? []).map((row) => ({
      accountId: Number(row.uploadedByAccountId) || 0,
      fullname:
        String(row.uploadedByName || '').trim() ||
        String(row.uploadedByEmail || '').trim() ||
        `Tài khoản #${Number(row.uploadedByAccountId) || 0}`,
      email: String(row.uploadedByEmail || '').trim(),
      totalUploads: Number(row.totalFileUploads) || 0,
    })),
    members,
  };
}

export async function fetchUploadStatistics(input: FetchUploadStatisticsInput): Promise<UploadStatisticsPayload> {
  const fallbackRange = resolveDefaultDateRange();
  const fromDate = input.fromDate ?? fallbackRange.fromDate;
  const toDate = input.toDate ?? fallbackRange.toDate;
  const query = new URLSearchParams({ fromDate, toDate });
  const response = await fetch(`/api/controller-gis/upload-data/statistical-account/item-file-uploads?${query.toString()}`, {
    cache: 'no-store',
  });

  const raw = (await response.json().catch(() => null)) as ItemUploadStatsApiResponse | null;
  if (!response.ok) {
    throw new Error(raw?.message || 'Không tải được thống kê upload.');
  }
  if (!raw || typeof raw !== 'object') {
    throw new Error('Dữ liệu thống kê không hợp lệ.');
  }

  const summary = mapApiSummary(raw);
  const scope = String(raw.scope || '').toUpperCase();
  const isOrganizationScope = scope !== 'SELF';

  const individual = summary;
  const organization = input.includeOrganization && isOrganizationScope ? summary : null;

  return {
    generatedAt: new Date().toISOString(),
    individual,
    organization,
  };
}
