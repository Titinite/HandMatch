import { pool } from "../db/pool.js";
import type { ClubLevel } from "../domain/club-levels.js";
import type { ProfileGender } from "../domain/profile-gender.js";
import type { PositionCode } from "../domain/profile-positions.js";
import type { ProfileRole } from "../domain/roles.js";
import type { StaffFields, StaffFieldsRow } from "./profile-staff-fields.js";
import { STAFF_FIELDS_SQL, toStaffFields } from "./profile-staff-fields.js";
import type { ProfileStatus } from "./profile.repository.js";

/**
 * Profil tel que lu pour la consultation par un club. Le nom de famille, l'email et les
 * coordonnées ne sont volontairement pas lus. `userId`, `status` et `dateOfBirth` servent
 * aux décisions d'accès du service et ne sortent pas tels quels.
 */
export interface PublicProfileRecord extends StaffFields {
  userId: string;
  slug: string;
  firstName: string;
  gender: ProfileGender;
  /** AAAA-MM-JJ. */
  dateOfBirth: string;
  /** Format stocké (« +33612345678 ») : à masquer avant affichage. */
  phone: string | null;
  city: string | null;
  /** Distance en km depuis la commune du club qui consulte ; `null` sans club ou sans commune. */
  distanceKm: number | null;
  mobilityKm: number;
  about: string | null;
  isAvailable: boolean;
  status: ProfileStatus;
  role: ProfileRole;
  positions: PositionCode[];
  soughtLevels: ClubLevel[];
}

interface Row extends StaffFieldsRow {
  user_id: string;
  slug: string;
  first_name: string;
  gender: ProfileGender;
  date_of_birth: string;
  phone: string | null;
  city: string | null;
  distance_km: number | null;
  mobility_km: number;
  about: string | null;
  is_available: boolean;
  status: ProfileStatus;
  role: ProfileRole;
  positions: PositionCode[];
  sought_levels: ClubLevel[];
}

/**
 * Profil par slug, quel que soit son statut : le service décide s'il est consultable.
 * `viewerUserId` sert à calculer la distance depuis la commune du club qui consulte.
 */
export async function findPublicProfileBySlug(
  slug: string,
  viewerUserId: string,
): Promise<PublicProfileRecord | null> {
  const { rows } = await pool.query<Row>(
    `SELECT p.user_id, p.slug, p.first_name, p.gender,
            to_char(p.date_of_birth, 'YYYY-MM-DD') AS date_of_birth,
            p.phone, c.name AS city,
            CASE WHEN vc.id IS NOT NULL AND c.id IS NOT NULL
                 THEN haversine_km(vc.latitude, vc.longitude, c.latitude, c.longitude)
            END AS distance_km,
            p.mobility_km, p.about, p.is_available, p.status, u.role,
            ${STAFF_FIELDS_SQL},
            COALESCE((SELECT array_agg(pp.position ORDER BY pp.position)
                      FROM profile_positions pp WHERE pp.profile_id = p.id), '{}') AS positions,
            COALESCE((SELECT array_agg(sl.level ORDER BY sl.level)
                      FROM profile_sought_levels sl WHERE sl.profile_id = p.id), '{}') AS sought_levels
     FROM profiles p
     JOIN users u ON u.id = p.user_id
     LEFT JOIN communes c ON c.id = p.commune_id
     LEFT JOIN clubs cl ON cl.user_id = $2 AND cl.deleted_at IS NULL
     LEFT JOIN communes vc ON vc.id = cl.commune_id
     WHERE p.slug = $1`,
    [slug, viewerUserId],
  );
  const row = rows[0];
  if (!row) {
    return null;
  }
  return {
    userId: row.user_id,
    slug: row.slug,
    firstName: row.first_name,
    gender: row.gender,
    dateOfBirth: row.date_of_birth,
    phone: row.phone,
    city: row.city,
    distanceKm: row.distance_km,
    mobilityKm: row.mobility_km,
    about: row.about,
    isAvailable: row.is_available,
    status: row.status,
    role: row.role,
    positions: row.positions,
    soughtLevels: row.sought_levels,
    ...toStaffFields(row),
  };
}
