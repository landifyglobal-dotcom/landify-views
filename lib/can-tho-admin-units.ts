/** Đơn vị hành chính TP. Cần Thơ sau sáp nhập (mode new — tỉnh + phường/xã). */
export const CAN_THO_PROVINCE_ID = "92";
/** slug: tên không dấu (vd. "ninh-kieu") — dùng cho URL /maps?ward=<slug>, duy nhất trong 103 phường/xã */
export const CAN_THO_WARDS_NEW = [
  { id: "31150", name: "An Bình", fullName: "Phường An Bình", slug: "an-binh" },
  { id: "31531", name: "An Lạc Thôn", fullName: "Xã An Lạc Thôn", slug: "an-lac-thon" },
  { id: "31594", name: "An Ninh", fullName: "Xã An Ninh", slug: "an-ninh" },
  { id: "31615", name: "An Thạnh", fullName: "Xã An Thạnh", slug: "an-thanh" },
  { id: "31168", name: "Bình Thủy", fullName: "Phường Bình Thủy", slug: "binh-thuy" },
  { id: "31366", name: "Châu Thành", fullName: "Xã Châu Thành", slug: "chau-thanh" },
  { id: "31120", name: "Cái Khế", fullName: "Phường Cái Khế", slug: "cai-khe" },
  { id: "31186", name: "Cái Răng", fullName: "Phường Cái Răng", slug: "cai-rang" },
  { id: "31633", name: "Cù Lao Dung", fullName: "Xã Cù Lao Dung", slug: "cu-lao-dung" },
  { id: "31261", name: "Cờ Đỏ", fullName: "Xã Cờ Đỏ", slug: "co-do" },
  { id: "31726", name: "Gia Hòa", fullName: "Xã Gia Hòa", slug: "gia-hoa" },
  { id: "31396", name: "Hiệp Hưng", fullName: "Xã Hiệp Hưng", slug: "hiep-hung" },
  { id: "31338", name: "Hỏa Lựu", fullName: "Xã Hỏa Lựu", slug: "hoa-luu" },
  { id: "31393", name: "Hòa An", fullName: "Xã Hòa An", slug: "hoa-an" },
  { id: "31717", name: "Hòa Tú", fullName: "Xã Hòa Tú", slug: "hoa-tu" },
  { id: "31201", name: "Hưng Phú", fullName: "Phường Hưng Phú", slug: "hung-phu" },
  { id: "31570", name: "Hồ Đắc Kiện", fullName: "Xã Hồ Đắc Kiện", slug: "ho-dac-kien" },
  { id: "31789", name: "Khánh Hòa", fullName: "Phường Khánh Hòa", slug: "khanh-hoa" },
  { id: "31528", name: "Kế Sách", fullName: "Xã Kế Sách", slug: "ke-sach" },
  { id: "31810", name: "Lai Hòa", fullName: "Xã Lai Hòa", slug: "lai-hoa" },
  { id: "31675", name: "Liêu Tú", fullName: "Xã Liêu Tú", slug: "lieu-tu" },
  { id: "31473", name: "Long Bình", fullName: "Phường Long Bình", slug: "long-binh" },
  { id: "31579", name: "Long Hưng", fullName: "Xã Long Hưng", slug: "long-hung" },
  { id: "31471", name: "Long Mỹ", fullName: "Phường Long Mỹ", slug: "long-my" },
  { id: "31639", name: "Long Phú", fullName: "Xã Long Phú", slug: "long-phu" },
  { id: "31480", name: "Long Phú 1", fullName: "Phường Long Phú 1", slug: "long-phu-1" },
  { id: "31183", name: "Long Tuyền", fullName: "Phường Long Tuyền", slug: "long-tuyen" },
  { id: "31759", name: "Lâm Tân", fullName: "Xã Lâm Tân", slug: "lam-tan" },
  { id: "31492", name: "Lương Tâm", fullName: "Xã Lương Tâm", slug: "luong-tam" },
  { id: "31679", name: "Lịch Hội Thượng", fullName: "Xã Lịch Hội Thượng", slug: "lich-hoi-thuong" },
  { id: "31591", name: "Mỹ Hương", fullName: "Xã Mỹ Hương", slug: "my-huong" },
  { id: "31603", name: "Mỹ Phước", fullName: "Xã Mỹ Phước", slug: "my-phuoc" },
  { id: "31753", name: "Mỹ Quới", fullName: "Phường Mỹ Quới", slug: "my-quoi" },
  { id: "31567", name: "Mỹ Tú", fullName: "Xã Mỹ Tú", slug: "my-tu" },
  { id: "31684", name: "Mỹ Xuyên", fullName: "Phường Mỹ Xuyên", slug: "my-xuyen" },
  { id: "31340", name: "Ngã Bảy", fullName: "Phường Ngã Bảy", slug: "nga-bay" },
  { id: "31732", name: "Ngã Năm", fullName: "Phường Ngã Năm", slug: "nga-nam" },
  { id: "31723", name: "Ngọc Tố", fullName: "Xã Ngọc Tố", slug: "ngoc-to" },
  { id: "31708", name: "Nhu Gia", fullName: "Xã Nhu Gia", slug: "nhu-gia" },
  { id: "31552", name: "Nhơn Mỹ", fullName: "Xã Nhơn Mỹ", slug: "nhon-my" },
  { id: "31315", name: "Nhơn Ái", fullName: "Xã Nhơn Ái", slug: "nhon-ai" },
  { id: "31135", name: "Ninh Kiều", fullName: "Phường Ninh Kiều", slug: "ninh-kieu" },
  { id: "31537", name: "Phong Nẫm", fullName: "Xã Phong Nẫm", slug: "phong-nam" },
  { id: "31299", name: "Phong Điền", fullName: "Xã Phong Điền", slug: "phong-dien" },
  { id: "31378", name: "Phú Hữu", fullName: "Xã Phú Hữu", slug: "phu-huu" },
  { id: "31756", name: "Phú Lộc", fullName: "Xã Phú Lộc", slug: "phu-loc" },
  { id: "31510", name: "Phú Lợi", fullName: "Phường Phú Lợi", slug: "phu-loi" },
  { id: "31569", name: "Phú Tâm", fullName: "Xã Phú Tâm", slug: "phu-tam" },
  { id: "31426", name: "Phương Bình", fullName: "Xã Phương Bình", slug: "phuong-binh" },
  { id: "31162", name: "Phước Thới", fullName: "Phường Phước Thới", slug: "phuoc-thoi" },
  { id: "31420", name: "Phụng Hiệp", fullName: "Xã Phụng Hiệp", slug: "phung-hiep" },
  { id: "31507", name: "Sóc Trăng", fullName: "Phường Sóc Trăng", slug: "soc-trang" },
  { id: "31582", name: "Thuận Hòa", fullName: "Xã Thuận Hòa", slug: "thuan-hoa" },
  { id: "31228", name: "Thuận Hưng", fullName: "Phường Thuận Hưng", slug: "thuan-hung" },
  { id: "31231", name: "Thạnh An", fullName: "Xã Thạnh An", slug: "thanh-an" },
  { id: "31408", name: "Thạnh Hòa", fullName: "Xã Thạnh Hòa", slug: "thanh-hoa" },
  { id: "31249", name: "Thạnh Phú", fullName: "Xã Thạnh Phú", slug: "thanh-phu" },
  { id: "31246", name: "Thạnh Quới", fullName: "Xã Thạnh Quới", slug: "thanh-quoi" },
  { id: "31699", name: "Thạnh Thới An", fullName: "Xã Thạnh Thới An", slug: "thanh-thoi-an" },
  { id: "31360", name: "Thạnh Xuân", fullName: "Xã Thạnh Xuân", slug: "thanh-xuan" },
  { id: "31207", name: "Thốt Nốt", fullName: "Phường Thốt Nốt", slug: "thot-not" },
  { id: "31540", name: "Thới An Hội", fullName: "Xã Thới An Hội", slug: "thoi-an-hoi" },
  { id: "31174", name: "Thới An Đông", fullName: "Phường Thới An Đông", slug: "thoi-an-dong" },
  { id: "31264", name: "Thới Hưng", fullName: "Xã Thới Hưng", slug: "thoi-hung" },
  { id: "31258", name: "Thới Lai", fullName: "Xã Thới Lai", slug: "thoi-lai" },
  { id: "31157", name: "Thới Long", fullName: "Phường Thới Long", slug: "thoi-long" },
  { id: "31255", name: "Trung Hưng", fullName: "Xã Trung Hưng", slug: "trung-hung" },
  { id: "31217", name: "Trung Nhứt", fullName: "Phường Trung Nhứt", slug: "trung-nhut" },
  { id: "31654", name: "Trường Khánh", fullName: "Xã Trường Khánh", slug: "truong-khanh" },
  { id: "31309", name: "Trường Long", fullName: "Xã Trường Long", slug: "truong-long" },
  { id: "31348", name: "Trường Long Tây", fullName: "Xã Trường Long Tây", slug: "truong-long-tay" },
  { id: "31288", name: "Trường Thành", fullName: "Xã Trường Thành", slug: "truong-thanh" },
  { id: "31294", name: "Trường Xuân", fullName: "Xã Trường Xuân", slug: "truong-xuan" },
  { id: "31673", name: "Trần Đề", fullName: "Xã Trần Đề", slug: "tran-de" },
  { id: "31687", name: "Tài Văn", fullName: "Xã Tài Văn", slug: "tai-van" },
  { id: "31147", name: "Tân An", fullName: "Phường Tân An", slug: "tan-an" },
  { id: "31399", name: "Tân Bình", fullName: "Xã Tân Bình", slug: "tan-binh" },
  { id: "31342", name: "Tân Hòa", fullName: "Xã Tân Hòa", slug: "tan-hoa" },
  { id: "31741", name: "Tân Long", fullName: "Xã Tân Long", slug: "tan-long" },
  { id: "31213", name: "Tân Lộc", fullName: "Phường Tân Lộc", slug: "tan-loc" },
  { id: "31432", name: "Tân Phước Hưng", fullName: "Xã Tân Phước Hưng", slug: "tan-phuoc-hung" },
  { id: "31666", name: "Tân Thạnh", fullName: "Xã Tân Thạnh", slug: "tan-thanh" },
  { id: "31783", name: "Vĩnh Châu", fullName: "Phường Vĩnh Châu", slug: "vinh-chau" },
  { id: "31795", name: "Vĩnh Hải", fullName: "Xã Vĩnh Hải", slug: "vinh-hai" },
  { id: "31777", name: "Vĩnh Lợi", fullName: "Xã Vĩnh Lợi", slug: "vinh-loi" },
  { id: "31804", name: "Vĩnh Phước", fullName: "Phường Vĩnh Phước", slug: "vinh-phuoc" },
  { id: "31453", name: "Vĩnh Thuận Đông", fullName: "Xã Vĩnh Thuận Đông", slug: "vinh-thuan-dong" },
  { id: "31232", name: "Vĩnh Thạnh", fullName: "Xã Vĩnh Thạnh", slug: "vinh-thanh" },
  { id: "31237", name: "Vĩnh Trinh", fullName: "Xã Vĩnh Trinh", slug: "vinh-trinh" },
  { id: "31459", name: "Vĩnh Tường", fullName: "Xã Vĩnh Tường", slug: "vinh-tuong" },
  { id: "31489", name: "Vĩnh Viễn", fullName: "Xã Vĩnh Viễn", slug: "vinh-vien" },
  { id: "31321", name: "Vị Thanh", fullName: "Phường Vị Thanh", slug: "vi-thanh" },
  { id: "31465", name: "Vị Thanh 1", fullName: "Xã Vị Thanh 1", slug: "vi-thanh-1" },
  { id: "31441", name: "Vị Thủy", fullName: "Xã Vị Thủy", slug: "vi-thuy" },
  { id: "31333", name: "Vị Tân", fullName: "Phường Vị Tân", slug: "vi-tan" },
  { id: "31495", name: "Xà Phiên", fullName: "Xã Xà Phiên", slug: "xa-phien" },
  { id: "31153", name: "Ô Môn", fullName: "Phường Ô Môn", slug: "o-mon" },
  { id: "31273", name: "Đông Hiệp", fullName: "Xã Đông Hiệp", slug: "dong-hiep" },
  { id: "31369", name: "Đông Phước", fullName: "Xã Đông Phước", slug: "dong-phuoc" },
  { id: "31282", name: "Đông Thuận", fullName: "Xã Đông Thuận", slug: "dong-thuan" },
  { id: "31561", name: "Đại Hải", fullName: "Xã Đại Hải", slug: "dai-hai" },
  { id: "31645", name: "Đại Ngãi", fullName: "Xã Đại Ngãi", slug: "dai-ngai" },
  { id: "31411", name: "Đại Thành", fullName: "Phường Đại Thành", slug: "dai-thanh" },
] as const;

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
