import { pool } from "../db/pool.js";
import type { VerificationStatus } from "../domain/club-status.js";
import type { ClubTeam } from "./club.repository.js";

export interface PublicClubRecord {
  slug: string;
  name: string;
  city: string;
  /** Date de création du club (AAAA-MM-JJ). */
  foundedOn: string | null;
  ffhbNumber: string;
  /** Code INSEE de la commune ; `null` pour un club créé avant le référentiel. */
  inseeCode: string | null;
  /** Lu pour que le service décide de la visibilité : la requête ne filtre pas sur le statut. */
  verificationStatus: VerificationStatus;
  teams: ClubTeam[];
}

interface PublicClubRow {
  id: string;
  slug: string;
  name: string;
  city: string;
  founded_on: string | null;
  ffhb_number: string;
  insee_code: string | null;
  verification_status: VerificationStatus;
}

/** Club non supprimé portant ce slug, quel que soit son statut. */
export async function findClubBySlug(slug: string): Promise<PublicClubRecord | null> {
  const { rows } = await pool.query<PublicClubRow>(
    `SELECT c.id, c.slug, c.name, c.city, to_char(c.founded_on, 'YYYY-MM-DD') AS founded_on,
            c.ffhb_number, m.insee_code, c.verification_status
     FROM clubs c
     LEFT JOIN communes m ON m.id = c.commune_id
     WHERE c.slug = $1 AND c.deleted_at IS NULL`,
    [slug],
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
    slug: row.slug,
    name: row.name,
    city: row.city,
    foundedOn: row.founded_on,
    ffhbNumber: row.ffhb_number,
    inseeCode: row.insee_code,
    verificationStatus: row.verification_status,
    teams,
  };
}
