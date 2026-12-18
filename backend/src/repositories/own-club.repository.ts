import { pool } from "../db/pool.js";
import type { VerificationStatus } from "../domain/club-status.js";
import { canEditProfile, statusAfterFfhbChange } from "../domain/club-profile.js";
import { FFHB_CHANGE_EVENT } from "../domain/club-verification.js";
import type { ClubTeam } from "./club.repository.js";

export interface ClubAccess {
  id: string;
  verificationStatus: VerificationStatus;
}

export interface OwnClub extends ClubAccess {
  name: string;
  city: string;
  communeId: string | null;
  ffhbNumber: string;
  contactEmail: string;
  /** Date de création du club (AAAA-MM-JJ). */
  foundedOn: string | null;
  verificationNote: string | null;
  teams: ClubTeam[];
}

export interface OwnClubPatch {
  name?: string | undefined;
  city?: string | undefined;
  communeId?: string | undefined;
  ffhbNumber?: string | undefined;
  foundedOn?: string | null | undefined;
  contactEmail?: string | undefined;
}

export type PatchOutcome = { kind: "updated" } | { kind: "not_found" } | { kind: "suspended" };

interface OwnClubRow {
  id: string;
  name: string;
  city: string;
  commune_id: string | null;
  ffhb_number: string;
  contact_email: string;
  founded_on: string | null;
  verification_status: VerificationStatus;
  verification_note: string | null;
}

/** Colonnes modifiables : liste fermée, jamais construite à partir de la saisie. */
const PATCH_COLUMNS = {
  name: "name",
  city: "city",
  communeId: "commune_id",
  ffhbNumber: "ffhb_number",
  foundedOn: "founded_on",
  contactEmail: "contact_email",
} as const satisfies Record<keyof OwnClubPatch, string>;

/** Statut du club d'un compte, lu en base à chaque requête : jamais fourni par le client. */
export async function findClubAccessByUserId(userId: string): Promise<ClubAccess | null> {
  const { rows } = await pool.query<{ id: string; verification_status: VerificationStatus }>(
    "SELECT id, verification_status FROM clubs WHERE user_id = $1 AND deleted_at IS NULL",
    [userId],
  );
  const row = rows[0];
  return row ? { id: row.id, verificationStatus: row.verification_status } : null;
}

export async function findOwnClub(userId: string): Promise<OwnClub | null> {
  const { rows } = await pool.query<OwnClubRow>(
    `SELECT id, name, city, commune_id, ffhb_number, contact_email,
            to_char(founded_on, 'YYYY-MM-DD') AS founded_on,
            verification_status, verification_note
     FROM clubs
     WHERE user_id = $1 AND deleted_at IS NULL`,
    [userId],
  );
  const row = rows[0];
  if (!row) {
    return null;
  }

  const { rows: teams } = await pool.query<ClubTeam>(
    "SELECT id, name, level, gender FROM club_teams WHERE club_id = $1 ORDER BY name",
    [row.id],
  );
  return {
    id: row.id,
    name: row.name,
    city: row.city,
    communeId: row.commune_id,
    ffhbNumber: row.ffhb_number,
    contactEmail: row.contact_email,
    foundedOn: row.founded_on,
    verificationStatus: row.verification_status,
    verificationNote: row.verification_note,
    teams,
  };
}

/**
 * Modifie le club du compte, dans une transaction qui verrouille sa ligne.
 * Un changement de numéro FFHB rouvre la vérification et laisse une trace dans le journal.
 */
export async function applyClubPatch(userId: string, patch: OwnClubPatch): Promise<PatchOutcome> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query<{
      id: string;
      commune_id: string | null;
      ffhb_number: string;
      verification_status: VerificationStatus;
    }>(
      `SELECT id, ffhb_number, verification_status
       FROM clubs
       WHERE user_id = $1 AND deleted_at IS NULL
       FOR UPDATE`,
      [userId],
    );
    const current = rows[0];
    if (!current) {
      await client.query("ROLLBACK");
      return { kind: "not_found" };
    }
    if (!canEditProfile(current.verification_status)) {
      await client.query("ROLLBACK");
      return { kind: "suspended" };
    }

    const assignments: string[] = [];
    const values: unknown[] = [];
    for (const key of Object.keys(PATCH_COLUMNS) as (keyof OwnClubPatch)[]) {
      const value = patch[key];
      if (value !== undefined) {
        values.push(value);
        assignments.push(`${PATCH_COLUMNS[key]} = $${String(values.length)}`);
      }
    }

    const ffhbChanged = patch.ffhbNumber !== undefined && patch.ffhbNumber !== current.ffhb_number;
    if (ffhbChanged) {
      values.push(statusAfterFfhbChange(current.verification_status));
      assignments.push(
        `verification_status = $${String(values.length)}`,
        "verification_reviewed_by = NULL",
        "verification_reviewed_at = NULL",
        "verification_note = NULL",
      );
      // Un club déjà en attente garde sa place dans la file : sa demande n'est pas relancée.
      if (current.verification_status !== "en_attente") {
        assignments.push("verification_requested_at = now()");
      }
    }

    values.push(current.id);
    await client.query(
      `UPDATE clubs SET ${assignments.join(", ")} WHERE id = $${String(values.length)}`,
      values,
    );

    if (ffhbChanged) {
      await client.query(
        `INSERT INTO club_verification_events (club_id, reviewed_by, decision, previous_status, note)
         VALUES ($1, $2, '${FFHB_CHANGE_EVENT}', $3, $4)`,
        [
          current.id,
          userId,
          current.verification_status,
          `Numéro FFHB modifié : ${current.ffhb_number} → ${patch.ffhbNumber ?? ""}`,
        ],
      );
    }

    await client.query("COMMIT");
    return { kind: "updated" };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
