import { randomUUID } from "node:crypto";

import pg from "pg";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

import {
  AGE_CATEGORY_CODES,
  AVAILABILITY_SLOT_CODES,
  STAFF_FUNCTION_CODES,
} from "../domain/profile-staff.js";

// Vraie base (migrations appliquées) : ignoré sans TEST_DATABASE_URL, chaque test est annulé.
const databaseUrl = process.env.TEST_DATABASE_URL;

const LISTS = [
  { table: "profile_functions", column: "function_code", codes: STAFF_FUNCTION_CODES },
  { table: "profile_age_categories", column: "category", codes: AGE_CATEGORY_CODES },
  { table: "profile_availability_slots", column: "slot", codes: AVAILABILITY_SLOT_CODES },
] as const;

describe.skipIf(!databaseUrl)("schéma des champs entraîneurs et bénévoles", () => {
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

  async function violatedConstraint(sql: string, values: unknown[] = []): Promise<string> {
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

  async function createProfileId(): Promise<string> {
    const user = await client.query<{ id: string }>(
      "INSERT INTO users (email, password_hash, role) VALUES ($1, 'hash', 'entraineur') RETURNING id",
      [`${randomUUID()}@exemple.test`],
    );
    const profile = await client.query<{ id: string }>(
      `INSERT INTO profiles (user_id, first_name, last_name, date_of_birth, slug)
       VALUES ($1, 'Sophie', 'Test', '1985-01-01', $2)
       RETURNING id`,
      [user.rows[0]?.id, `sophie-${randomUUID().slice(0, 8)}`],
    );
    return profile.rows[0]?.id ?? "";
  }

  async function count(table: string, profileId: string): Promise<number> {
    const { rows } = await client.query<{ count: string }>(
      `SELECT count(*) FROM ${table} WHERE profile_id = $1`,
      [profileId],
    );
    return Number(rows[0]?.count);
  }

  for (const { table, column, codes } of LISTS) {
    describe(table, () => {
      it("accepte chaque code de la liste", async () => {
        const profileId = await createProfileId();
        for (const code of codes) {
          await client.query(`INSERT INTO ${table} (profile_id, ${column}) VALUES ($1, $2)`, [
            profileId,
            code,
          ]);
        }

        expect(await count(table, profileId)).toBe(codes.length);
      });

      it("refuse un code hors liste", async () => {
        const profileId = await createProfileId();

        expect(
          await violatedConstraint(
            `INSERT INTO ${table} (profile_id, ${column}) VALUES ($1, 'inconnu')`,
            [profileId],
          ),
        ).toBe(`${table}_${column}_check`);
      });

      it("refuse un doublon", async () => {
        const profileId = await createProfileId();
        const sql = `INSERT INTO ${table} (profile_id, ${column}) VALUES ($1, $2)`;
        await client.query(sql, [profileId, codes[0]]);

        expect(await violatedConstraint(sql, [profileId, codes[0]])).toBe(`${table}_pkey`);
      });

      it("est supprimée avec le profil", async () => {
        const profileId = await createProfileId();
        await client.query(`INSERT INTO ${table} (profile_id, ${column}) VALUES ($1, $2)`, [
          profileId,
          codes[0],
        ]);

        await client.query("DELETE FROM profiles WHERE id = $1", [profileId]);

        expect(await count(table, profileId)).toBe(0);
      });
    });
  }

  describe("profile_qualifications", () => {
    const insert =
      "INSERT INTO profile_qualifications (profile_id, title, year) VALUES ($1, $2, $3)";

    it("accepte une qualification avec ou sans année", async () => {
      const profileId = await createProfileId();
      await client.query(insert, [profileId, "Diplôme d'entraîneur", 2019]);
      await client.query(insert, [profileId, "Juge-arbitre", null]);

      expect(await count("profile_qualifications", profileId)).toBe(2);
    });

    it.each(["", "   ", "x".repeat(101)])("refuse l'intitulé %j", async (title) => {
      const profileId = await createProfileId();

      expect(await violatedConstraint(insert, [profileId, title, 2020])).toBe(
        "profile_qualifications_title_check",
      );
    });

    it.each([1949, 2101])("refuse l'année %i", async (year) => {
      const profileId = await createProfileId();

      expect(await violatedConstraint(insert, [profileId, "Brevet", year])).toBe(
        "profile_qualifications_year_check",
      );
    });

    it("est supprimée avec le profil", async () => {
      const profileId = await createProfileId();
      await client.query(insert, [profileId, "Brevet", 2020]);

      await client.query("DELETE FROM profiles WHERE id = $1", [profileId]);

      expect(await count("profile_qualifications", profileId)).toBe(0);
    });
  });

  describe("profiles.other_function_label", () => {
    it("accepte un libellé de 60 caractères et l'absence de libellé", async () => {
      const profileId = await createProfileId();

      await client.query("UPDATE profiles SET other_function_label = $1 WHERE id = $2", [
        "x".repeat(60),
        profileId,
      ]);
      await client.query("UPDATE profiles SET other_function_label = NULL WHERE id = $1", [
        profileId,
      ]);
    });

    it.each(["   ", "x".repeat(61)])("refuse le libellé %j", async (label) => {
      const profileId = await createProfileId();

      expect(
        await violatedConstraint("UPDATE profiles SET other_function_label = $1 WHERE id = $2", [
          label,
          profileId,
        ]),
      ).toBe("profiles_other_function_label_check");
    });
  });
});
