/** Đơn vị hành chính TP. Cần Thơ sau sáp nhập (mode new — tỉnh + phường/xã). */
export const CAN_THO_PROVINCE_ID = "92";
export const CAN_THO_WARDS_NEW: ReadonlyArray<{
  id: string;
  name: string;
  fullName: string;
}> = [
  { id: "31150", name: "An Bình", fullName: "Phường An Bình" },
  { id: "31531", name: "An Lạc Thôn", fullName: "Xã An Lạc Thôn" },
  { id: "31594", name: "An Ninh", fullName: "Xã An Ninh" },
  { id: "31615", name: "An Thạnh", fullName: "Xã An Thạnh" },
  { id: "31168", name: "Bình Thủy", fullName: "Phường Bình Thủy" },
  { id: "31366", name: "Châu Thành", fullName: "Xã Châu Thành" },
  { id: "31120", name: "Cái Khế", fullName: "Phường Cái Khế" },
  { id: "31186", name: "Cái Răng", fullName: "Phường Cái Răng" },
  { id: "31633", name: "Cù Lao Dung", fullName: "Xã Cù Lao Dung" },
  { id: "31261", name: "Cờ Đỏ", fullName: "Xã Cờ Đỏ" },
  { id: "31726", name: "Gia Hòa", fullName: "Xã Gia Hòa" },
  { id: "31396", name: "Hiệp Hưng", fullName: "Xã Hiệp Hưng" },
  { id: "31338", name: "Hỏa Lựu", fullName: "Xã Hỏa Lựu" },
  { id: "31393", name: "Hòa An", fullName: "Xã Hòa An" },
  { id: "31717", name: "Hòa Tú", fullName: "Xã Hòa Tú" },
  { id: "31201", name: "Hưng Phú", fullName: "Phường Hưng Phú" },
  { id: "31570", name: "Hồ Đắc Kiện", fullName: "Xã Hồ Đắc Kiện" },
  { id: "31789", name: "Khánh Hòa", fullName: "Phường Khánh Hòa" },
  { id: "31528", name: "Kế Sách", fullName: "Xã Kế Sách" },
  { id: "31810", name: "Lai Hòa", fullName: "Xã Lai Hòa" },
  { id: "31675", name: "Liêu Tú", fullName: "Xã Liêu Tú" },
  { id: "31473", name: "Long Bình", fullName: "Phường Long Bình" },
  { id: "31579", name: "Long Hưng", fullName: "Xã Long Hưng" },
  { id: "31471", name: "Long Mỹ", fullName: "Phường Long Mỹ" },
  { id: "31639", name: "Long Phú", fullName: "Xã Long Phú" },
  { id: "31480", name: "Long Phú 1", fullName: "Phường Long Phú 1" },
  { id: "31183", name: "Long Tuyền", fullName: "Phường Long Tuyền" },
  { id: "31759", name: "Lâm Tân", fullName: "Xã Lâm Tân" },
  { id: "31492", name: "Lương Tâm", fullName: "Xã Lương Tâm" },
  { id: "31679", name: "Lịch Hội Thượng", fullName: "Xã Lịch Hội Thượng" },
  { id: "31591", name: "Mỹ Hương", fullName: "Xã Mỹ Hương" },
  { id: "31603", name: "Mỹ Phước", fullName: "Xã Mỹ Phước" },
  { id: "31753", name: "Mỹ Quới", fullName: "Phường Mỹ Quới" },
  { id: "31567", name: "Mỹ Tú", fullName: "Xã Mỹ Tú" },
  { id: "31684", name: "Mỹ Xuyên", fullName: "Phường Mỹ Xuyên" },
  { id: "31340", name: "Ngã Bảy", fullName: "Phường Ngã Bảy" },
  { id: "31732", name: "Ngã Năm", fullName: "Phường Ngã Năm" },
  { id: "31723", name: "Ngọc Tố", fullName: "Xã Ngọc Tố" },
  { id: "31708", name: "Nhu Gia", fullName: "Xã Nhu Gia" },
  { id: "31552", name: "Nhơn Mỹ", fullName: "Xã Nhơn Mỹ" },
  { id: "31315", name: "Nhơn Ái", fullName: "Xã Nhơn Ái" },
  { id: "31135", name: "Ninh Kiều", fullName: "Phường Ninh Kiều" },
  { id: "31537", name: "Phong Nẫm", fullName: "Xã Phong Nẫm" },
  { id: "31299", name: "Phong Điền", fullName: "Xã Phong Điền" },
  { id: "31378", name: "Phú Hữu", fullName: "Xã Phú Hữu" },
  { id: "31756", name: "Phú Lộc", fullName: "Xã Phú Lộc" },
  { id: "31510", name: "Phú Lợi", fullName: "Phường Phú Lợi" },
  { id: "31569", name: "Phú Tâm", fullName: "Xã Phú Tâm" },
  { id: "31426", name: "Phương Bình", fullName: "Xã Phương Bình" },
  { id: "31162", name: "Phước Thới", fullName: "Phường Phước Thới" },
  { id: "31420", name: "Phụng Hiệp", fullName: "Xã Phụng Hiệp" },
  { id: "31507", name: "Sóc Trăng", fullName: "Phường Sóc Trăng" },
  { id: "31582", name: "Thuận Hòa", fullName: "Xã Thuận Hòa" },
  { id: "31228", name: "Thuận Hưng", fullName: "Phường Thuận Hưng" },
  { id: "31231", name: "Thạnh An", fullName: "Xã Thạnh An" },
  { id: "31408", name: "Thạnh Hòa", fullName: "Xã Thạnh Hòa" },
  { id: "31249", name: "Thạnh Phú", fullName: "Xã Thạnh Phú" },
  { id: "31246", name: "Thạnh Quới", fullName: "Xã Thạnh Quới" },
  { id: "31699", name: "Thạnh Thới An", fullName: "Xã Thạnh Thới An" },
  { id: "31360", name: "Thạnh Xuân", fullName: "Xã Thạnh Xuân" },
  { id: "31207", name: "Thốt Nốt", fullName: "Phường Thốt Nốt" },
  { id: "31540", name: "Thới An Hội", fullName: "Xã Thới An Hội" },
  { id: "31174", name: "Thới An Đông", fullName: "Phường Thới An Đông" },
  { id: "31264", name: "Thới Hưng", fullName: "Xã Thới Hưng" },
  { id: "31258", name: "Thới Lai", fullName: "Xã Thới Lai" },
  { id: "31157", name: "Thới Long", fullName: "Phường Thới Long" },
  { id: "31255", name: "Trung Hưng", fullName: "Xã Trung Hưng" },
  { id: "31217", name: "Trung Nhứt", fullName: "Phường Trung Nhứt" },
  { id: "31654", name: "Trường Khánh", fullName: "Xã Trường Khánh" },
  { id: "31309", name: "Trường Long", fullName: "Xã Trường Long" },
  { id: "31348", name: "Trường Long Tây", fullName: "Xã Trường Long Tây" },
  { id: "31288", name: "Trường Thành", fullName: "Xã Trường Thành" },
  { id: "31294", name: "Trường Xuân", fullName: "Xã Trường Xuân" },
  { id: "31673", name: "Trần Đề", fullName: "Xã Trần Đề" },
  { id: "31687", name: "Tài Văn", fullName: "Xã Tài Văn" },
  { id: "31147", name: "Tân An", fullName: "Phường Tân An" },
  { id: "31399", name: "Tân Bình", fullName: "Xã Tân Bình" },
  { id: "31342", name: "Tân Hòa", fullName: "Xã Tân Hòa" },
  { id: "31741", name: "Tân Long", fullName: "Xã Tân Long" },
  { id: "31213", name: "Tân Lộc", fullName: "Phường Tân Lộc" },
  { id: "31432", name: "Tân Phước Hưng", fullName: "Xã Tân Phước Hưng" },
  { id: "31666", name: "Tân Thạnh", fullName: "Xã Tân Thạnh" },
  { id: "31783", name: "Vĩnh Châu", fullName: "Phường Vĩnh Châu" },
  { id: "31795", name: "Vĩnh Hải", fullName: "Xã Vĩnh Hải" },
  { id: "31777", name: "Vĩnh Lợi", fullName: "Xã Vĩnh Lợi" },
  { id: "31804", name: "Vĩnh Phước", fullName: "Phường Vĩnh Phước" },
  { id: "31453", name: "Vĩnh Thuận Đông", fullName: "Xã Vĩnh Thuận Đông" },
  { id: "31232", name: "Vĩnh Thạnh", fullName: "Xã Vĩnh Thạnh" },
  { id: "31237", name: "Vĩnh Trinh", fullName: "Xã Vĩnh Trinh" },
  { id: "31459", name: "Vĩnh Tường", fullName: "Xã Vĩnh Tường" },
  { id: "31489", name: "Vĩnh Viễn", fullName: "Xã Vĩnh Viễn" },
  { id: "31321", name: "Vị Thanh", fullName: "Phường Vị Thanh" },
  { id: "31465", name: "Vị Thanh 1", fullName: "Xã Vị Thanh 1" },
  { id: "31441", name: "Vị Thủy", fullName: "Xã Vị Thủy" },
  { id: "31333", name: "Vị Tân", fullName: "Phường Vị Tân" },
  { id: "31495", name: "Xà Phiên", fullName: "Xã Xà Phiên" },
  { id: "31153", name: "Ô Môn", fullName: "Phường Ô Môn" },
  { id: "31273", name: "Đông Hiệp", fullName: "Xã Đông Hiệp" },
  { id: "31369", name: "Đông Phước", fullName: "Xã Đông Phước" },
  { id: "31282", name: "Đông Thuận", fullName: "Xã Đông Thuận" },
  { id: "31561", name: "Đại Hải", fullName: "Xã Đại Hải" },
  { id: "31645", name: "Đại Ngãi", fullName: "Xã Đại Ngãi" },
  { id: "31411", name: "Đại Thành", fullName: "Phường Đại Thành" },
];

