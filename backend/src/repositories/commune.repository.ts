import { pool } from "../db/pool.js";
import { roundDistanceKm } from "../domain/geo.js";

export interface CommuneMatch {
  id: string;
  name: string;
  postalCode: string | null;
}

export interface CommuneInRadius {
  id: string;
  name: string;
  /** Arrondie au km : les coordonnées ne sortent jamais du backend. */
  distanceKm: number;
}

/** Exécute une requête : le pool par défaut, ou une transaction dans les tests. */
type Query = (sql: string, values: unknown[]) => Promise<{ rows: unknown[] }>;

const poolQuery: Query = (sql, values) => pool.query(sql, values);

interface MatchRow {
  id: string;
  name: string;
  postal_code: string | null;
}

function toMatch(row: MatchRow): CommuneMatch {
  return { id: row.id, name: row.name, postalCode: row.postal_code };
}

/** `prefix` est un texte déjà normalisé (a-z, 0-9, espaces) : aucun caractère spécial de LIKE. */
export async function searchCommunesByName(prefix: string, limit: number): Promise<CommuneMatch[]> {
  const { rows } = await pool.query<MatchRow>(
    `SELECT c.id, c.name,
            (SELECT min(p.postal_code) FROM commune_postal_codes p WHERE p.commune_id = c.id)
              AS postal_code
     FROM communes c
     WHERE c.search_name LIKE $1
     ORDER BY (c.search_name = $2) DESC, c.population DESC, c.name
     LIMIT $3`,
    [`${prefix}%`, prefix, limit],
  );
  return rows.map(toMatch);
}

export async function searchCommunesByPostalCode(
  prefix: string,
  limit: number,
): Promise<CommuneMatch[]> {
  const { rows } = await pool.query<MatchRow>(
    `SELECT c.id, c.name, p.postal_code
     FROM commune_postal_codes p
     JOIN communes c ON c.id = p.commune_id
     WHERE p.postal_code LIKE $1
     ORDER BY (p.postal_code = $2) DESC, p.postal_code, c.population DESC
     LIMIT $3`,
    [`${prefix}%`, prefix, limit],
  );
  return rows.map(toMatch);
}

interface RadiusRow {
  id: string;
  name: string;
  distance_km: number;
}

/**
 * Communes à `radiusKm` km ou moins du centre de la commune `communeId` (elle-même incluse),
 * de la plus proche à la plus éloignée. La boîte englobante exploite l'index (latitude,
 * longitude) ; 111 km par degré est volontairement un peu court pour qu'elle reste plus
 * large que le cercle. Le calcul exact élimine ensuite les coins.
 */
export async function findCommunesWithinRadius(
  communeId: string,
  radiusKm: number,
  query: Query = poolQuery,
): Promise<CommuneInRadius[]> {
  const { rows } = await query(
    `SELECT c.id, c.name, d.distance_km
     FROM communes o
     JOIN communes c
       ON c.latitude BETWEEN o.latitude - ($2::float8 / 111) AND o.latitude + ($2::float8 / 111)
      AND c.longitude BETWEEN o.longitude - ($2::float8 / (111 * cos(radians(o.latitude))))
                          AND o.longitude + ($2::float8 / (111 * cos(radians(o.latitude))))
     CROSS JOIN LATERAL (
       SELECT haversine_km(o.latitude, o.longitude, c.latitude, c.longitude) AS distance_km
     ) d
     WHERE o.id = $1 AND d.distance_km <= $2::float8
     ORDER BY d.distance_km, c.name`,
    [communeId, radiusKm],
  );
  return (rows as RadiusRow[]).map((row) => ({
    id: row.id,
    name: row.name,
    distanceKm: roundDistanceKm(row.distance_km),
  }));
}

export interface CommuneRef {
  id: string;
  name: string;
}

export async function findCommuneById(id: string): Promise<CommuneRef | null> {
  const { rows } = await pool.query<CommuneRef>("SELECT id, name FROM communes WHERE id = $1", [
    id,
  ]);
  return rows[0] ?? null;
}
