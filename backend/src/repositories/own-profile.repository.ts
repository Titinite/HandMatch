import type { PoolClient } from "pg";

import { pool } from "../db/pool.js";
import type { ClubLevel } from "../domain/club-levels.js";
import type { ProfileGender } from "../domain/profile-gender.js";
import type { PositionCode } from "../domain/profile-positions.js";
import type {
  AgeCategory,
  AvailabilitySlot,
  Qualification,
  StaffFunction,
} from "../domain/profile-staff.js";
import type { ProfileRole } from "../domain/roles.js";
import type { StaffFields, StaffFieldsRow } from "./profile-staff-fields.js";
import { STAFF_FIELDS_SQL, toStaffFields } from "./profile-staff-fields.js";
import type { ProfileStatus } from "./profile.repository.js";

export interface OwnProfile extends StaffFields {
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
  otherFunctionLabel?: string | null | undefined;
  /** Remplace la liste existante. */
  functions?: StaffFunction[] | undefined;
  /** Remplace la liste existante. */
  ageCategories?: AgeCategory[] | undefined;
  /** Remplace la liste existante. */
  availabilitySlots?: AvailabilitySlot[] | undefined;
  /** Remplace la liste existante. */
  qualifications?: Qualification[] | undefined;
}

type ListKey =
  | "positions"
  | "soughtLevels"
  | "functions"
  | "ageCategories"
  | "availabilitySlots"
  | "qualifications";
type ScalarKey = Exclude<keyof OwnProfilePatch, ListKey>;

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
  otherFunctionLabel: "other_function_label",
} as const satisfies Record<ScalarKey, string>;

interface OwnProfileRow extends StaffFieldsRow {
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
            ${STAFF_FIELDS_SQL},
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
    ...toStaffFields(row),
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

    if (patch.functions !== undefined) {
      await replaceList(client, "profile_functions", "function_code", profileId, patch.functions);
    }
    if (patch.ageCategories !== undefined) {
      await replaceList(
        client,
        "profile_age_categories",
        "category",
        profileId,
        patch.ageCategories,
      );
    }
    if (patch.availabilitySlots !== undefined) {
      await replaceList(
        client,
        "profile_availability_slots",
        "slot",
        profileId,
        patch.availabilitySlots,
      );
    }
    if (patch.qualifications !== undefined) {
      await replaceQualifications(client, profileId, patch.qualifications);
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
  table:
    | "profile_positions"
    | "profile_sought_levels"
    | "profile_functions"
    | "profile_age_categories"
    | "profile_availability_slots",
  column: "position" | "level" | "function_code" | "category" | "slot",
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

async function replaceQualifications(
  client: PoolClient,
  profileId: string,
  items: Qualification[],
): Promise<void> {
  await client.query("DELETE FROM profile_qualifications WHERE profile_id = $1", [profileId]);
  if (items.length > 0) {
    await client.query(
      `INSERT INTO profile_qualifications (profile_id, title, year)
       SELECT $1, q.title, q.year FROM unnest($2::text[], $3::integer[]) AS q(title, year)`,
      [profileId, items.map((item) => item.title), items.map((item) => item.year)],
    );
  }
}
