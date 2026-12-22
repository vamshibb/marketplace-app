const { test } = require("node:test");
const assert = require("node:assert/strict");
const { calculateNearbyBoundingBox } = require("../src/utils/nearbyBoundingBox");
const { haversineDistanceKm } = require("../src/utils/haversineDistance");

const insideBounds = (bounds, latitude, longitude) => {
  if (latitude < bounds.latitudeMin || latitude > bounds.latitudeMax) return false;
  if (bounds.longitudeMin === undefined || bounds.longitudeMax === undefined) return true;
  return bounds.wrapsLongitude
    ? longitude >= bounds.longitudeMin || longitude <= bounds.longitudeMax
    : longitude >= bounds.longitudeMin && longitude <= bounds.longitudeMax;
};

test("bounding box contains sampled points within the exact Haversine radius", () => {
  for (const [latitude, longitude, radiusKm] of [
    [0, 0, 20], [45, 179.9, 50], [-45, -179.9, 50],
    [80, 30, 200], [89.9, 0, 30], [-89.9, 0, 30],
  ]) {
    const bounds = calculateNearbyBoundingBox(latitude, longitude, radiusKm);
    for (let latOffset = -2; latOffset <= 2; latOffset += 0.05) {
      const candidateLatitude = Math.max(-90, Math.min(90, latitude + latOffset));
      for (let candidateLongitude = -180; candidateLongitude < 180; candidateLongitude += 5) {
        if (haversineDistanceKm(latitude, longitude, candidateLatitude, candidateLongitude) <= radiusKm) {
          assert.ok(insideBounds(bounds, candidateLatitude, candidateLongitude),
            `${latitude},${longitude} excluded ${candidateLatitude},${candidateLongitude}`);
        }
      }
    }
  }
});
