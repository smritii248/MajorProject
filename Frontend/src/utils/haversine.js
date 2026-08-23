// ============================================
// Haversine distance utility
// Calculates great-circle distance between two lat/lng points on Earth.
// Used to sort/filter nearby thrift stores & NGO drop-off points
// for the disposal/reuse-connector feature.
// ============================================

const EARTH_RADIUS_KM = 6371;

function toRad(deg) {
  return (deg * Math.PI) / 180;
}

/**
 * Returns the distance in kilometers between two coordinates.
 * @param {number} lat1
 * @param {number} lon1
 * @param {number} lat2
 * @param {number} lon2
 * @returns {number} distance in km
 */
export function haversineDistanceKm(lat1, lon1, lat2, lon2) {
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return EARTH_RADIUS_KM * c;
}

/**
 * Takes the user's position and a list of places ({ id, name, type, lat, lng, ... }),
 * returns the same list with a `distanceKm` field added, sorted nearest-first.
 * Optionally filters out anything beyond maxDistanceKm.
 */
export function sortByProximity(userLat, userLng, places, maxDistanceKm = Infinity) {
  return places
    .map((place) => ({
      ...place,
      distanceKm: haversineDistanceKm(userLat, userLng, place.lat, place.lng),
    }))
    .filter((place) => place.distanceKm <= maxDistanceKm)
    .sort((a, b) => a.distanceKm - b.distanceKm);
}

/** Formats a km distance for display: "800 m" or "3.2 km" */
export function formatDistance(distanceKm) {
  if (distanceKm < 1) return `${Math.round(distanceKm * 1000)} m`;
  return `${distanceKm.toFixed(1)} km`;
}
