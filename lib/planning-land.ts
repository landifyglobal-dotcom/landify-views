/** Nhóm vùng quy hoạch (posts_data_planning) gộp theo level + land_code + land_name của 1 file DGN / GeoJSON */
export type LandGroupKey = {
  level: string | null;
  landCode: string | null;
  landName: string | null;
};

export type LandGroup = LandGroupKey & {
  /** màu hex phổ biến nhất trong nhóm */
  colorHex: string | null;
  /** số vùng */
  count: number;
};

export type LandGroupList = {
  /** số nhóm */
  total: number;
  /** tổng số vùng của file */
  totalRows: number;
  page: number;
  pageSize: number;
  data: LandGroup[];
};

export const LAND_CODE_MAX = 32;
export const LAND_NAME_MAX = 200;
