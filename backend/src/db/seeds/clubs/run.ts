import { hash } from "@node-rs/argon2";
import type pg from "pg";

import { buildTeamName } from "../../../domain/club-levels.js";
import { normalizeSearchText } from "../../../domain/communes.js";
import type { SeedClub } from "./data.js";
import { SEED_CLUBS } from "./data.js";
import {
  ADMIN_SEED_EMAIL,
  assertDevelopment,
  connectFromEnv,
  ensureUser,
  SEED_PASSWORD,
} from "../shared.js";

/** Commune du référentiel portant ce nom (la plus peuplée en cas d'homonymes). */
async function findCommune(client: pg.Client, city: string): Promise<{ id: string; name: string }> {
  const { rows } = await client.query<{ id: string; name: string }>(
    "SELECT id, name FROM communes WHERE search_name = $1 ORDER BY population DESC LIMIT 1",
    [normalizeSearchText(city)],
  );
  const commune = rows[0];
  if (!commune) {
    throw new Error(
      `Commune introuvable : ${city}. Importe d'abord le référentiel : npm run import:communes.`,
    );
  }
  return commune;
}

const HOUR_MS = 3_600_000;
/** Délai entre la demande et la décision, pour les clubs déjà traités. */
const REVIEW_DELAY_HOURS = 20;

/**
 * Crée un club, son compte, ses équipes et son journal de vérification.
 * Retourne `false` (rien n'est écrit) si le club existe déjà : même numéro FFHB ou même compte.
 */
async function seedClub(
  client: pg.Client,
  club: SeedClub,
  adminId: string,
  passwordHash: string,
): Promise<boolean> {
  const requestedAt = new Date(Date.now() - club.requestedHoursAgo * HOUR_MS);
  const reviewedAt = new Date(requestedAt.getTime() + REVIEW_DELAY_HOURS * HOUR_MS);
  const isReviewed = club.status !== "en_attente";

  const commune = await findCommune(client, club.city);

  await client.query("BEGIN");
  try {
    const ownerId = await ensureUser(client, club.email, passwordHash, "club");
    const { rows } = await client.query<{ id: string }>(
      `INSERT INTO clubs (
         user_id, name, ffhb_number, city, founded_on, contact_email,
         verification_status, verification_reviewed_by, verification_reviewed_at,
         verification_note, verification_requested_at, created_at, commune_id
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $11, $12)
       ON CONFLICT DO NOTHING
       RETURNING id`,
      [
        ownerId,
        club.name,
        club.ffhbNumber,
        commune.name,
        club.foundedOn,
        club.email,
        club.status,
        isReviewed ? adminId : null,
        isReviewed ? reviewedAt : null,
        club.note ?? null,
        requestedAt,
        commune.id,
      ],
    );
    const clubId = rows[0]?.id;
    if (!clubId) {
      await client.query("ROLLBACK");
      return false;
    }

    for (const [level, gender] of club.teams) {
      await client.query(
        "INSERT INTO club_teams (club_id, name, level, gender) VALUES ($1, $2, $3, $4)",
        [clubId, buildTeamName(level, gender), level, gender],
      );
    }

    if (isReviewed) {
      await client.query(
        `INSERT INTO club_verification_events
           (club_id, reviewed_by, decision, previous_status, note, created_at)
         VALUES ($1, $2, $3, 'en_attente', $4, $5)`,
        [
          clubId,
          adminId,
          club.status === "refuse" ? "refuse" : "verifie",
          club.status === "refuse" ? (club.note ?? null) : null,
          reviewedAt,
        ],
      );
    }

    await client.query("COMMIT");
    return true;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  }
}

async function main(): Promise<void> {
  assertDevelopment();
  const client = await connectFromEnv();

  try {
    const passwordHash = await hash(SEED_PASSWORD);
    const adminId = await ensureUser(client, ADMIN_SEED_EMAIL, passwordHash, "admin");

    let created = 0;
    for (const club of SEED_CLUBS) {
      if (await seedClub(client, club, adminId, passwordHash)) {
        created += 1;
      }
    }

    console.log(
      `Seed des clubs terminé : ${String(created)} créé(s), ${String(SEED_CLUBS.length - created)} déjà présent(s) (mot de passe : ${SEED_PASSWORD}).`,
    );
  } finally {
    await client.end();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
