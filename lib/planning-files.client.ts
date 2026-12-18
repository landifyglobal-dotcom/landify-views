import type { MapFileLocation, PlanningMapFile } from "@/lib/planning-files";

export type MapFileUploadFields = {
  title: string;
  year: string;
  note: string;
  location: MapFileLocation;
  /** chỉ geojson / dgn (lưu posts_planning): 1 = QHSDD, 2 = QHXD; dgn: level, kinh tuyến trục (trống = mặc định của dịch vụ) */
  planning?: {
    type: "1" | "2";
    /** dgn: level cần lấy, THEO THỨ TỰ TRÊN → DƯỚI (khi levelOrder = level) */
    levels?: string;
    /** dgn: level = theo thứ tự levels; priority = display priority MicroStation */
    levelOrder?: "level" | "priority";
    ktt?: string;
  };
};

/** POST multipart lên /api/admin/planning/map-files bằng XHR để có tiến độ tải lên (chạy ở trình duyệt). */
export function postMapFile(
  file: File,
  fields: MapFileUploadFields,
  onProgress: (pct: number) => void,
) {
  return new Promise<{ data: PlanningMapFile | null; error: string | null }>(
    (resolve) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", "/api/admin/planning/map-files");
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable)
          onProgress(Math.round((e.loaded / e.total) * 100));
      };
      xhr.onerror = () =>
        resolve({ data: null, error: "Mất kết nối khi tải lên." });
      xhr.ontimeout = () => resolve({ data: null, error: "Tải lên quá lâu." });
      xhr.onload = () => {
        try {
          const body = JSON.parse(xhr.responseText) as {
            data: PlanningMapFile | null;
            error: string | null;
          };
          resolve(
            xhr.status >= 200 && xhr.status < 300
              ? body
              : { data: null, error: body.error ?? `Lỗi ${xhr.status}` },
          );
        } catch {
          resolve({ data: null, error: `Máy chủ trả lỗi ${xhr.status}.` });
        }
      };

      // field text đặt TRƯỚC file: dịch vụ đọc được thuộc tính ngay khi bắt đầu nhận file
      const fd = new FormData();
      if (fields.title.trim()) fd.append("title", fields.title.trim());
      if (fields.year.trim()) fd.append("year", fields.year.trim());
      if (fields.note.trim()) fd.append("note", fields.note.trim());
      if (fields.planning) {
        fd.append("type", fields.planning.type);
        if (fields.planning.levels?.trim())
          fd.append("levels", fields.planning.levels.trim());
        if (fields.planning.levelOrder)
          fd.append("levelOrder", fields.planning.levelOrder);
        if (fields.planning.ktt?.trim())
          fd.append("ktt", fields.planning.ktt.trim());
      }
      const loc = fields.location;
      if (loc.ssn) {
        fd.append("ssn", "true");
        if (loc.provinceNewId) fd.append("provinceNewId", loc.provinceNewId);
        if (loc.wardNewId.length)
          fd.append("wardNewId", loc.wardNewId.join(","));
      } else {
        if (loc.provinceId) fd.append("provinceId", loc.provinceId);
        if (loc.districtId) fd.append("districtId", loc.districtId);
        if (loc.wardId.length) fd.append("wardId", loc.wardId.join(","));
      }
      fd.append("file", file, file.name);
      xhr.send(fd);
    },
  );
}
