const EARTH_RADIUS_METERS = 6371000;
const radians = (degrees) => degrees * Math.PI / 180;
const longitudeDelta = (degrees) => ((degrees + 540) % 360) - 180;

// Measure distance to the nearest route segment in a local coordinate plane.
export function distanceToRouteMeters(position, positions) {
  if (!position || !Array.isArray(positions) || positions.length < 2) return Infinity;
  const scale = Math.cos(radians(position.lat));
  const relative = ([lat, lng]) => [
    radians(longitudeDelta(lng - position.lng)) * EARTH_RADIUS_METERS * scale,
    radians(lat - position.lat) * EARTH_RADIUS_METERS,
  ];
  let closest = Infinity;
  let [ax, ay] = relative(positions[0]);
  for (let index = 1; index < positions.length; index += 1) {
    const [bx, by] = relative(positions[index]);
    const dx = bx - ax;
    const dy = by - ay;
    const lengthSquared = dx * dx + dy * dy;
    const t = lengthSquared ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lengthSquared)) : 0;
    closest = Math.min(closest, Math.hypot(ax + t * dx, ay + t * dy));
    ax = bx;
    ay = by;
  }
  return closest;
}
