import type { TextImportResult } from '@/lib/listing-text-import';

/**
 * Bóc tách bài đăng thô (Facebook / Zalo…) bằng quy tắc + regex, chạy hoàn toàn trên trình duyệt.
 * Không dùng AI: chỉ lấy những gì NHẬN DIỆN CHẮC CHẮN, chỗ nào không chắc để trống cho người đăng tự nhập.
 * Không dùng lookbehind trong regex (Safari < 16.4 không hỗ trợ).
 */

export type ParseContext = {
  /** Loại phòng form đang có — chỉ trả giá trị nằm trong danh sách */
  roomTypes: readonly string[];
  /** Nhãn tiện ích / điều kiện hợp lệ của form — chỉ trả nhãn nằm trong danh sách */
  catalog: readonly string[];
};

const TITLE_MAX = 100;
const DESCRIPTION_MAX = 2000;

// ---------------------------------------------------------------------------
// Làm sạch văn bản
// ---------------------------------------------------------------------------

const EMOJI_RE = /[\u{1F000}-\u{1FAFF}\u{2190}-\u{21FF}\u{2300}-\u{23FF}\u{2460}-\u{27BF}\u{2900}-\u{297F}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}\u{20E3}]/gu;
const URL_RE = /(?:https?:\/\/|www\.)\S+/gi;
const EMAIL_RE = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const PHONE_RE = /(^|[^\d.,])((?:\+?84|0)[\s.-]?\d(?:[\s.-]?\d){7,9})(?!\d)/g;
const CONTACT_LABEL_RE =
  /\(?\s*(?:^|[^\p{L}])(?:lh|liên hệ|zalo|sđt|sdt|hotline|call|gọi|đt|phone|tel|ib|inbox)(?![\p{L}])\s*\)?[\s:.\-–,/]*/giu;

const WORD_FIXES: Array<[RegExp, string]> = [
  [/polytecnic/gi, 'Polytechnic'],
];

function fixSpelling(s: string): string {
  // "Ko" / "ko" / "k0" / "hok" → "Không" / "không" (giữ chữ hoa đầu câu)
  let out = s.replace(/(^|[^\p{L}\p{N}])(ko|k0|hok)(?![\p{L}\p{N}])/giu, (_m, pre: string, w: string) =>
    `${pre}${w[0] === w[0].toUpperCase() && /\p{L}/u.test(w[0]) ? 'Không' : 'không'}`,
  );
  for (const [re, to] of WORD_FIXES) out = out.replace(re, to);
  return out;
}

function letterStats(s: string): { letters: number; upper: number } {
  let letters = 0;
  let upper = 0;
  for (const ch of s) {
    if (ch.toLowerCase() !== ch.toUpperCase()) {
      letters++;
      if (ch === ch.toUpperCase()) upper++;
    }
  }
  return { letters, upper };
}

