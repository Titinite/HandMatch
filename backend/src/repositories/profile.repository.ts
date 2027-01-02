import { pool } from "../db/pool.js";
import type { LegalDocument } from "../domain/legal.js";
import type { ProfileGender } from "../domain/profile-gender.js";
import type { ProfileRole } from "../domain/roles.js";
import type { User } from "./user.repository.js";
import { insertUser } from "./user.repository.js";

export type ProfileStatus =
  "actif" | "en_attente_consentement" | "desactive" | "suppression_demandee";

export interface Profile {
  id: string;
  slug: string;
  firstName: string;
  status: ProfileStatus;
}

export interface CreateProfileAccountInput {
  email: string;
  passwordHash: string;
  role: ProfileRole;
  firstName: string;
  lastName: string;
  /** AAAA-MM-JJ, déjà validée comme majeure par le service. */
  dateOfBirth: string;
  slug: string;
  gender: ProfileGender;
  acceptances: { document: LegalDocument; version: string }[];
}

interface ProfileRow {
  id: string;
  slug: string;
  first_name: string;
  status: ProfileStatus;
}

/**
 * Crée le compte, le profil (statut `actif` par défaut) et les acceptations légales dans une
 * seule transaction : sans acceptation enregistrée, aucun compte n'existe.
 * Lève l'erreur PostgreSQL 23505 si l'email ou le slug existe déjà.
 */
export async function createProfileAccount(
  input: CreateProfileAccountInput,
): Promise<{ user: User; profile: Profile }> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const user = await insertUser(client, {
      email: input.email,
      passwordHash: input.passwordHash,
      role: input.role,
    });

    const { rows } = await client.query<ProfileRow>(
      `INSERT INTO profiles (user_id, first_name, last_name, date_of_birth, gender, slug)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, slug, first_name, status`,
      [user.id, input.firstName, input.lastName, input.dateOfBirth, input.gender, input.slug],
    );
    const row = rows[0];
    if (!row) {
      throw new Error("L'insertion du profil n'a retourné aucune ligne");
    }

    await client.query(
      `INSERT INTO legal_acceptances (user_id, document, version)
       SELECT $1, a.document, a.version
       FROM unnest($2::text[], $3::text[]) AS a(document, version)`,
      [
        user.id,
        input.acceptances.map((acceptance) => acceptance.document),
        input.acceptances.map((acceptance) => acceptance.version),
      ],
    );

    await client.query("COMMIT");
    return {
      user,
      profile: { id: row.id, slug: row.slug, firstName: row.first_name, status: row.status },
    };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
