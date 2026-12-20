import type { PoolClient } from "pg";

import { pool } from "../db/pool.js";
import type { ClubGender, ClubLevel } from "../domain/club-levels.js";
import type { VerificationStatus } from "../domain/club-status.js";
import type { Role } from "../domain/roles.js";
import type { User } from "./user.repository.js";

export interface ClubTeam {
  id: string;
  name: string;
  level: ClubLevel;
  gender: ClubGender;
}

export interface Club {
  id: string;
  name: string;
  city: string;
  communeId: string;
  verificationStatus: VerificationStatus;
  teams: ClubTeam[];
}

export interface CreateClubInput {
  email: string;
  passwordHash: string;
  name: string;
  city: string;
  communeId: string;
  ffhbNumber: string;
  slug: string;
  teams: { name: string; level: ClubLevel; gender: ClubGender }[];
}

interface UserRow {
  id: string;
  email: string;
  role: Role;
  created_at: Date;
}

interface ClubRow {
  id: string;
  name: string;
  city: string;
  verification_status: VerificationStatus;
}

async function insertOwner(client: PoolClient, input: CreateClubInput): Promise<User> {
  const { rows } = await client.query<UserRow>(
    `INSERT INTO users (email, password_hash, role)
     VALUES ($1, $2, 'club')
     RETURNING id, email, role, created_at`,
    [input.email, input.passwordHash],
  );
  const row = rows[0];
  if (!row) {
    throw new Error("L'insertion du compte club n'a retourné aucune ligne");
  }
  return { id: row.id, email: row.email, role: row.role, createdAt: row.created_at };
}

async function insertClub(
  client: PoolClient,
  userId: string,
  input: CreateClubInput,
): Promise<Omit<Club, "teams">> {
  const { rows } = await client.query<ClubRow>(
    `INSERT INTO clubs (user_id, name, ffhb_number, city, commune_id, contact_email, slug)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING id, name, city, verification_status`,
    [userId, input.name, input.ffhbNumber, input.city, input.communeId, input.email, input.slug],
  );
  const row = rows[0];
  if (!row) {
    throw new Error("L'insertion du club n'a retourné aucune ligne");
  }
  return {
    id: row.id,
    name: row.name,
    city: row.city,
    communeId: input.communeId,
    verificationStatus: row.verification_status,
  };
}

async function insertTeams(
  client: PoolClient,
  clubId: string,
  teams: CreateClubInput["teams"],
): Promise<ClubTeam[]> {
  const { rows } = await client.query<ClubTeam>(
    `INSERT INTO club_teams (club_id, name, level, gender)
     SELECT $1, t.name, t.level, t.gender
     FROM unnest($2::text[], $3::text[], $4::text[]) AS t(name, level, gender)
     RETURNING id, name, level, gender`,
    [
      clubId,
      teams.map((team) => team.name),
      teams.map((team) => team.level),
      teams.map((team) => team.gender),
    ],
  );
  return rows;
}

/**
 * Crée le compte propriétaire (rôle `club`), le club (statut `en_attente`) et ses équipes
 * dans une seule transaction : en cas d'erreur, rien n'est enregistré.
 * Lève l'erreur PostgreSQL 23505 si l'email ou le numéro FFHB existe déjà.
 */
export async function createClubWithOwner(
  input: CreateClubInput,
): Promise<{ user: User; club: Club }> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const user = await insertOwner(client, input);
    const club = await insertClub(client, user.id, input);
    const teams = await insertTeams(client, club.id, input.teams);
    await client.query("COMMIT");
    return { user, club: { ...club, teams } };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