/** Tiêu đề viết HOA gần hết → viết hoa chữ cái đầu mỗi từ ("PHÒNG TRỌ MỚI" → "Phòng Trọ Mới") */
function titleCase(line: string): string {
  const { letters, upper } = letterStats(line);
  if (letters < 8 || upper / letters <= 0.6) return line;
  return line.toLowerCase().replace(/(^|[\s(\-–/])(\p{L})/gu, (_m, pre: string, ch: string) => pre + ch.toUpperCase());
}

/** Dòng viết HOA gần hết → chữ thường, viết hoa chữ đầu */
function calmCaps(line: string): string {
  const { letters, upper } = letterStats(line);
  if (letters < 8 || upper / letters <= 0.6) return line;
  const lower = line.toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

type Cleaned = { lines: string[]; contactRemoved: boolean };

function cleanLines(raw: string): Cleaned {
  let contactRemoved = false;
  const text = raw
    .normalize('NFC')
    .replace(/\r\n?/g, '\n')
    .replace(/[   ]/g, ' ')
    .replace(EMOJI_RE, ' ')
    .replace(URL_RE, () => {
      contactRemoved = true;
      return ' ';
    })
    .replace(EMAIL_RE, () => {
      contactRemoved = true;
      return ' ';
    });

  const lines: string[] = [];
  for (const src of text.split('\n')) {
    let line = src;
    let hadPhone = false;
    line = line.replace(PHONE_RE, (_m, pre: string) => {
      hadPhone = true;
      return `${pre} `;
    });
    if (hadPhone) {
      contactRemoved = true;
      line = line.replace(CONTACT_LABEL_RE, ' ');
    }
    line = line.replace(/[ \t]+/g, ' ').trim();
    // Dòng chỉ còn "chữ ký" liên hệ (vd "Anh Nam") sau khi bỏ số điện thoại → bỏ cả dòng
    if (hadPhone && !/\d/.test(line) && line.replace(/[^\p{L}]/gu, '').length <= 20) line = '';
    // Dấu gạch đầu dòng kiểu Facebook: ". ", "- ", "* ", "+ " → "• "
    const bullet = /^[.\-–—*•+·▪▫●○>]+\s*/.exec(line);
    if (bullet) line = `• ${line.slice(bullet[0].length)}`.trim();
    if (line === '•' || line === '') {
      if (lines.length && lines[lines.length - 1] !== '') lines.push('');
      continue;
    }
    lines.push(fixSpelling(line));
  }
  while (lines.length && lines[lines.length - 1] === '') lines.pop();
  return { lines, contactRemoved };
}

// ---------------------------------------------------------------------------
// Số tiền
// ---------------------------------------------------------------------------

type MoneyToken = { value: number; hasUnit: boolean; hasSep: boolean; start: number; end: number };

/** "2.800.000đ", "2tr8", "1,5 triệu", "3k5", "4k", "11k" … */
const MONEY_RE =
  /(\d{1,3}(?:[.,]\d{3})+|\d+(?:[.,]\d+)?)(?:\s*(triệu|tr|củ|nghìn|ngàn|k|đồng|đ|vnd)(?![\p{L}])(\d{1,3}(?!\d))?)?/giu;

function numberFrom(s: string): { n: number; sep: boolean } {
  if (/^\d{1,3}(?:[.,]\d{3})+$/.test(s)) return { n: Number(s.replace(/[.,]/g, '')), sep: true };
  return { n: Number(s.replace(',', '.')), sep: false };
}

function moneyTokens(low: string): MoneyToken[] {
  const out: MoneyToken[] = [];
  for (const m of low.matchAll(MONEY_RE)) {
    const idx = m.index ?? 0;
    // Số dính liền chữ (vd "m2", "phòng3") hoặc nằm giữa số khác thì bỏ
    const prev = low[idx - 1];
    if (prev && /[\p{L}\d]/u.test(prev)) continue;
    const { n, sep } = numberFrom(m[1]);
    if (!Number.isFinite(n)) continue;
    const unit = m[2]?.toLowerCase();
    const tail = m[3] ? Number(`0.${m[3]}`) : 0;
    let value = n;
    if (unit === 'triệu' || unit === 'tr' || unit === 'củ') value = (n + tail) * 1_000_000;
    else if (unit === 'k' || unit === 'nghìn' || unit === 'ngàn') value = (n + tail) * 1_000;
    out.push({ value: Math.round(value), hasUnit: Boolean(unit), hasSep: sep, start: idx, end: idx + m[0].length });
  }
  return out;
}

/** Nhãn gần nhất đứng trước số tiền, trong cùng câu/dòng */
const MONEY_LABEL_RE =
  /(?:^|[^\p{L}])(cọc|điện|nước|dịch vụ|quản lý|rác|vệ sinh|wifi|internet|giữ xe|gửi xe|xe|giá|chỉ|thuê)(?![\p{L}])/giu;

function labelBefore(low: string, start: number): string {
  const from = Math.max(0, start - 30);
  let before = low.slice(from, start);
  const cut = Math.max(before.lastIndexOf('\n'), before.lastIndexOf('.'), before.lastIndexOf(';'));
  if (cut >= 0) before = before.slice(cut + 1);
  let last = '';
  for (const m of before.matchAll(MONEY_LABEL_RE)) last = m[1].toLowerCase();
  return last;
}

const PER_PERSON_RE = /^\s*(?:\/|một|mỗi)?\s*(?:người|đầu người|ng(?![\p{L}])|bạn|phòng|hộ|căn)/iu;
const PER_MONTH_RE = /^\s*(?:\/|một|mỗi)\s*(?:tháng|th(?![\p{L}]))/iu;

// ---------------------------------------------------------------------------
// Tiện ích
// ---------------------------------------------------------------------------

type AmenityRule = { re: RegExp; raw?: boolean; notAfter?: RegExp };

const NEGATION_RE = /(?:không|chưa|hết|thiếu|cấm)\s*(?:có\s*)?(?:cần\s*)?(?:thêm\s*)?$/iu;

const AMENITY_RULES: Record<string, AmenityRule> = {
  'Máy lạnh': { re: /máy lạnh|điều hòa|điều hoà|máy điều hòa/gu },
  'WC riêng': { re: /(?:wc|toilet|nvs|vệ sinh|nhà tắm|phòng tắm)\s*riêng|khép kín|wc trong phòng|toilet trong phòng/gu },
  'Nóng lạnh': { re: /nóng lạnh|máy nước nóng|bình nóng/gu },
  Wifi: { re: /wifi|wi-fi/gu },
  'Ban công': { re: /ban công/gu },
  'Tủ quần áo': { re: /tủ quần áo|tủ áo/gu },
  'Giường / nệm': { re: /giường|nệm/gu },
  Bếp: { re: /bếp|nấu ăn/gu, notAfter: /nhà\s*$/u },
  'Tủ lạnh': { re: /tủ lạnh/gu },
  'Máy giặt': { re: /máy giặt(?!\s*chung)/gu },
  'Máy giặt chung': { re: /máy giặt chung|giặt chung|sân phơi chung/gu },
  'Bàn ghế': { re: /bàn ghế|bàn học|bàn làm việc/gu },
  'Chỗ để xe': {
    re: /chỗ (?:để|đậu|gửi) xe|nhà xe|bãi (?:đậu |giữ |để )?xe|để xe|đậu xe|gửi xe|đậu được ô ?tô|sân (?:để|đậu) xe/gu,
  },
  Camera: { re: /camera|cam an ninh/gu },
  'Bảo vệ': { re: /bảo vệ/gu },
  'Thang máy': { re: /thang máy/gu },
  'Trọ mới xây': { re: /mới xây|xây mới|mới hoàn thiện/gu },
  'Ở ghép': { re: /ở ghép|phòng ghép|ghép phòng/gu },
  'Pass trọ': { re: /pass (?:lại )?(?:phòng|trọ)|sang nhượng|nhượng (?:lại )?phòng/gu },
  // Điều kiện thuê (cặp Có / Không)
  'Giờ giấc tự do': { re: /giờ (?:giấc )?tự do|tự do giờ giấc|không giới hạn giờ|ra vào tự do/gu, raw: true },
  'Giới hạn giờ': { re: /giới hạn giờ|giờ giới nghiêm|đóng cổng \d|(?:\d+\s*h|\d+\s*giờ)\s*đóng cổng/gu },
  'Cho nuôi thú cưng': { re: /(?:cho|được)\s*nuôi\s*(?:thú|pet|chó|mèo)/gu },
  'Không cho nuôi thú cưng': {
    re: /(?:không|cấm)\s*(?:cho\s*)?nuôi\s*(?:thú|pet|chó|mèo)|không\s*thú\s*cưng/gu,
    raw: true,
  },
  'Được hút thuốc': { re: /(?:được|cho)\s*hút thuốc/gu },
  'Không hút thuốc': { re: /(?:không|cấm)\s*(?:được\s*)?hút thuốc/gu, raw: true },
  'Không chung chủ': { re: /không\s*chung\s*chủ|riêng\s*chủ/gu, raw: true },
  'Chung chủ': { re: /chung chủ/gu },
  // Ưu tiên đối tượng
  'Chỉ cho sinh viên': { re: /chỉ\s*(?:cho\s*)?(?:thuê\s*)?sinh viên/gu, raw: true },
  'Chỉ cho nữ': { re: /chỉ\s*(?:cho\s*)?(?:thuê\s*)?nữ/gu, raw: true },
  'Chỉ cho nam': { re: /chỉ\s*(?:cho\s*)?(?:thuê\s*)?nam(?![\p{L}])/gu, raw: true },
  'Ưu tiên người đi làm': { re: /ưu tiên\s*(?:người\s*)?đi làm/gu, raw: true },
};

/** Có khớp mà không bị phủ định ("không wifi", "chưa có máy lạnh")? */
function matchesAmenity(low: string, rule: AmenityRule): boolean {
  for (const m of low.matchAll(rule.re)) {
    if (rule.raw) return true;
    const before = low.slice(Math.max(0, (m.index ?? 0) - 14), m.index ?? 0);
    if (NEGATION_RE.test(before)) continue;
    if (rule.notAfter?.test(before)) continue;
    return true;
  }
  return false;
}

function detectAmenities(low: string, catalog: readonly string[]): string[] {
  const out: string[] = [];
  for (const label of catalog) {
    const rule = AMENITY_RULES[label];
    const hit = rule ? matchesAmenity(low, rule) : label.length >= 4 && matchesAmenity(low, { re: new RegExp(escapeRe(label.toLowerCase()), 'gu') });
    if (hit) out.push(label);
  }
  // Hai nhãn đối lập trong cùng cặp: bỏ cả hai (bài không rõ ràng)
  return out.filter((label) => {
    const opposite = OPPOSITES[label];
    return !(opposite && out.includes(opposite));
  });
}

const OPPOSITES: Record<string, string> = {
  'Giờ giấc tự do': 'Giới hạn giờ',
  'Giới hạn giờ': 'Giờ giấc tự do',
  'Cho nuôi thú cưng': 'Không cho nuôi thú cưng',
  'Không cho nuôi thú cưng': 'Cho nuôi thú cưng',
  'Được hút thuốc': 'Không hút thuốc',
  'Không hút thuốc': 'Được hút thuốc',
  'Không chung chủ': 'Chung chủ',
  'Chung chủ': 'Không chung chủ',
};

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// ---------------------------------------------------------------------------
// Loại phòng / địa chỉ / tiêu đề / mô tả
// ---------------------------------------------------------------------------

const ROOM_TYPE_RULES: Array<{ target: string; re: RegExp; titleOnly?: boolean }> = [
  { target: 'studio', re: /studio/u },
  { target: 'căn hộ mini', re: /căn hộ|ccmn|chdv|mini\s*house|nhà mini|phòng mini/u },
  { target: 'nguyên căn', re: /nguyên căn|cho thuê nhà|nhà trệt|nhà mặt tiền|nhà phố|nhà nguyên|nhà \d+\s*(?:phòng ngủ|pn|lầu|tầng)/u },
  { target: 'nguyên căn', re: /^\s*nhà(?![\p{L}])/u, titleOnly: true },
  { target: 'phòng đơn', re: /phòng trọ|phòng đơn|nhà trọ|ký túc|kí túc|phòng/u },
];

function detectRoomType(titleLow: string, fullLow: string, roomTypes: readonly string[]): string | null {
  const find = (target: string) => roomTypes.find((t) => t.trim().toLowerCase() === target) ?? null;
  for (const scope of [titleLow, fullLow]) {
    for (const rule of ROOM_TYPE_RULES) {
      if (rule.titleOnly && scope !== titleLow) continue;
      if (!rule.re.test(scope)) continue;
      const hit = find(rule.target);
      if (hit) return hit;
    }
  }
  return null;
}

const ADDRESS_KEY_RE =
  /(?:^|[^\p{L}])(?:đường|phường|quận|huyện|xã|thị trấn|tp|thành phố|hẻm|hẽm|kv\s*\d|khu vực)(?![\p{L}])/iu;
const ADDRESS_MARK_RE = /^(?:•\s*)?(?:địa chỉ|đ\/c|đc|dc|vị trí)\s*[:\-–]\s*/iu;

function detectAddress(lines: string[]): string | null {
  const clean = (s: string) =>
    s
      .replace(ADDRESS_MARK_RE, '')
      .replace(/^•\s*/, '')
      .replace(/\s{2,}/g, ' ')
      .replace(/[\s.,;:\-–]+$/, '')
      .trim();
  // 1) dòng có nhãn "Địa chỉ:" / "ĐC:"
  for (const line of lines) {
    if (ADDRESS_MARK_RE.test(line)) {
      const s = clean(line);
      if (s.length >= 8) return s.slice(0, 160);
    }
  }
  // 2) dòng cuối bài (vị trí hay nằm cuối) có từ khoá địa chỉ và không phải câu khoảng cách
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i];
    if (!line || !ADDRESS_KEY_RE.test(line)) continue;
    if (/cách|phút|km\b|chỉ \d/iu.test(line)) continue;
    const s = clean(line);
    if (s.length >= 8 && s.length <= 160) return s;
  }
  return null;
}

