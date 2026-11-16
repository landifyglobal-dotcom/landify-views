import proj4 from 'proj4';

type Coordinate = [number, number];

class CoordinateConvertService {
  private readonly wgs84Projection = 'WGS84';

  private ensureWgs84Projection(): void {
    if (!proj4.defs(this.wgs84Projection)) {
      proj4.defs(this.wgs84Projection, '+proj=longlat +ellps=WGS84 +datum=WGS84 +no_defs');
    }
  }

  private ensureVn2000Projection(centralMeridian: number): string {
    const projectionName = `VN2000_CM_${String(centralMeridian).replace('.', '_')}`;
    if (!proj4.defs(projectionName)) {
      proj4.defs(
        projectionName,
        `+proj=tmerc +lat_0=0 +lon_0=${centralMeridian} +k=0.9999 +x_0=500000 +y_0=0 +ellps=WGS84 +units=m +no_defs`,
      );
    }
    return projectionName;
  }

  private convertToVN2000(coordinates: number[][], centralMeridian: number): number[][] {
    const projectionName = `VN2000_CM_${String(centralMeridian).replace('.', '_')}`;

    if (!proj4.defs(this.wgs84Projection)) {
      proj4.defs(this.wgs84Projection, '+proj=longlat +ellps=WGS84 +datum=WGS84 +no_defs');
    }
    if (!proj4.defs(projectionName)) {
      proj4.defs(
        projectionName,
        `+proj=tmerc +lat_0=0 +lon_0=${centralMeridian} +k=0.9999 +x_0=500000 +y_0=0 +ellps=WGS84 +units=m +no_defs`,
      );
    }

    return coordinates.map((coord) => {
      const converted = proj4(this.wgs84Projection, projectionName, coord);
      return [Number(converted[0]), Number(converted[1])];
    });
  }

  convertWGS84ToVN2000(coordinates: Coordinate[], centralMeridian: number): Coordinate[] {
    return this.convertToVN2000(coordinates, centralMeridian) as Coordinate[];
  }

  convertVN2000ToWGS84(coordinates: Coordinate[], centralMeridian: number): Coordinate[] {
    this.ensureWgs84Projection();
    const projectionName = this.ensureVn2000Projection(centralMeridian);
    return coordinates.map((coord) => {
      const converted = proj4(projectionName, this.wgs84Projection, coord);
      return [Number(converted[0]), Number(converted[1])];
    });
  }
}

export const coordinateConvertService = new CoordinateConvertService();
export type { Coordinate };
