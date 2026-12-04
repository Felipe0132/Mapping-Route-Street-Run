const EARTH_RADIUS_M = 6371000;

function toRadians(deg) {
  return (deg * Math.PI) / 180;
}

/**
 * Distância Haversine em metros entre dois pontos { lat, lng }.
 */
export function haversineDistance(p1, p2) {
  const lat1 = toRadians(p1.lat);
  const lon1 = toRadians(p1.lng);
  const lat2 = toRadians(p2.lat);
  const lon2 = toRadians(p2.lng);

  const dlat = lat2 - lat1;
  const dlon = lon2 - lon1;

  const a =
    Math.sin(dlat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dlon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return EARTH_RADIUS_M * c;
}

/**
 * Calcula [ganho, perda] de elevação em metros entre dois pontos.
 */
export function elevation(p1, p2) {
  const e1 = p1.elev ?? p1.elevation ?? 0;
  const e2 = p2.elev ?? p2.elevation ?? 0;
  const diff = e2 - e1;
  return [Math.max(0, diff), Math.max(0, -diff)];
}
