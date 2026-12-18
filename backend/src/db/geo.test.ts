import pg from "pg";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

import type { GeoPoint } from "../domain/geo.js";
import { haversineKm } from "../domain/geo.js";
import { findCommunesWithinRadius } from "../repositories/commune.repository.js";

// S'exécute sur une vraie base (migrations appliquées), ignoré sans TEST_DATABASE_URL.
const databaseUrl = process.env.TEST_DATABASE_URL;

// Points au milieu de l'Atlantique : aucune commune réelle importée n'est dans leur rayon.
const ORIGIN = { latitude: 0, longitude: -30 };
const FIVE_KM_EAST = { latitude: 0, longitude: -30 + 5 / 111.195 };
const TWENTY_TWO_KM_EAST = { latitude: 0, longitude: -30 + 22.2 / 111.195 };

describe.skipIf(!databaseUrl)("calculs de distance en base", () => {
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

  async function insertCommune(code: string, name: string, point: GeoPoint): Promise<string> {
    const { rows } = await client.query<{ id: string }>(
      `INSERT INTO communes (insee_code, name, search_name, latitude, longitude)
       VALUES ($1, $2, lower($2), $3, $4) RETURNING id`,
      [code, name, point.latitude, point.longitude],
    );
    return rows[0]?.id ?? "";
  }

  it.each<[string, GeoPoint, GeoPoint]>([
    [
      "Bordeaux - Paris",
      { latitude: 44.8378, longitude: -0.5792 },
      { latitude: 48.8566, longitude: 2.3522 },
    ],
    [
      "Rouen - Sotteville",
      { latitude: 49.4432, longitude: 1.0993 },
      { latitude: 49.4101, longitude: 1.0903 },
    ],
    ["points opposés", { latitude: 0, longitude: 0 }, { latitude: 0, longitude: 180 }],
    ["même point", { latitude: 44.8, longitude: -0.5 }, { latitude: 44.8, longitude: -0.5 }],
  ])("haversine_km (SQL) et haversineKm (TS) concordent : %s", async (_label, from, to) => {
    const { rows } = await client.query<{ km: number }>(
      "SELECT haversine_km($1::float8, $2::float8, $3::float8, $4::float8) AS km",
      [from.latitude, from.longitude, to.latitude, to.longitude],
    );

    expect(rows[0]?.km).toBeCloseTo(haversineKm(from, to), 6);
  });

  it("renvoie les communes du rayon, de la plus proche à la plus éloignée", async () => {
    const originId = await insertCommune("99991", "Origine", ORIGIN);
    await insertCommune("99992", "Proche", FIVE_KM_EAST);
    await insertCommune("99993", "Loin", TWENTY_TWO_KM_EAST);
    const query = (sql: string, values: unknown[]) => client.query(sql, values);

    const within10 = await findCommunesWithinRadius(originId, 10, query);
    const within30 = await findCommunesWithinRadius(originId, 30, query);

    expect(within10.map(({ name, distanceKm }) => [name, distanceKm])).toEqual([
      ["Origine", 0],
      ["Proche", 5],
    ]);
    expect(within30.map(({ name, distanceKm }) => [name, distanceKm])).toEqual([
      ["Origine", 0],
      ["Proche", 5],
      ["Loin", 22],
    ]);
  });

  it("est symétrique : A voit B à la même distance que B voit A", async () => {
    const aId = await insertCommune("99991", "A", ORIGIN);
    const bId = await insertCommune("99992", "B", FIVE_KM_EAST);
    const query = (sql: string, values: unknown[]) => client.query(sql, values);

    const fromA = await findCommunesWithinRadius(aId, 10, query);
    const fromB = await findCommunesWithinRadius(bId, 10, query);

    expect(fromA.find((commune) => commune.id === bId)?.distanceKm).toBe(
      fromB.find((commune) => commune.id === aId)?.distanceKm,
    );
  });
});
