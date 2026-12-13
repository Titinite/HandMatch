import { pool } from "../db/pool.js";
import type { VerificationStatus } from "../domain/club-status.js";
import type { ClubTeam } from "./club.repository.js";

export interface ClubAccess {
  id: string;
  verificationStatus: VerificationStatus;
}

export interface OwnClub extends ClubAccess {
  name: string;
  city: string;
  ffhbNumber: string;
  verificationNote: string | null;
  teams: ClubTeam[];
}

interface OwnClubRow {
  id: string;
  name: string;
  city: string;
  ffhb_number: string;
  verification_status: VerificationStatus;
  verification_note: string | null;
}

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
    `SELECT id, name, city, ffhb_number, verification_status, verification_note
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
    ffhbNumber: row.ffhb_number,
    verificationStatus: row.verification_status,
    verificationNote: row.verification_note,
    teams,
  };
}
