import { pool } from "../db/pool.js";
import { ADULT_AGE } from "../domain/age.js";
import type { ClubLevel } from "../domain/club-levels.js";
import type { PositionCode } from "../domain/profile-positions.js";
import type { ProfileRole } from "../domain/roles.js";

/** Exécute une requête : le pool par défaut, ou une transaction dans les tests. */
type Query = (sql: string, values: unknown[]) => Promise<{ rows: unknown[] }>;

const poolQuery: Query = (sql, values) => pool.query(sql, values);

export interface ProfileListFilters {
  role: ProfileRole | null;
  onlyAvailable: boolean;
  /** Compte qui consulte : sert à calculer la distance depuis la commune de son club. */
  viewerUserId: string;
  /** Date du jour (AAAA-MM-JJ, à Paris) : fixe la limite d'âge des profils majeurs. */
  today: string;
  limit: number;
  offset: number;
}

/**
 * Carte de liste. Le nom de famille, l'email, le téléphone et les coordonnées ne sont
 * volontairement pas lus. `dateOfBirth` sert au calcul de l'âge et ne sort pas tel quel.
 */
export interface ProfileListItem {
  slug: string;
  firstName: string;
  /** AAAA-MM-JJ. */
  dateOfBirth: string;
  city: string | null;
  /** Distance en km depuis la commune du club qui consulte ; `null` sans club ou sans commune. */
  distanceKm: number | null;
  isAvailable: boolean;
  role: ProfileRole;
  positions: PositionCode[];
  soughtLevels: ClubLevel[];
}

interface ListRow {
  slug: string;
  first_name: string;
  date_of_birth: string;
  city: string | null;
  distance_km: number | null;
  is_available: boolean;
  role: ProfileRole;
  positions: PositionCode[];
  sought_levels: ClubLevel[];
}

/**
 * Profils actifs et majeurs, disponibles d'abord puis les plus récents, avec le nombre total.
 * L'âge se calcule en SQL à partir de `today` : « né au plus tard il y a 18 ans jour pour jour ».
 */
export async function findPublicProfiles(
  filters: ProfileListFilters,
  query: Query = poolQuery,
): Promise<{ items: ProfileListItem[]; total: number }> {
  const values: unknown[] = [filters.today, ADULT_AGE];
  const conditions = [
    "p.status = 'actif'",
    "p.date_of_birth <= ($1::date - make_interval(years => $2))::date",
  ];

  if (filters.role !== null) {
    values.push(filters.role);
    conditions.push(`u.role = $${String(values.length)}`);
  }
  if (filters.onlyAvailable) {
    conditions.push("p.is_available");
  }
  const where = conditions.join(" AND ");
  const viewerIndex = values.length + 1;

  const [count, list] = await Promise.all([
    query(
      `SELECT count(*)::int AS total
       FROM profiles p JOIN users u ON u.id = p.user_id
       WHERE ${where}`,
      values,
    ),
    query(
      `SELECT p.slug, p.first_name,
              to_char(p.date_of_birth, 'YYYY-MM-DD') AS date_of_birth,
              c.name AS city,
              CASE WHEN vc.id IS NOT NULL AND c.id IS NOT NULL
                   THEN haversine_km(vc.latitude, vc.longitude, c.latitude, c.longitude)
              END AS distance_km,
              p.is_available, u.role,
              COALESCE((SELECT array_agg(pp.position ORDER BY pp.position)
                        FROM profile_positions pp WHERE pp.profile_id = p.id), '{}') AS positions,
              COALESCE((SELECT array_agg(sl.level ORDER BY sl.level)
                        FROM profile_sought_levels sl WHERE sl.profile_id = p.id), '{}') AS sought_levels
       FROM profiles p
       JOIN users u ON u.id = p.user_id
       LEFT JOIN communes c ON c.id = p.commune_id
       LEFT JOIN clubs cl ON cl.user_id = $${String(viewerIndex)} AND cl.deleted_at IS NULL
       LEFT JOIN communes vc ON vc.id = cl.commune_id
       WHERE ${where}
       ORDER BY p.is_available DESC, p.created_at DESC, p.id
       LIMIT $${String(viewerIndex + 1)} OFFSET $${String(viewerIndex + 2)}`,
      [...values, filters.viewerUserId, filters.limit, filters.offset],
    ),
  ]);

  return {
    total: (count.rows as { total: number }[])[0]?.total ?? 0,
    items: (list.rows as ListRow[]).map((row) => ({
      slug: row.slug,
      firstName: row.first_name,
      dateOfBirth: row.date_of_birth,
      city: row.city,
      distanceKm: row.distance_km,
      isAvailable: row.is_available,
      role: row.role,
      positions: row.positions,
      soughtLevels: row.sought_levels,
    })),
  };
}
