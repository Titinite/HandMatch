import { pool } from "../db/pool.js";
import type { CareerEntryInput } from "../schemas/career.schema.js";

export interface CareerEntry {
  id: string;
  clubName: string;
  startYear: number;
  /** `null` : le club actuel. */
  endYear: number | null;
}

interface EntryRow {
  id: string;
  club_name: string;
  start_year: number;
  end_year: number | null;
}

function toEntry(row: EntryRow): CareerEntry {
  return {
    id: row.id,
    clubName: row.club_name,
    startYear: row.start_year,
    endYear: row.end_year,
  };
}

/** Du plus récent au plus ancien : le club actuel d'abord. */
const ORDER = "e.end_year DESC NULLS FIRST, e.start_year DESC, e.created_at DESC, e.id";

/** Carrière du compte, ou `null` si le compte n'a pas de profil. */
export async function listCareerEntries(userId: string): Promise<CareerEntry[] | null> {
  const { rows } = await pool.query<{
    id: string | null;
    club_name: string | null;
    start_year: number | null;
    end_year: number | null;
  }>(
    `SELECT e.id, e.club_name, e.start_year, e.end_year
     FROM profiles p
     LEFT JOIN career_entries e ON e.profile_id = p.id
     WHERE p.user_id = $1
     ORDER BY ${ORDER}`,
    [userId],
  );
  if (rows.length === 0) {
    return null;
  }
  return rows.flatMap((row) => (row.id === null ? [] : [toEntry(row as EntryRow)]));
}

/**
 * Ajoute une entrée dans une transaction qui verrouille le profil : le plafond ne peut pas
 * être dépassé par deux ajouts simultanés.
 */
export async function createCareerEntry(
  userId: string,
  input: CareerEntryInput,
  maxEntries: number,
): Promise<CareerEntry | "not_found" | "limit_reached"> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const profile = await client.query<{ id: string }>(
      "SELECT id FROM profiles WHERE user_id = $1 FOR UPDATE",
      [userId],
    );
    const profileId = profile.rows[0]?.id;
    if (!profileId) {
      await client.query("ROLLBACK");
      return "not_found";
    }

    const count = await client.query<{ total: number }>(
      "SELECT count(*)::int AS total FROM career_entries WHERE profile_id = $1",
      [profileId],
    );
    if ((count.rows[0]?.total ?? 0) >= maxEntries) {
      await client.query("ROLLBACK");
      return "limit_reached";
    }

    const inserted = await client.query<EntryRow>(
      `INSERT INTO career_entries (profile_id, club_name, start_year, end_year)
       VALUES ($1, $2, $3, $4)
       RETURNING id, club_name, start_year, end_year`,
      [profileId, input.clubName, input.startYear, input.endYear],
    );
    const row = inserted.rows[0];
    if (!row) {
      throw new Error("L'entrée de carrière n'a pas été créée");
    }
    await client.query("COMMIT");
    return toEntry(row);
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

/** Remplace l'entrée si elle appartient au compte ; `null` sinon (inconnue ou à un autre). */
export async function updateCareerEntry(
  userId: string,
  entryId: string,
  input: CareerEntryInput,
): Promise<CareerEntry | null> {
  const { rows } = await pool.query<EntryRow>(
    `UPDATE career_entries e
     SET club_name = $3, start_year = $4, end_year = $5
     FROM profiles p
     WHERE e.id = $1 AND e.profile_id = p.id AND p.user_id = $2
     RETURNING e.id, e.club_name, e.start_year, e.end_year`,
    [entryId, userId, input.clubName, input.startYear, input.endYear],
  );
  const row = rows[0];
  return row ? toEntry(row) : null;
}

/** Supprime l'entrée si elle appartient au compte ; `false` sinon. */
export async function deleteCareerEntry(userId: string, entryId: string): Promise<boolean> {
  const { rows } = await pool.query<{ id: string }>(
    `DELETE FROM career_entries e
     USING profiles p
     WHERE e.id = $1 AND e.profile_id = p.id AND p.user_id = $2
     RETURNING e.id`,
    [entryId, userId],
  );
  return rows.length > 0;
}