function buildTitle(lines: string[]): { title: string; usedFirstLine: boolean } {
  const first = lines.find((l) => l !== '') ?? '';
  let t = first.replace(/^•\s*/, '').replace(/\s{2,}/g, ' ').trim();
  t = titleCase(t);
  let used = true;
  if (t.length > TITLE_MAX) {
    used = false;
    t = t.slice(0, TITLE_MAX);
    const cut = Math.max(t.lastIndexOf(' '), 40);
    t = t.slice(0, cut);
  }
  t = t.replace(/[\s.,;:\-–—]+$/, '');
  return { title: t, usedFirstLine: used };
}

/**
 * Thiết bị có sẵn nhưng tính thêm tiền: "máy lạnh +200k", "máy lạnh bù thêm 200k", "+200k máy lạnh".
 * Trả dòng mô tả, nhãn tiện ích tương ứng và vị trí số tiền (để không bị nhầm thành giá thuê).
 */
const SURCHARGE_ITEMS: Array<{ label: string; name: string; re: string }> = [
  { label: 'Máy lạnh', name: 'Máy lạnh', re: 'máy lạnh|máy điều hòa|máy điều hoà|điều hòa|điều hoà' },
  { label: 'Máy giặt', name: 'Máy giặt', re: 'máy giặt' },
  { label: 'Tủ lạnh', name: 'Tủ lạnh', re: 'tủ lạnh' },
  { label: 'Nóng lạnh', name: 'Nóng lạnh', re: 'máy nước nóng|nóng lạnh' },
];
const SURCHARGE_CONNECTOR = '(?:\\+|cộng thêm|cộng|bù thêm|bù|thêm|phụ thu|tính thêm|phụ phí)';
const SURCHARGE_MONEY = '(\\d{1,3}(?:[.,]\\d{3})+|\\d+(?:[.,]\\d+)?)\\s*(?:triệu|tr|nghìn|ngàn|k|đồng|đ|vnd)(?![\\p{L}])(?:\\d{1,3}(?!\\d))?';

