import { randomUUID } from "node:crypto";

import pg from "pg";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { todayInParis } from "../domain/age.js";
import { findPublicProfiles } from "../repositories/profile-list.repository.js";

// S'exécute sur une vraie base (migrations appliquées), ignoré sans TEST_DATABASE_URL.
// Chaque profil de test a un slug « zqx-… » : les profils de développement n'interfèrent pas.
const databaseUrl = process.env.TEST_DATABASE_URL;
const TODAY = todayInParis();

describe.skipIf(!databaseUrl)("liste des profils (vraie base)", () => {
  const client = new pg.Client({ connectionString: databaseUrl });
  const query = (sql: string, values: unknown[]) => client.query(sql, values);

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

  async function dateOfBirth(years: number, extraDays = 0): Promise<string> {
    const { rows } = await client.query<{ d: string }>(
      `SELECT ($1::date - make_interval(years => $2) + make_interval(days => $3))::date::text AS d`,
      [TODAY, years, extraDays],
    );
    return rows[0]?.d ?? "";
  }

  async function createUser(role: string): Promise<string> {
    const { rows } = await client.query<{ id: string }>(
      "INSERT INTO users (email, password_hash, role) VALUES ($1, 'hash', $2) RETURNING id",
      [`${randomUUID()}@exemple.test`, role],
    );
    return rows[0]?.id ?? "";
  }

  async function createCommune(code: string, longitude: number): Promise<string> {
    const { rows } = await client.query<{ id: string }>(
      `INSERT INTO communes (insee_code, name, search_name, latitude, longitude)
       VALUES ($1, 'Zqx ville', 'zqx ville', 0, $2) RETURNING id`,
      [code, longitude],
    );
    return rows[0]?.id ?? "";
  }

  interface ProfileOptions {
    role?: string;
    born?: string;
    status?: string;
    available?: boolean;
    createdAt?: string;
    communeId?: string;
    positions?: string[];
  }

  async function createProfile(name: string, options: ProfileOptions = {}): Promise<string> {
    const slug = `zqx-${name}-${randomUUID().slice(0, 6)}`;
    const userId = await createUser(options.role ?? "joueur");
    const { rows } = await client.query<{ id: string }>(
      `INSERT INTO profiles (user_id, first_name, last_name, date_of_birth, slug, status,
                             is_available, created_at, commune_id)
       VALUES ($1, $2, 'Nom', $3, $4, $5, $6, COALESCE($7::timestamptz, now()), $8) RETURNING id`,
      [
        userId,
        name,
        options.born ?? (await dateOfBirth(25)),
        slug,
        options.status ?? "actif",
        options.available ?? false,
        options.createdAt ?? null,
        options.communeId ?? null,
      ],
    );
    for (const position of options.positions ?? []) {
      await client.query("INSERT INTO profile_positions (profile_id, position) VALUES ($1, $2)", [
        rows[0]?.id,
        position,
      ]);
    }
    return slug;
  }

  async function search(overrides: Partial<Parameters<typeof findPublicProfiles>[0]> = {}) {
    const { items } = await findPublicProfiles(
      {
        role: null,
        onlyAvailable: false,
        viewerUserId: randomUUID(),
        today: TODAY,
        limit: 500,
        offset: 0,
        ...overrides,
      },
      query,
    );
    return items.filter((item) => item.slug.startsWith("zqx-"));
  }

  it("ne renvoie que les profils actifs", async () => {
    await createProfile("actif");
    await createProfile("attente", { status: "en_attente_consentement" });
    await createProfile("desactive", { status: "desactive" });
    await createProfile("suppression", { status: "suppression_demandee" });

    const items = await search();

    expect(items.map((item) => item.firstName)).toEqual(["actif"]);
  });

  it("exclut les mineurs, jusqu'à la veille de leurs 18 ans", async () => {
    await createProfile("majeurlejour", { born: await dateOfBirth(18) });
    await createProfile("mineurveille", { born: await dateOfBirth(18, 1) });
    await createProfile("mineur15", { born: await dateOfBirth(15) });

    const names = (await search()).map((item) => item.firstName);

    expect(names).toEqual(["majeurlejour"]);
  });

  it("filtre par type de profil et par disponibilité", async () => {
    await createProfile("joueurdispo", { available: true });
    await createProfile("joueurabsent");
    await createProfile("coachdispo", { role: "entraineur", available: true });
    await createProfile("benevole", { role: "benevole" });

    expect((await search({ role: "entraineur" })).map((item) => item.firstName)).toEqual([
      "coachdispo",
    ]);
    expect((await search({ onlyAvailable: true })).map((item) => item.firstName).sort()).toEqual([
      "coachdispo",
      "joueurdispo",
    ]);
    expect((await search({ role: "benevole", onlyAvailable: true })).length).toBe(0);
  });

  it("trie les disponibles d'abord, puis les plus récents", async () => {
    await createProfile("ancien", { available: true, createdAt: "2026-01-01T10:00:00Z" });
    await createProfile("recent", { available: true, createdAt: "2026-06-01T10:00:00Z" });
    await createProfile("indispoRecent", { createdAt: "2026-12-01T10:00:00Z" });

    const names = (await search()).map((item) => item.firstName);

    expect(names).toEqual(["recent", "ancien", "indispoRecent"]);
  });

  it("applique la limite et le décalage, avec le total de la base", async () => {
    await createProfile("a", { createdAt: "2026-03-01T10:00:00Z" });
    await createProfile("b", { createdAt: "2026-02-01T10:00:00Z" });

    const { items, total } = await findPublicProfiles(
      {
        role: null,
        onlyAvailable: false,
        viewerUserId: randomUUID(),
        today: TODAY,
        limit: 1,
        offset: 0,
      },
      query,
    );

    expect(items).toHaveLength(1);
    expect(total).toBeGreaterThanOrEqual(2);
  });

  it("renvoie les postes et calcule la distance depuis le club qui consulte", async () => {
    const clubCommune = await createCommune("99995", -30);
    const profileCommune = await createCommune("99996", -29);
    const clubUser = await createUser("club");
    await client.query(
      `INSERT INTO clubs (user_id, name, ffhb_number, city, contact_email, commune_id, slug)
       VALUES ($1, 'Zqx Club', '9995999', 'Ville', 'club@exemple.test', $2, $3)`,
      [clubUser, clubCommune, `zqx-club-${randomUUID().slice(0, 6)}`],
    );
    await createProfile("distance", { communeId: profileCommune, positions: ["pivot", "gardien"] });

    const [asClub] = await search({ viewerUserId: clubUser });
    const [asOther] = await search({ viewerUserId: randomUUID() });

    // 1° de longitude à l'équateur : environ 111,19 km.
    expect(asClub?.distanceKm).toBeCloseTo(111.19, 0);
    expect(asClub?.positions).toEqual(["gardien", "pivot"]);
    expect(asClub?.city).toBe("Zqx ville");
    expect(asOther?.distanceKm).toBeNull();
  });
});
