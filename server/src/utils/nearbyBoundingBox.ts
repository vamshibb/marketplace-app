import { EARTH_RADIUS_KM } from "./haversineDistance";

export interface NearbyBoundingBox {
  latitudeMin: number;
  latitudeMax: number;
  longitudeMin?: number;
  longitudeMax?: number;
  wrapsLongitude: boolean;
}

const RADIANS_PER_DEGREE = Math.PI / 180;
const DEGREES_PER_RADIAN = 180 / Math.PI;
// Expand floating-point boundaries slightly so the prefilter cannot drop an
// exact-radius match because of rounding. Haversine remains the final check.
const BOUNDARY_MARGIN_DEGREES = 1e-9;

const normalizeLongitude = (longitude: number): number =>
  ((longitude + 180) % 360 + 360) % 360 - 180;

export const calculateNearbyBoundingBox = (
  latitude: number,
  longitude: number,
  radiusKm: number
): NearbyBoundingBox => {
  const angularRadius = radiusKm / EARTH_RADIUS_KM;
  const latitudeDelta = angularRadius * DEGREES_PER_RADIAN + BOUNDARY_MARGIN_DEGREES;
  const latitudeMin = Math.max(-90, latitude - latitudeDelta);
  const latitudeMax = Math.min(90, latitude + latitudeDelta);

  if (latitudeMin === -90 || latitudeMax === 90) {
    return { latitudeMin, latitudeMax, wrapsLongitude: false };
  }

  const longitudeRatio =
    Math.sin(angularRadius) / Math.cos(latitude * RADIANS_PER_DEGREE);
  if (longitudeRatio >= 1) {
    return { latitudeMin, latitudeMax, wrapsLongitude: false };
  }

  const longitudeDelta =
    Math.asin(longitudeRatio) * DEGREES_PER_RADIAN + BOUNDARY_MARGIN_DEGREES;
  const rawMin = longitude - longitudeDelta;
  const rawMax = longitude + longitudeDelta;

  return {
    latitudeMin,
    latitudeMax,
    longitudeMin: normalizeLongitude(rawMin),
    longitudeMax: normalizeLongitude(rawMax),
    wrapsLongitude: rawMin < -180 || rawMax > 180,
  };
};
