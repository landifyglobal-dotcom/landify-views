export type MapNearbyPlace = {
  id: string;
  name: string;
  kind: string;
  lat: number;
  lng: number;
  address?: string | null;
};
