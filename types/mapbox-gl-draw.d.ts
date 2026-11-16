declare module '@mapbox/mapbox-gl-draw' {
  import type { Feature, FeatureCollection, LineString } from 'geojson';
  import type { Map } from 'mapbox-gl';

  interface MapboxDrawOptions {
    displayControlsDefault?: boolean;
    defaultMode?: string;
    userProperties?: boolean;
    modes?: Record<string, unknown>;
    styles?: unknown[];
    /** Mặc định true — đặt false để map nhận `draw.update` khi đang vẽ. */
    suppressAPIEvents?: boolean;
  }

  export default class MapboxDraw {
    constructor(options?: MapboxDrawOptions);
    onAdd(map: Map): HTMLElement;
    onRemove(): void;
    changeMode(mode: string, options?: Record<string, unknown>): this;
    getMode(): string;
    deleteAll(): this;
    trash(): this;
    getAll(): FeatureCollection;
    add(geojson: FeatureCollection | Feature): string[];
    delete(ids: string | string[]): this;
  }
}
