import { pool } from "../db/pool.js";
import type { VerificationStatus } from "../domain/club-status.js";
import { VERIFICATION_STATUSES } from "../domain/club-status.js";
import type { VerificationDecision, VerificationEventType } from "../domain/club-verification.js";
import type { ClubTeam } from "./club.repository.js";

export interface AdminClubSummary {
  /** Début de la demande de vérification en cours (inscription ou dernière modification du numéro FFHB). */
  requestedAt: Date;
  id: string;
  name: string;
  city: string;
  ffhbNumber: string;
  verificationStatus: VerificationStatus;
  createdAt: Date;
}

export interface VerificationEvent {
  id: string;
  decision: VerificationEventType;
  previousStatus: VerificationStatus;
  note: string | null;
  createdAt: Date;
  reviewerEmail: string | null;
}

export interface AdminClubDetail extends AdminClubSummary {
  contactEmail: string;
  foundedOn: string | null;
  verificationNote: string | null;
  teams: ClubTeam[];
  events: VerificationEvent[];
}

export type StatusCounts = Record<VerificationStatus, number>;

export interface ApplyDecisionInput {
  clubId: string;
  adminId: string;
  decision: VerificationDecision;
  note: string | null;
  /** Statut lu avant la décision : la mise à jour échoue si le club a changé entre-temps. */
  expectedStatus: VerificationStatus;
}

interface SummaryRow {
  verification_requested_at: Date;
  id: string;
  name: string;
  city: string;
  ffhb_number: string;
  verification_status: VerificationStatus;
  created_at: Date;
}

interface DetailRow extends SummaryRow {
  contact_email: string;
  founded_on: string | null;
  verification_note: string | null;
}

interface EventRow {
  id: string;
  decision: VerificationEventType;
  previous_status: VerificationStatus;
  note: string | null;
  created_at: Date;
  reviewer_email: string | null;
}

function toSummary(row: SummaryRow): AdminClubSummary {
  return {
    id: row.id,
    name: row.name,
    city: row.city,
    ffhbNumber: row.ffhb_number,
    verificationStatus: row.verification_status,
    requestedAt: row.verification_requested_at,
    createdAt: row.created_at,
  };
}

/** Du plus ancien au plus récent : les demandes les plus anciennes sont à traiter en premier. */
export async function listClubsByStatus(status: VerificationStatus): Promise<AdminClubSummary[]> {
  const { rows } = await pool.query<SummaryRow>(
    `SELECT id, name, city, ffhb_number, verification_status, created_at, verification_requested_at
     FROM clubs
     WHERE verification_status = $1 AND deleted_at IS NULL
     ORDER BY verification_requested_at ASC`,
    [status],
  );
  return rows.map(toSummary);
}

export async function countClubsByStatus(): Promise<StatusCounts> {
  const { rows } = await pool.query<{ verification_status: VerificationStatus; count: number }>(
    `SELECT verification_status, count(*)::int AS count
     FROM clubs
     WHERE deleted_at IS NULL
     GROUP BY verification_status`,
  );
  const counts = Object.fromEntries(
    VERIFICATION_STATUSES.map((status) => [status, 0]),
  ) as StatusCounts;
  for (const row of rows) {
    counts[row.verification_status] = row.count;
  }
  return counts;
}

export async function findClubForReview(id: string): Promise<AdminClubDetail | null> {
  const { rows } = await pool.query<DetailRow>(
    `SELECT id, name, city, ffhb_number, contact_email,
            to_char(founded_on, 'YYYY-MM-DD') AS founded_on,
            verification_status, verification_note, created_at, verification_requested_at
     FROM clubs
     WHERE id = $1 AND deleted_at IS NULL`,
    [id],
  );
  const row = rows[0];
  if (!row) {
    return null;
  }

  const { rows: teams } = await pool.query<ClubTeam>(
    "SELECT id, name, level, gender FROM club_teams WHERE club_id = $1 ORDER BY name",
    [id],
  );
  const { rows: events } = await pool.query<EventRow>(
    `SELECT e.id, e.decision, e.previous_status, e.note, e.created_at, u.email AS reviewer_email
     FROM club_verification_events e
     LEFT JOIN users u ON u.id = e.reviewed_by
     WHERE e.club_id = $1
     ORDER BY e.created_at DESC`,
    [id],
  );

  return {
    ...toSummary(row),
    contactEmail: row.contact_email,
    foundedOn: row.founded_on,
    verificationNote: row.verification_note,
    teams,
    events: events.map((event) => ({
      id: event.id,
      decision: event.decision,
      previousStatus: event.previous_status,
      note: event.note,
      createdAt: event.created_at,
      reviewerEmail: event.reviewer_email,
    })),
  };
}

/**
 * Enregistre la décision et son entrée de journal dans une seule transaction.
 * Retourne `false` (rien n'est modifié) si le statut du club n'est plus celui attendu.
 */
export async function applyDecision(input: ApplyDecisionInput): Promise<boolean> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const update = await client.query(
      `UPDATE clubs
       SET verification_status = $1,
           verification_reviewed_by = $2,
           verification_reviewed_at = now(),
           verification_note = $3
       WHERE id = $4 AND verification_status = $5 AND deleted_at IS NULL`,
      [input.decision, input.adminId, input.note, input.clubId, input.expectedStatus],
    );
    if (update.rowCount !== 1) {
      await client.query("ROLLBACK");
      return false;
    }
    await client.query(
      `INSERT INTO club_verification_events (club_id, reviewed_by, decision, previous_status, note)
       VALUES ($1, $2, $3, $4, $5)`,
      [input.clubId, input.adminId, input.decision, input.expectedStatus, input.note],
    );
    await client.query("COMMIT");
    return true;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
