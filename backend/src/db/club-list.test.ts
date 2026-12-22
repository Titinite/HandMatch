import { randomUUID } from "node:crypto";

import pg from "pg";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { findPublicClubs } from "../repositories/club-list.repository.js";

// S'exécute sur une vraie base (migrations appliquées), ignoré sans TEST_DATABASE_URL.
// Chaque club de test porte « zqx » dans son nom : les clubs de développement n'interfèrent pas.
const databaseUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("liste publique des clubs (vraie base)", () => {
  const client = new pg.Client({ connectionString: databaseUrl });
  const query = (sql: string, values: unknown[]) => client.query(sql, values);
  let counter = 0;

  beforeAll(async () => {
    await client.connect();
  });
  afterAll(async () => {
    await client.end();
  });
  beforeEach(async () => {
    await client.query("BEGIN");
    counter = 0;
  });
  afterEach(async () => {
    await client.query("ROLLBACK");
  });

  async function createClub(
    name: string,
    options: { city?: string; status?: string; deleted?: boolean; levels?: string[] } = {},
  ): Promise<void> {
    counter += 1;
    const user = await client.query<{ id: string }>(
      "INSERT INTO users (email, password_hash, role) VALUES ($1, 'hash', 'club') RETURNING id",
      [`${randomUUID()}@exemple.test`],
    );
    const club = await client.query<{ id: string }>(
      `INSERT INTO clubs (user_id, name, ffhb_number, city, contact_email, slug,
                          verification_status, deleted_at)
       VALUES ($1, $2, $3, $4, 'club@exemple.test', $5, $6, $7) RETURNING id`,
      [
        user.rows[0]?.id,
        name,
        String(9995000 + counter),
        options.city ?? "Bordeaux",
        `zqx-${randomUUID().slice(0, 8)}`,
        options.status ?? "verifie",
        options.deleted ? new Date() : null,
      ],
    );
    for (const level of options.levels ?? []) {
      await client.query(
        "INSERT INTO club_teams (club_id, name, level, gender) VALUES ($1, $2, $3, 'mixte')",
        [club.rows[0]?.id, `Équipe ${level}`, level],
      );
    }
  }

  const search = (name: string | null, city: string | null = null, limit = 50, offset = 0) =>
    findPublicClubs({ name, city, limit, offset }, query);

  it("ne renvoie que les clubs vérifiés et non supprimés", async () => {
    await createClub("Zqx Vérifié");
    await createClub("Zqx En attente", { status: "en_attente" });
    await createClub("Zqx Refusé", { status: "refuse" });
    await createClub("Zqx Suspendu", { status: "suspendu" });
    await createClub("Zqx Supprimé", { deleted: true });

    const { items, total } = await search("zqx");

    expect(items.map((item) => item.name)).toEqual(["Zqx Vérifié"]);
    expect(total).toBe(1);
  });

  it("cherche le nom sans tenir compte de la casse, des accents ni de la ponctuation", async () => {
    await createClub("Étoile Zqx Handball");
    await createClub("Club de l'Œuf Zqx");

    expect((await search("etoile zqx")).items).toHaveLength(1);
    expect((await search("l oeuf")).items).toHaveLength(1);
    expect((await search("zqx")).items).toHaveLength(2);
    expect((await search("zqx handball club")).items).toHaveLength(0);
  });

  it("filtre la ville par préfixe, sans accents", async () => {
    await createClub("Zqx Médoc", { city: "Saint-Médard-en-Jalles" });
    await createClub("Zqx Bordeaux", { city: "Bordeaux" });

    expect((await search("zqx", "saint medard")).items.map((item) => item.name)).toEqual([
      "Zqx Médoc",
    ]);
    expect((await search("zqx", "bord")).items.map((item) => item.name)).toEqual(["Zqx Bordeaux"]);
    expect((await search("zqx", "medard")).items).toHaveLength(0);
  });

  it("trie par nom sans tenir compte des accents", async () => {
    await createClub("Zqx Zèbres");
    await createClub("Zqx Écureuils");
    await createClub("Zqx Albatros");

    const { items } = await search("zqx");

    expect(items.map((item) => item.name)).toEqual(["Zqx Albatros", "Zqx Écureuils", "Zqx Zèbres"]);
  });

  it("pagine et renvoie le total complet", async () => {
    await createClub("Zqx A");
    await createClub("Zqx B");
    await createClub("Zqx C");

    const first = await search("zqx", null, 2, 0);
    const second = await search("zqx", null, 2, 2);

    expect(first.items.map((item) => item.name)).toEqual(["Zqx A", "Zqx B"]);
    expect(second.items.map((item) => item.name)).toEqual(["Zqx C"]);
    expect(first.total).toBe(3);
    expect(second.total).toBe(3);
  });

  it("agrège les niveaux distincts des équipes", async () => {
    await createClub("Zqx Niveaux", { levels: ["u18", "regionale_1", "u18"] });
    await createClub("Zqx Sans équipe");

    const { items } = await search("zqx");

    expect(items.find((item) => item.name === "Zqx Niveaux")?.levels.sort()).toEqual([
      "regionale_1",
      "u18",
    ]);
    expect(items.find((item) => item.name === "Zqx Sans équipe")?.levels).toEqual([]);
  });
});
