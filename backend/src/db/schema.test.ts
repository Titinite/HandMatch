import { randomUUID } from "node:crypto";

import pg from "pg";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { CLUB_LEVEL_CODES } from "../domain/club-levels.js";

// Ces tests s'exécutent sur une vraie base (migrations appliquées) : ils sont ignorés
// sans TEST_DATABASE_URL. Chaque test est annulé en fin de transaction.
const databaseUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("schéma des profils", () => {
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

  async function createUser(role = "joueur"): Promise<string> {
    const { rows } = await client.query<{ id: string }>(
      "INSERT INTO users (email, password_hash, role) VALUES ($1, 'hash', $2) RETURNING id",
      [`${randomUUID()}@exemple.test`, role],
    );
    return rows[0]?.id ?? "";
  }

  async function createProfile(userId: string, slug = `karim-${randomUUID().slice(0, 8)}`) {
    const { rows } = await client.query<{ id: string }>(
      `INSERT INTO profiles (user_id, first_name, last_name, date_of_birth, slug)
       VALUES ($1, 'Karim', 'Test', '2000-01-01', $2)
       RETURNING id`,
      [userId, slug],
    );
    return rows[0]?.id ?? "";
  }

  async function count(table: string, column: string, value: string): Promise<number> {
    // Noms de table et de colonne fixés par les tests ci-dessous, jamais par une saisie.
    const { rows } = await client.query<{ total: number }>(
      `SELECT count(*)::int AS total FROM ${table} WHERE ${column} = $1`,
      [value],
    );
    return rows[0]?.total ?? 0;
  }

  describe("profiles", () => {
    it("accepte un profil avec ses valeurs par défaut", async () => {
      const profileId = await createProfile(await createUser());

      const { rows } = await client.query<{
        status: string;
        is_available: boolean;
        mobility_km: number;
      }>("SELECT status, is_available, mobility_km FROM profiles WHERE id = $1", [profileId]);

      expect(rows[0]).toEqual({ status: "actif", is_available: false, mobility_km: 20 });
    });

    it("n'autorise qu'un profil par utilisateur", async () => {
      const userId = await createUser();
      await createProfile(userId);

      expect(
        await violatedConstraint(
          `INSERT INTO profiles (user_id, first_name, last_name, date_of_birth, slug)
         VALUES ($1, 'A', 'B', '2000-01-01', 'autre-slug')`,
          [userId],
        ),
      ).toBe("profiles_user_id_key");
    });

    it("garantit l'unicité du slug", async () => {
      await createProfile(await createUser(), "karim-4f2a");

      expect(
        await violatedConstraint(
          `INSERT INTO profiles (user_id, first_name, last_name, date_of_birth, slug)
         VALUES ($1, 'A', 'B', '2000-01-01', 'karim-4f2a')`,
          [await createUser()],
        ),
      ).toBe("profiles_slug_key");
    });

    it.each(["Karim 4F2A", "karim_4f2a", "-karim", "karim-", ""])(
      "refuse le slug invalide « %s »",
      async (slug) => {
        const userId = await createUser();

        expect(
          await violatedConstraint(
            `INSERT INTO profiles (user_id, first_name, last_name, date_of_birth, slug)
           VALUES ($1, 'A', 'B', '2000-01-01', $2)`,
            [userId, slug],
          ),
        ).toBe("profiles_slug_check");
      },
    );

    it("refuse un statut hors liste", async () => {
      const profileId = await createProfile(await createUser());

      expect(
        await violatedConstraint("UPDATE profiles SET status = 'inconnu' WHERE id = $1", [
          profileId,
        ]),
      ).toBe("profiles_status_check");
    });

    it.each(["actif", "en_attente_consentement", "desactive", "suppression_demandee"])(
      "accepte le statut %s",
      async (status) => {
        const profileId = await createProfile(await createUser());

        const result = await client.query("UPDATE profiles SET status = $1 WHERE id = $2", [
          status,
          profileId,
        ]);

        expect(result.rowCount).toBe(1);
      },
    );

    it.each([-1, 201])("refuse une mobilité de %s km", async (km) => {
      const profileId = await createProfile(await createUser());

      expect(
        await violatedConstraint("UPDATE profiles SET mobility_km = $1 WHERE id = $2", [
          km,
          profileId,
        ]),
      ).toBe("profiles_mobility_km_check");
    });

    it("donne « non_precise » par défaut et refuse un genre inconnu", async () => {
      const profileId = await createProfile(await createUser());
      const { rows } = await client.query<{ gender: string }>(
        "SELECT gender FROM profiles WHERE id = $1",
        [profileId],
      );
      expect(rows[0]?.gender).toBe("non_precise");

      expect(
        await violatedConstraint("UPDATE profiles SET gender = 'autre' WHERE id = $1", [profileId]),
      ).toBe("profiles_gender_check");
    });

    it("refuse une date de naissance qui n'est pas passée", async () => {
      const profileId = await createProfile(await createUser());

      expect(
        await violatedConstraint(
          "UPDATE profiles SET date_of_birth = CURRENT_DATE + 1 WHERE id = $1",
          [profileId],
        ),
      ).toBe("profiles_date_of_birth_check");
    });

    it("refuse un prénom ou un nom vide", async () => {
      const profileId = await createProfile(await createUser());

      expect(
        await violatedConstraint("UPDATE profiles SET first_name = '  ' WHERE id = $1", [
          profileId,
        ]),
      ).toBe("profiles_first_name_check");
    });

    it("supprime le profil et ses données avec le compte", async () => {
      const userId = await createUser();
      const profileId = await createProfile(userId);
      await client.query("INSERT INTO profile_positions VALUES ($1, 'pivot')", [profileId]);
      await client.query("INSERT INTO profile_sought_levels VALUES ($1, 'u18')", [profileId]);
      await client.query(
        "INSERT INTO career_entries (profile_id, club_name, start_year) VALUES ($1, 'AS Test', 2015)",
        [profileId],
      );

      await client.query("DELETE FROM users WHERE id = $1", [userId]);

      expect(await count("profiles", "id", profileId)).toBe(0);
      expect(await count("profile_positions", "profile_id", profileId)).toBe(0);
      expect(await count("profile_sought_levels", "profile_id", profileId)).toBe(0);
      expect(await count("career_entries", "profile_id", profileId)).toBe(0);
    });
  });

  describe("profile_positions", () => {
    it.each([
      "gardien",
      "ailier_gauche",
      "ailier_droit",
      "arriere_gauche",
      "arriere_droit",
      "demi_centre",
      "pivot",
    ])("accepte le poste %s", async (position) => {
      const profileId = await createProfile(await createUser());

      const result = await client.query("INSERT INTO profile_positions VALUES ($1, $2)", [
        profileId,
        position,
      ]);

      expect(result.rowCount).toBe(1);
    });

    it("refuse un poste hors liste", async () => {
      const profileId = await createProfile(await createUser());

      expect(
        await violatedConstraint("INSERT INTO profile_positions VALUES ($1, 'libero')", [
          profileId,
        ]),
      ).toBe("profile_positions_position_check");
    });

    it("refuse deux fois le même poste pour un profil", async () => {
      const profileId = await createProfile(await createUser());
      await client.query("INSERT INTO profile_positions VALUES ($1, 'pivot')", [profileId]);

      expect(
        await violatedConstraint("INSERT INTO profile_positions VALUES ($1, 'pivot')", [profileId]),
      ).toBe("profile_positions_pkey");
    });
  });

  describe("profile_sought_levels", () => {
    it.each([...CLUB_LEVEL_CODES])(
      "accepte le niveau %s du référentiel des clubs",
      async (level) => {
        const profileId = await createProfile(await createUser());

        const result = await client.query("INSERT INTO profile_sought_levels VALUES ($1, $2)", [
          profileId,
          level,
        ]);

        expect(result.rowCount).toBe(1);
      },
    );

    it("refuse un niveau hors liste", async () => {
      const profileId = await createProfile(await createUser());

      expect(
        await violatedConstraint("INSERT INTO profile_sought_levels VALUES ($1, 'ligue_1')", [
          profileId,
        ]),
      ).toBe("profile_sought_levels_level_check");
    });
  });

  describe("career_entries", () => {
    async function insertCareer(profileId: string, start: number, end: number | null) {
      return client.query(
        "INSERT INTO career_entries (profile_id, club_name, start_year, end_year) VALUES ($1, 'AS Test', $2, $3)",
        [profileId, start, end],
      );
    }

    it.each([
      [2015, 2018],
      [2020, 2020],
      [2022, null],
    ])("accepte la période %s - %s", async (start, end) => {
      const profileId = await createProfile(await createUser());

      await expect(insertCareer(profileId, start, end)).resolves.toBeDefined();
    });

    it("refuse une année de fin antérieure à l'année de début", async () => {
      const profileId = await createProfile(await createUser());

      expect(
        await violatedConstraint(
          "INSERT INTO career_entries (profile_id, club_name, start_year, end_year) VALUES ($1, 'AS Test', 2020, 2015)",
          [profileId],
        ),
      ).toBe("career_entries_years_check");
    });

    it("refuse un nom de club vide", async () => {
      const profileId = await createProfile(await createUser());

      expect(
        await violatedConstraint(
          "INSERT INTO career_entries (profile_id, club_name, start_year) VALUES ($1, ' ', 2015)",
          [profileId],
        ),
      ).toBe("career_entries_club_name_check");
    });
  });

  describe("legal_acceptances", () => {
    it("enregistre une acceptation et refuse un document inconnu", async () => {
      const userId = await createUser();

      await client.query(
        "INSERT INTO legal_acceptances (user_id, document, version) VALUES ($1, 'cgu', '1.0')",
        [userId],
      );

      expect(
        await violatedConstraint(
          "INSERT INTO legal_acceptances (user_id, document, version) VALUES ($1, 'charte', '1.0')",
          [userId],
        ),
      ).toBe("legal_acceptances_document_check");
    });

    it("n'enregistre qu'une fois la même version d'un document", async () => {
      const userId = await createUser();
      await client.query(
        "INSERT INTO legal_acceptances (user_id, document, version) VALUES ($1, 'privacy', '1.0')",
        [userId],
      );

      expect(
        await violatedConstraint(
          "INSERT INTO legal_acceptances (user_id, document, version) VALUES ($1, 'privacy', '1.0')",
          [userId],
        ),
      ).toBe("legal_acceptances_pkey");
    });
  });
});
