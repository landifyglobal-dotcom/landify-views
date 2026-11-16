/** Kiểm tra lệch phường/xã & tên đường so với vị trí ghim (lat/lng). */

export type PinLocationExpected = {
  wardId: string;
  wardName: string;
  /** null = ghim không tìm thấy đường gần */
  streetName: string | null;
  lat: number;
  lng: number;
  checkedAt: string;
};

export type LocationMismatchDetail = {
  selectedWardId: string;
  selectedWard: string;
  selectedStreet: string;
  pinnedWardId: string;
  pinnedWard: string;
  pinnedStreet: string | null;
  mismatches: Array<'ward' | 'street'>;
  lat: number;
  lng: number;
  checkedAt: string;
};

export function normalizeStreetLabel(raw: string): string {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/^(duong|hem|ngo|pho|phuong)\s+/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function streetsMatch(a: string, b: string): boolean {
  const na = normalizeStreetLabel(a);
  const nb = normalizeStreetLabel(b);
  if (!na || !nb) return false;
  return na === nb || na.includes(nb) || nb.includes(na);
}

export function buildLocationMismatch(params: {
  pin: PinLocationExpected | null;
  selectedWardId: string;
  selectedWardLabel: string;
  selectedStreet: string;
}): LocationMismatchDetail | null {
  const { pin } = params;
  if (!pin?.wardId) return null;

  const mismatches: Array<'ward' | 'street'> = [];
  const selectedWardId = String(params.selectedWardId || '').trim();
  const selectedStreet = String(params.selectedStreet || '').trim();

  if (selectedWardId && selectedWardId !== pin.wardId) {
    mismatches.push('ward');
  }

  // Chỉ đối chiếu đường khi ghim xác định được tên đường
  if (pin.streetName) {
    if (!selectedStreet || !streetsMatch(selectedStreet, pin.streetName)) {
      mismatches.push('street');
    }
  }

  if (mismatches.length === 0) return null;

  return {
    selectedWardId,
    selectedWard: params.selectedWardLabel,
    selectedStreet: selectedStreet || '',
    pinnedWardId: pin.wardId,
    pinnedWard: pin.wardName,
    pinnedStreet: pin.streetName,
    mismatches,
    lat: pin.lat,
    lng: pin.lng,
    checkedAt: new Date().toISOString(),
  };
}