type Surcharge = { label: string; amount: number; perMonth: boolean; line: string; start: number; end: number };

function detectSurcharges(low: string): Surcharge[] {
  const out: Surcharge[] = [];
  for (const item of SURCHARGE_ITEMS) {
    const it = `(?:${item.re})`;
    // "máy lạnh +200k" / "máy lạnh bù thêm 200k" / "máy lạnh: 200k" ; "+200k máy lạnh" / "thêm 200k tiền máy lạnh"
    const fwd = new RegExp(`${it}[^\\p{L}\\d]{0,3}(?:có\\s*)?(?:${SURCHARGE_CONNECTOR}\\s*)?${SURCHARGE_MONEY}`, 'u');
    const back = new RegExp(`${SURCHARGE_CONNECTOR}\\s*${SURCHARGE_MONEY}(?:\\s*/\\s*(?:tháng|th))?\\s*(?:tiền\\s*)?(?:cho\\s*)?${it}`, 'u');
    const m = fwd.exec(low) ?? back.exec(low);
    if (!m) continue;
    const moneyText = m[0].match(/\d[\d.,]*\s*(?:triệu|tr|nghìn|ngàn|k|đồng|đ|vnd)[\d]{0,3}/u)?.[0] ?? '';
    const tok = moneyTokens(moneyText)[0];
    if (!tok || !inRange(tok.value, 10_000, 5_000_000)) continue;
    const at = m.index ?? 0;
    const moneyAt = at + m[0].indexOf(moneyText);
    const tail = low.slice(at + m[0].length, at + m[0].length + 14);
    const perMonth = /^\s*(?:\/|một|mỗi)\s*(?:tháng|th(?![\p{L}]))/u.test(tail);
    const amountText = `${tok.value.toLocaleString('vi-VN')}đ${perMonth ? '/tháng' : ''}`;
    out.push({
      label: item.label,
      amount: tok.value,
      perMonth,
      line: `[b]${item.name}:[/b] có, bù thêm ${amountText}`,
      start: moneyAt,
      end: moneyAt + moneyText.length,
    });
  }
  return out;
}

