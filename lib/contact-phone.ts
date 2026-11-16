/** Che 6 số cuối SĐT khi khách chưa đăng nhập (vd: 0901234567 → 0901******). */

export function digitsOnlyPhone(phone: string) {
  return String(phone || '').replace(/\D/g, '');
}

export function maskContactPhone(phone: string, reveal = false) {
  const raw = String(phone || '').trim();
  if (!raw) return '';
  if (reveal) return raw;
  if (raw.includes('*')) return raw;

  const digits = digitsOnlyPhone(raw);
  if (!digits) return raw;
  if (digits.length <= 6) return '*'.repeat(digits.length);
  return `${digits.slice(0, -6)}${'*'.repeat(6)}`;
}

export function isContactPhoneRevealed(display: string) {
  const raw = String(display || '').trim();
  return Boolean(raw) && !raw.includes('*');
}
