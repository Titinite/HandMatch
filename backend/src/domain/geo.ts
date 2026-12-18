export interface GeoPoint {
  latitude: number;
  longitude: number;
}

/** Rayon terrestre moyen, identique à la fonction SQL `haversine_km`. */
const EARTH_RADIUS_KM = 6371.0088;
const KM_PER_DEGREE = (2 * Math.PI * EARTH_RADIUS_KM) / 360;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/** Distance orthodromique en km (Haversine). Référence testée contre la fonction SQL. */
export function haversineKm(from: GeoPoint, to: GeoPoint): number {
  const deltaLatitude = toRadians(to.latitude - from.latitude);
  const deltaLongitude = toRadians(to.longitude - from.longitude);
  const a =
    Math.sin(deltaLatitude / 2) ** 2 +
    Math.cos(toRadians(from.latitude)) *
      Math.cos(toRadians(to.latitude)) *
      Math.sin(deltaLongitude / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Seules des distances arrondies au km sortent de l'API : jamais de position précise. */
export function roundDistanceKm(distanceKm: number): number {
  return Math.round(distanceKm);
}

/**
 * Localisation approximative : le point est ramené au centre de sa maille de `gridKm` km.
 * Déterministe, sans secret, et impossible à inverser au-delà de la maille. Le décalage
 * n'a pas de minimum : un point proche du centre de sa maille bouge peu.
 */
export function approximateLocation(point: GeoPoint, gridKm = 10): GeoPoint {
  if (!(gridKm > 0)) {
    throw new RangeError("La maille doit être strictement positive.");
  }
  const latitudeStep = gridKm / KM_PER_DEGREE;
  const latitude = (Math.floor(point.latitude / latitudeStep) + 0.5) * latitudeStep;
  // Un degré de longitude raccourcit avec la latitude : la maille s'élargit en degrés.
  const longitudeStep = gridKm / (KM_PER_DEGREE * Math.cos(toRadians(latitude)));
  const longitude = (Math.floor(point.longitude / longitudeStep) + 0.5) * longitudeStep;
  return { latitude, longitude };
}
