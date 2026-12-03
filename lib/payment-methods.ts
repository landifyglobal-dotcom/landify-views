/** Cấu hình thanh toán (tài khoản nhận tiền) — đồng bộ API Nest `/admin/payment-methods`, `/payment-methods`. */

/** Một dòng bảng payment_method (9 cột). */
export type PaymentMethod = {
  id: number;
  code: string;
  name: string;
  iconUrl: string | null;
  accountNumber: string;
  accountName: string;
  isActive: boolean;
  createdBy: number | null;
  createdAt: string | null;
};

/** Dữ liệu form gửi lên API (null = gỡ icon). */
export type PaymentMethodInput = {
  code: string;
  name: string;
  iconUrl: string | null;
  accountNumber: string;
  accountName: string;
  isActive: boolean;
};

export const EMPTY_PAYMENT_METHOD_INPUT: PaymentMethodInput = {
  code: '',
  name: '',
  iconUrl: null,
  accountNumber: '',
  accountName: '',
  isActive: true,
};

/**
 * Gợi ý điền nhanh: tên viết tắt / tên đầy đủ của ngân hàng phổ biến.
 * Mã BIN NAPAS chỉ dùng để tạo VietQR — không lưu vào cấu hình.
 */
export const BANK_PRESETS: Array<{ code: string; name: string; bin: string }> = [
  { code: 'VCB', name: 'Ngân hàng TMCP Ngoại thương Việt Nam (Vietcombank)', bin: '970436' },
  { code: 'BIDV', name: 'Ngân hàng TMCP Đầu tư và Phát triển Việt Nam (BIDV)', bin: '970418' },
  { code: 'ICB', name: 'Ngân hàng TMCP Công thương Việt Nam (VietinBank)', bin: '970415' },
  { code: 'VBA', name: 'Ngân hàng Nông nghiệp và Phát triển Nông thôn (Agribank)', bin: '970405' },
  { code: 'MB', name: 'Ngân hàng TMCP Quân đội (MB Bank)', bin: '970422' },
  { code: 'TCB', name: 'Ngân hàng TMCP Kỹ thương Việt Nam (Techcombank)', bin: '970407' },
  { code: 'ACB', name: 'Ngân hàng TMCP Á Châu (ACB)', bin: '970416' },
  { code: 'VPB', name: 'Ngân hàng TMCP Việt Nam Thịnh Vượng (VPBank)', bin: '970432' },
  { code: 'STB', name: 'Ngân hàng TMCP Sài Gòn Thương Tín (Sacombank)', bin: '970403' },
  { code: 'TPB', name: 'Ngân hàng TMCP Tiên Phong (TPBank)', bin: '970423' },
  { code: 'VIB', name: 'Ngân hàng TMCP Quốc tế Việt Nam (VIB)', bin: '970441' },
  { code: 'SHB', name: 'Ngân hàng TMCP Sài Gòn – Hà Nội (SHB)', bin: '970443' },
  { code: 'HDB', name: 'Ngân hàng TMCP Phát triển TP.HCM (HDBank)', bin: '970437' },
  { code: 'OCB', name: 'Ngân hàng TMCP Phương Đông (OCB)', bin: '970448' },
  { code: 'MSB', name: 'Ngân hàng TMCP Hàng Hải Việt Nam (MSB)', bin: '970426' },
];

/** Mã BIN NAPAS tra theo tên viết tắt ngân hàng (không lưu). */
export function findBankBin(code: string | null | undefined) {
  const c = String(code ?? '').trim().toUpperCase();
  return BANK_PRESETS.find((p) => p.code === c)?.bin ?? null;
}

/**
 * Ảnh VietQR từ tên viết tắt ngân hàng + STK.
 * Ưu tiên BIN tra từ BANK_PRESETS; ngân hàng ngoài danh sách thì gửi thẳng tên viết tắt
 * (VietQR nhận BIN hoặc mã ngân hàng) — cần quét thử để chắc chắn.
 */
export function buildVietQrUrl(params: {
  bankCode?: string | null;
  accountNumber?: string | null;
  accountName?: string | null;
  amount?: number;
  addInfo?: string;
  /** compact2 = QR kèm chữ (STK, số tiền…); compact = chỉ QR + logo VietQR/NAPAS/ngân hàng */
  template?: 'compact' | 'compact2';
}) {
  const template = params.template ?? 'compact2';
  const bankId = findBankBin(params.bankCode) ?? String(params.bankCode ?? '').trim().toUpperCase();
  const account = String(params.accountNumber ?? '').replace(/\s+/g, '');
  if (!bankId || !account) return null;
  const query = new URLSearchParams();
  if (params.amount && params.amount > 0) query.set('amount', String(Math.round(params.amount)));
  if (params.addInfo) query.set('addInfo', params.addInfo);
  if (params.accountName) query.set('accountName', params.accountName);
  const qs = query.toString();
  return `https://img.vietqr.io/image/${encodeURIComponent(bankId)}-${encodeURIComponent(account)}-${template}.png${qs ? `?${qs}` : ''}`;
}

function str(value: unknown): string | null {
  if (value == null) return null;
  const s = String(value).trim();
  return s ? s : null;
}

export function normalizePaymentMethod(raw: unknown): PaymentMethod | null {
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as Record<string, unknown>;
  const id = Number(row.id);
  const code = str(row.code);
  const accountNumber = str(row.accountNumber);
  if (!Number.isFinite(id) || !code || !accountNumber) return null;
  const createdBy = Number(row.createdBy);
  return {
    id,
    code,
    name: str(row.name) ?? code,
    iconUrl: str(row.iconUrl),
    accountNumber,
    accountName: str(row.accountName) ?? '',
    isActive: row.isActive !== false,
    createdBy: Number.isInteger(createdBy) && createdBy > 0 ? createdBy : null,
    createdAt: str(row.createdAt),
  };
}

export function normalizePaymentMethodList(raw: unknown): PaymentMethod[] {
  const items =
    raw && typeof raw === 'object' && Array.isArray((raw as { items?: unknown }).items)
      ? (raw as { items: unknown[] }).items
      : Array.isArray(raw)
        ? raw
        : [];
  return items
    .map(normalizePaymentMethod)
    .filter((item): item is PaymentMethod => item != null);
}

export function toPaymentMethodInput(item: PaymentMethod): PaymentMethodInput {
  return {
    code: item.code,
    name: item.name,
    iconUrl: item.iconUrl,
    accountNumber: item.accountNumber,
    accountName: item.accountName,
    isActive: item.isActive,
  };
}
