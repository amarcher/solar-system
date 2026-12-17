import { MathUtils, Matrix4, Vector3 } from 'three';
import { celestialRotationMatrix, equatorialToCartesian } from '../../astronomy/celestialCoordinates';
import { getEarthEquatorialRotation, getSiderealTime } from '../../astronomy/AstronomyService';
import type { ObserverLocation } from '../../astronomy/types';

// Local tangent frame in the same ecliptic axes, sidereal spin and map
// longitude convention as PlanetMesh. Columns are east, up and south.
export function observerBasis(date: Date, site: ObserverLocation, result = new Matrix4()) {
  const longitude = site.longitude + 15 * getSiderealTime(date);
  const up = new Vector3(...equatorialToCartesian(longitude, site.latitude));
  const east = new Vector3(...equatorialToCartesian(longitude + 90, 0));
  const south = new Vector3().crossVectors(east, up);
  return result.makeBasis(east, up, south).premultiply(
    celestialRotationMatrix(getEarthEquatorialRotation(date), 'ecliptic'),
  );
}

export function skyAim(azimuth: number, altitude: number) {
  return {
    azimuth: MathUtils.degToRad(azimuth),
    altitude: MathUtils.degToRad(MathUtils.clamp(Math.max(altitude * .53, altitude - 29), 15, 62)),
  };
}
