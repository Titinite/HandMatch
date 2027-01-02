import type { PoolClient } from "pg";

import { pool } from "../db/pool.js";
import type { ClubLevel } from "../domain/club-levels.js";
import type { ProfileGender } from "../domain/profile-gender.js";
import type { PositionCode } from "../domain/profile-positions.js";
import type { ProfileRole } from "../domain/roles.js";
import type { ProfileStatus } from "./profile.repository.js";

export interface OwnProfile {
  id: string;
  slug: string;
  firstName: string;
  lastName: string;
  gender: ProfileGender;
  /** AAAA-MM-JJ : sert au calcul de l'âge, ne sort jamais de l'API. */
  dateOfBirth: string;
  phone: string | null;
  communeId: string | null;
  /** Nom de la commune du référentiel, en lecture seule. */
  city: string | null;
  mobilityKm: number;
  about: string | null;
  isAvailable: boolean;
  status: ProfileStatus;
  role: ProfileRole;
  positions: PositionCode[];
  soughtLevels: ClubLevel[];
}

export interface OwnProfilePatch {
  firstName?: string | undefined;
  lastName?: string | undefined;
  gender?: ProfileGender | undefined;
  phone?: string | null | undefined;
  communeId?: string | undefined;
  mobilityKm?: number | undefined;
  about?: string | null | undefined;
  isAvailable?: boolean | undefined;
  /** Remplace la liste existante. */
  positions?: PositionCode[] | undefined;
  /** Remplace la liste existante. */
  soughtLevels?: ClubLevel[] | undefined;
}

type ScalarKey = Exclude<keyof OwnProfilePatch, "positions" | "soughtLevels">;

/** Colonnes modifiables : liste fermée, jamais construite à partir de la saisie. */
const PATCH_COLUMNS = {
  firstName: "first_name",
  lastName: "last_name",
  gender: "gender",
  phone: "phone",
  communeId: "commune_id",
  mobilityKm: "mobility_km",
  about: "about",
  isAvailable: "is_available",
} as const satisfies Record<ScalarKey, string>;

interface OwnProfileRow {
  id: string;
  slug: string;
  first_name: string;
  last_name: string;
  gender: ProfileGender;
  date_of_birth: string;
  phone: string | null;
  commune_id: string | null;
  city: string | null;
  mobility_km: number;
  about: string | null;
  is_available: boolean;
  status: ProfileStatus;
  role: ProfileRole;
  positions: PositionCode[];
  sought_levels: ClubLevel[];
}

export async function findOwnProfile(userId: string): Promise<OwnProfile | null> {
  const { rows } = await pool.query<OwnProfileRow>(
    `SELECT p.id, p.slug, p.first_name, p.last_name, p.gender,
            to_char(p.date_of_birth, 'YYYY-MM-DD') AS date_of_birth,
            p.phone, p.commune_id, c.name AS city, p.mobility_km, p.about,
            p.is_available, p.status, u.role,
            COALESCE((SELECT array_agg(pp.position ORDER BY pp.position)
                      FROM profile_positions pp WHERE pp.profile_id = p.id), '{}') AS positions,
            COALESCE((SELECT array_agg(sl.level ORDER BY sl.level)
                      FROM profile_sought_levels sl WHERE sl.profile_id = p.id), '{}') AS sought_levels
     FROM profiles p
     JOIN users u ON u.id = p.user_id
     LEFT JOIN communes c ON c.id = p.commune_id
     WHERE p.user_id = $1`,
    [userId],
  );
  const row = rows[0];
  if (!row) {
    return null;
  }
  return {
    id: row.id,
    slug: row.slug,
    firstName: row.first_name,
    lastName: row.last_name,
    gender: row.gender,
    dateOfBirth: row.date_of_birth,
    phone: row.phone,
    communeId: row.commune_id,
    city: row.city,
    mobilityKm: row.mobility_km,
    about: row.about,
    isAvailable: row.is_available,
    status: row.status,
    role: row.role,
    positions: row.positions,
    soughtLevels: row.sought_levels,
  };
}

/**
 * Modifie le profil du compte, dans une transaction qui verrouille sa ligne.
 * Les postes et niveaux fournis remplacent les listes existantes.
 */
export async function applyProfilePatch(
  userId: string,
  patch: OwnProfilePatch,
): Promise<"updated" | "not_found"> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query<{ id: string }>(
      "SELECT id FROM profiles WHERE user_id = $1 FOR UPDATE",
      [userId],
    );
    const profileId = rows[0]?.id;
    if (!profileId) {
      await client.query("ROLLBACK");
      return "not_found";
    }

    const assignments: string[] = [];
    const values: unknown[] = [];
    for (const key of Object.keys(PATCH_COLUMNS) as ScalarKey[]) {
      const value = patch[key];
      if (value !== undefined) {
        values.push(value);
        assignments.push(`${PATCH_COLUMNS[key]} = $${String(values.length)}`);
      }
    }
    if (assignments.length > 0) {
      values.push(profileId);
      await client.query(
        `UPDATE profiles SET ${assignments.join(", ")} WHERE id = $${String(values.length)}`,
        values,
      );
    }

    if (patch.positions !== undefined) {
      await replaceList(client, "profile_positions", "position", profileId, patch.positions);
    }
    if (patch.soughtLevels !== undefined) {
      await replaceList(client, "profile_sought_levels", "level", profileId, patch.soughtLevels);
    }

    await client.query("COMMIT");
    return "updated";
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

/** Table et colonne viennent du code, jamais de la saisie. */
async function replaceList(
  client: PoolClient,
  table: "profile_positions" | "profile_sought_levels",
  column: "position" | "level",
  profileId: string,
  items: string[],
): Promise<void> {
  await client.query(`DELETE FROM ${table} WHERE profile_id = $1`, [profileId]);
  if (items.length > 0) {
    await client.query(
      `INSERT INTO ${table} (profile_id, ${column}) SELECT $1, unnest($2::text[])`,
      [profileId, items],
    );
  }
}