export const CAN_THO_PROVINCE_NAME = 'Cần Thơ' as const;

export type CanThoWardUnit = {
  id?: string;
  name: string;
  fullName?: string;
  type?: string;
};

/** Ưu tiên: Phường → Thị trấn → Xã → còn lại */
export function wardTypePriority(typeOrFullName: string): number {
  const s = String(typeOrFullName || '').trim().toLowerCase();
  if (s.startsWith('phường')) return 0;
  if (s.startsWith('thị trấn') || s.startsWith('thi tran')) return 1;
  if (s.startsWith('xã') || s.startsWith('xa ')) return 2;
  return 3;
}

export function compareWardsByPriority(a: CanThoWardUnit, b: CanThoWardUnit): number {
  const labelA = a.fullName || a.name;
  const labelB = b.fullName || b.name;
  const pa = wardTypePriority(a.type || a.fullName || a.name);
  const pb = wardTypePriority(b.type || b.fullName || b.name);
  if (pa !== pb) return pa - pb;
  return labelA.localeCompare(labelB, 'vi', { sensitivity: 'base' });
}

/** Danh sách cố định đã sort ưu tiên Phường → Xã */
export const CAN_THO_WARDS_NEW_SORTED = [...CAN_THO_WARDS_NEW].sort(
  compareWardsByPriority,
);

export function buildWardFullName(name: string, type?: string | null): string {
  const n = String(name || '').trim();
  if (!n) return '';
  if (/^(phường|xã|thị trấn)\s/i.test(n)) return n;
  const t = String(type || '').trim();
  if (t) return `${t} ${n}`.replace(/\s+/g, ' ').trim();
  return n;
}
