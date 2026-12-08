export type MapNearbyPlace = {
  id: string;
  name: string;
  kind: string;
  lat: number;
  lng: number;
  /** Không gửi xuống bản đồ (bản đồ không dùng) — giữ kiểu để tương thích */
  address?: string | null;
};

/** Tag cache danh sách tiện ích cho bản đồ — admin thêm / sửa / xoá / import tiện ích thì revalidateTag */
export const MAP_NEARBY_PLACES_CACHE_TAG = 'map-nearby-places';

/** Thời gian giữ cache danh sách tiện ích cho bản đồ (giây) */
export const MAP_NEARBY_PLACES_REVALIDATE_SEC = 600;
