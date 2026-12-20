import { randomUUID } from "node:crypto";

import pg from "pg";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

// S'exécute sur une vraie base (migrations appliquées), ignoré sans TEST_DATABASE_URL.
const databaseUrl = process.env.TEST_DATABASE_URL;
const UNKNOWN_COMMUNE = "00000000-0000-4000-8000-000000000000";

describe.skipIf(!databaseUrl)("rattachement des clubs et des profils aux communes", () => {
  const client = new pg.Client({ connectionString: databaseUrl });

  beforeAll(async () => {
    await client.connect();
  });
  afterAll(async () => {
    await client.end();
  });
  beforeEach(async () => {
    await client.query("BEGIN");
  });
  afterEach(async () => {
    await client.query("ROLLBACK");
  });

  /** Exécute une requête censée échouer et renvoie le nom de la contrainte violée. */
  async function violatedConstraint(sql: string, values: unknown[]): Promise<string> {
    await client.query("SAVEPOINT attempt");
    try {
      await client.query(sql, values);
    } catch (error) {
      await client.query("ROLLBACK TO SAVEPOINT attempt");
      if (error instanceof pg.DatabaseError && error.constraint) {
        return error.constraint;
      }
      throw error;
    }
    throw new Error("La requête n'a violé aucune contrainte.");
  }

  async function createUser(role: string): Promise<string> {
    const { rows } = await client.query<{ id: string }>(
      "INSERT INTO users (email, password_hash, role) VALUES ($1, 'hash', $2) RETURNING id",
      [`${randomUUID()}@exemple.test`, role],
    );
    return rows[0]?.id ?? "";
  }

  async function createCommune(): Promise<string> {
    const { rows } = await client.query<{ id: string }>(
      `INSERT INTO communes (insee_code, name, search_name, latitude, longitude)
       VALUES ('99994', 'Test', 'test', 0, -30) RETURNING id`,
    );
    return rows[0]?.id ?? "";
  }

  const insertClub = `INSERT INTO clubs (user_id, name, ffhb_number, city, contact_email, commune_id, slug)
                      VALUES ($1, 'Club', '9990999', 'Ville', 'club@exemple.test', $2, 'club-liens-communes')`;
  const insertProfile = `INSERT INTO profiles (user_id, first_name, last_name, date_of_birth, slug, commune_id)
                         VALUES ($1, 'A', 'B', '2000-01-01', $3, $2)`;

  it("accepte un club et un profil rattachés à une commune existante", async () => {
    const communeId = await createCommune();

    const club = await client.query(insertClub, [await createUser("club"), communeId]);
    const profile = await client.query(insertProfile, [
      await createUser("joueur"),
      communeId,
      `karim-${randomUUID().slice(0, 8)}`,
    ]);

    expect(club.rowCount).toBe(1);
    expect(profile.rowCount).toBe(1);
  });

  it("refuse un club rattaché à une commune inconnue", async () => {
    expect(await violatedConstraint(insertClub, [await createUser("club"), UNKNOWN_COMMUNE])).toBe(
      "clubs_commune_id_fkey",
    );
  });

  it("refuse un profil rattaché à une commune inconnue", async () => {
    expect(
      await violatedConstraint(insertProfile, [
        await createUser("joueur"),
        UNKNOWN_COMMUNE,
        "karim-4f2a",
      ]),
    ).toBe("profiles_commune_id_fkey");
  });

  it("refuse de supprimer une commune encore utilisée par un club", async () => {
    const communeId = await createCommune();
    await client.query(insertClub, [await createUser("club"), communeId]);

    expect(await violatedConstraint("DELETE FROM communes WHERE id = $1", [communeId])).toBe(
      "clubs_commune_id_fkey",
    );
  });
});