function buildDescription(lines: string[], skipFirst: boolean, headLines: string[] = []): { text: string; truncated: boolean } {
  const body = [...lines];
  if (skipFirst) {
    const i = body.findIndex((l) => l !== '');
    if (i >= 0) body.splice(i, 1);
  }
  while (body.length && body[0] === '') body.shift();
  const rendered = body.map((raw) => {
    if (!raw) return '';
    let line = calmCaps(raw).replace(/(\d)\s*m2(?![\p{L}\d])/giu, '$1m²');
    // "Giá thuê: 4 triệu" → "[b]Giá thuê:[/b] 4 triệu"
    const m = /^(•\s*)?([\p{L}][\p{L}\s/&]{1,22}):\s*(\S.*)$/u.exec(line);
    if (m) line = `${m[1] ?? ''}[b]${m[2].trim()}:[/b] ${m[3]}`;
    return line;
  });
  let text = [...(headLines.length ? [...headLines, ''] : []), ...rendered].join('\n').replace(/\n{3,}/g, '\n\n').trim();
  let truncated = false;
  if (text.length > DESCRIPTION_MAX) {
    truncated = true;
    text = text.slice(0, DESCRIPTION_MAX);
    const cut = text.lastIndexOf('\n');
    if (cut > DESCRIPTION_MAX * 0.6) text = text.slice(0, cut);
    // tránh cắt dở thẻ [b]
    const open = text.lastIndexOf('[b]');
    if (open > text.lastIndexOf('[/b]')) text = text.slice(0, open).trimEnd();
  }
  return { text, truncated };
}

// ---------------------------------------------------------------------------
// Hàm chính
// ---------------------------------------------------------------------------

const WORD_NUMBERS: Array<[RegExp, string]> = [
  [/(^|[^\p{L}])một(?=\s+(?:tháng|người|bạn|phòng ngủ|năm))/giu, '$11'],
  [/(^|[^\p{L}])hai(?=\s+(?:tháng|người|bạn|phòng ngủ|năm))/giu, '$12'],
  [/(^|[^\p{L}])ba(?=\s+(?:tháng|người|bạn|phòng ngủ|năm))/giu, '$13'],
  [/(^|[^\p{L}])bốn(?=\s+(?:tháng|người|bạn|phòng ngủ|năm))/giu, '$14'],
];

const inRange = (n: number, min: number, max: number) => Number.isFinite(n) && n >= min && n <= max;
const dec = (s: string) => Number(s.replace(',', '.'));

export function parseListingText(input: string, ctx: ParseContext): TextImportResult {
  const warnings: string[] = [];
  const { lines, contactRemoved } = cleanLines(input);
  const flat = lines.join('\n');
  let low = flat.toLowerCase();
  for (const [re, to] of WORD_NUMBERS) low = low.replace(re, to);

  // --- tiền: giá thuê, cọc (số tiền), điện, nước, phí dịch vụ ---
  let price: number | null = null;
  let depositAmount: number | null = null;
  let electricPrice: number | null = null;
  let waterPrice: number | null = null;
  let serviceFee: number | null = null;
  let priceScore = 0;
  let sawWaterPerPerson = false;

  const surcharges = detectSurcharges(low);
  for (const tok of moneyTokens(low)) {
    // Số tiền phụ thu thiết bị (vd máy lạnh +200k) không phải giá thuê / điện / nước…
    if (surcharges.some((s) => tok.start < s.end && tok.end > s.start)) continue;
    const label = labelBefore(low, tok.start);
    const after = low.slice(tok.end, tok.end + 16);
    const valid = tok.hasUnit || tok.hasSep;
    const small = !tok.hasUnit && !tok.hasSep && tok.value > 0 && tok.value < 100;

    if (label === 'điện' || label === 'nước') {
      const perX = PER_PERSON_RE.test(after) && !PER_MONTH_RE.test(after);
      let value = tok.value;
      if (small && !/^\s*(?:khối|m3|m³|người|phòng)/u.test(after)) value *= 1000;
      else if (!valid && tok.value < 500) continue;
      if (label === 'điện') {
        if (electricPrice == null && !perX && inRange(value, 500, 20_000)) electricPrice = value;
      } else if (waterPrice == null && !sawWaterPerPerson) {
        // Form lưu giá nước theo m³; "100k/người" hay số quá lớn là cách tính khác → không tự quy đổi
        if (perX || value > 60_000) sawWaterPerPerson = true;
        else if (inRange(value, 1_000, 60_000)) waterPrice = value;
      }
      continue;
    }
    if (!valid) continue;
    if (label === 'cọc') {
      if (depositAmount == null && inRange(tok.value, 100_000, 100_000_000)) depositAmount = tok.value;
      continue;
    }
    if (label === 'dịch vụ' || label === 'quản lý' || label === 'rác' || label === 'vệ sinh') {
      if (serviceFee == null && !PER_PERSON_RE.test(after) && inRange(tok.value, 5_000, 5_000_000)) serviceFee = tok.value;
      continue;
    }
    if (label === 'wifi' || label === 'internet' || label === 'xe' || label === 'giữ xe' || label === 'gửi xe') continue;
    // Còn lại: ứng viên giá thuê
    if (!inRange(tok.value, 500_000, 200_000_000)) continue;
    if (/^\s*\/\s*(?:ngày|đêm|giờ|m2|m²)/u.test(after)) continue;
    const score =
      (label === 'giá' || label === 'chỉ' || label === 'thuê' ? 2 : 0) +
      (PER_MONTH_RE.test(after) ? 2 : 0) +
      (/triệu|tr|củ/u.test(low.slice(tok.start, tok.end)) ? 1 : 0);
    if (price == null || score > priceScore) {
      price = tok.value;
      priceScore = score;
    }
  }
  if (sawWaterPerPerson) {
    warnings.push('Giá nước trong bài tính theo người / khoán (không phải theo m³) — chưa điền ô Giá nước, nội dung vẫn nằm trong mô tả.');
  }

  // --- tiền cọc ---
  let depositMode: TextImportResult['depositMode'] = null;
  let depositMonths: number | null = null;
  if (/(?:không|miễn)\s*(?:cần\s*)?(?:đặt\s*)?cọc/u.test(low)) {
    depositMode = 'none';
  } else {
    const mMonths =
      /(?:đặt\s*)?cọc\s*[:\-–]?\s*(\d+(?:[.,]\d+)?)\s*(?:tháng|th(?![\p{L}]))/u.exec(low) ??
      /(\d+(?:[.,]\d+)?)\s*tháng\s*(?:tiền\s*)?(?:đặt\s*)?cọc/u.exec(low);
    if (mMonths && inRange(dec(mMonths[1]), 0.5, 12)) {
      depositMode = 'months';
      depositMonths = dec(mMonths[1]);
    } else if (depositAmount != null) {
      depositMode = 'amount';
    }
  }

  // --- diện tích, kích thước ---
  let length: number | null = null;
  let width: number | null = null;
  const dimRe = /(\d+(?:[.,]\d+)?)\s*(m)?\s*[x×*]\s*(\d+(?:[.,]\d+)?)\s*(m)?(?![\p{L}\d])/u.exec(low);
  if (dimRe && (dimRe[2] || dimRe[4])) {
    const a = dec(dimRe[1]);
    const b = dec(dimRe[3]);
    if (inRange(a, 1, 100) && inRange(b, 1, 100)) {
      length = Math.max(a, b);
      width = Math.min(a, b);
    }
  } else {
    const ng = /ngang\s*[:\-]?\s*(\d+(?:[.,]\d+)?)\s*m/u.exec(low);
    const dai = /dài\s*[:\-]?\s*(\d+(?:[.,]\d+)?)\s*m/u.exec(low);
    if (ng && dai && inRange(dec(ng[1]), 1, 100) && inRange(dec(dai[1]), 1, 100)) {
      length = Math.max(dec(ng[1]), dec(dai[1]));
      width = Math.min(dec(ng[1]), dec(dai[1]));
    }
  }
  let area: number | null = null;
  let areaScore = -1;
  for (const m of low.matchAll(/(\d+(?:[.,]\d+)?)\s*(?:m2|m²|m\^2|mét vuông|m vuông|m 2)(?![\p{L}\d])/gu)) {
    const v = dec(m[1]);
    if (!inRange(v, 4, 1000)) continue;
    const idx = m.index ?? 0;
    const lineStart = low.lastIndexOf('\n', idx) + 1;
    const ctxText = low.slice(Math.max(lineStart, idx - 60), idx);
    const score = /diện tích|dtsd|dt(?![\p{L}])|rộng/u.test(ctxText) ? 1 : 0;
    if (score > areaScore) {
      area = v;
      areaScore = score;
    }
  }
  if (area == null && length != null && width != null) area = Math.round(length * width * 10) / 10;

  // --- thông số khác ---
  const num = (re: RegExp, min: number, max: number): number | null => {
    const m = re.exec(low);
    if (!m) return null;
    const v = Number(m[1]);
    return inRange(v, min, max) ? v : null;
  };
  const bedrooms = num(/(\d+)\s*(?:phòng ngủ|pn)(?![\p{L}])/u, 1, 10);
  const bathrooms = num(/(\d+)\s*(?:wc|toilet|nhà vệ sinh|nvs|phòng tắm)(?![\p{L}])/u, 1, 6);
  const floorNum = num(/tầng\s*(\d{1,2})(?!\d)/u, 1, 60);

  let minLeaseMonths: number | null = null;
  const lease =
    /(?:hợp đồng|hđ)\s*(?:thuê\s*)?(?:từ|tối thiểu|ít nhất)?\s*[:\-–]?\s*(\d+)\s*(tháng|năm|th(?![\p{L}]))/u.exec(low) ??
    /(?:thuê|ở)\s*(?:tối thiểu|ít nhất)\s*(\d+)\s*(tháng|năm)/u.exec(low);
  if (lease) {
    const months = Number(lease[1]) * (lease[2] === 'năm' ? 12 : 1);
    if (inRange(months, 1, 60)) minLeaseMonths = months;
  }
  const maxOccupants =
    num(/(?:ở tối đa|tối đa|chỉ cho ở|ở)\s*(\d+)\s*(?:bạn|người|ng(?![\p{L}]))/u, 1, 20) ??
    num(/(\d+)\s*(?:người|bạn)\s*(?:\/|một|mỗi)?\s*phòng/u, 1, 20);

  // --- loại phòng, tiện ích, địa chỉ ---
  const firstLine = (lines.find((l) => l !== '') ?? '').toLowerCase();
  const roomType = detectRoomType(firstLine, low, ctx.roomTypes);
  // Thiết bị tính thêm tiền vẫn tích là tiện ích có; khoản phụ thu được ghi rõ ở đầu mô tả
  const amenities = detectAmenities(low, ctx.catalog);
  for (const s of surcharges) {
    if (ctx.catalog.includes(s.label) && !amenities.includes(s.label)) amenities.push(s.label);
  }
  const address = detectAddress(lines);

  // --- tiêu đề, mô tả ---
  const { title, usedFirstLine } = buildTitle(lines);
  // Bài chỉ có 1 dòng: dòng đó vừa là tiêu đề vừa giữ nguyên trong mô tả
  const singleLine = lines.filter((l) => l !== '').length === 1;
  const desc = buildDescription(lines, usedFirstLine && !singleLine, surcharges.map((s) => s.line));
  if (desc.truncated) warnings.push('Bài khá dài — mô tả đã được rút gọn, hãy kiểm tra lại phần cuối.');
  if (contactRemoved) {
    warnings.push('Số điện thoại / Zalo / liên kết trong bài đã được bỏ khỏi mô tả — thông tin liên hệ nhập riêng trong form.');
  }
  if (price == null) warnings.push('Chưa nhận ra giá thuê — hãy nhập ở ô Giá thuê.');
  if (area == null) warnings.push('Chưa nhận ra diện tích — hãy nhập thủ công.');

  return {
    title,
    description: desc.text,
    roomType,
    price,
    area,
    length,
    width,
    bedrooms,
    bathrooms,
    floor: floorNum != null ? String(floorNum) : null,
    depositMode,
    depositAmount: depositMode === 'amount' ? depositAmount : null,
    depositMonths: depositMode === 'months' ? depositMonths : null,
    electricPrice,
    waterPrice,
    serviceFee,
    minLeaseMonths,
    maxOccupants,
    amenities,
    address,
    surcharges: surcharges.map((s) => `${s.label} +${s.amount.toLocaleString('vi-VN')}đ${s.perMonth ? '/tháng' : ''}`),
    warnings,
  };
}
