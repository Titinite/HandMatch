import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  findCommunesWithinRadius,
  searchCommunesByName,
  searchCommunesByPostalCode,
} from "./commune.repository.js";

const mocks = vi.hoisted(() => ({
  query: vi.fn<(sql: string, values?: unknown[]) => Promise<{ rows: unknown[] }>>(),
}));

vi.mock("../db/pool.js", () => ({ pool: { query: mocks.query } }));

beforeEach(() => {
  mocks.query.mockReset();
});

describe("searchCommunesByName", () => {
  it("cherche par préfixe et classe l'égalité exacte puis la population", async () => {
    mocks.query.mockResolvedValue({ rows: [{ id: "c1", name: "Rouen", postal_code: "76000" }] });

    const result = await searchCommunesByName("roue", 10);

    expect(result).toEqual([{ id: "c1", name: "Rouen", postalCode: "76000" }]);
    expect(mocks.query.mock.calls[0]?.[1]).toEqual(["roue%", "roue", 10]);
  });
});

describe("searchCommunesByPostalCode", () => {
  it("cherche par début de code postal", async () => {
    mocks.query.mockResolvedValue({ rows: [] });

    await searchCommunesByPostalCode("760", 10);

    expect(mocks.query.mock.calls[0]?.[1]).toEqual(["760%", "760", 10]);
  });
});

describe("findCommunesWithinRadius", () => {
  it("arrondit les distances au km et ne renvoie aucune coordonnée", async () => {
    const query = vi.fn().mockResolvedValue({
      rows: [
        { id: "a", name: "Rouen", distance_km: 0 },
        { id: "b", name: "Sotteville-lès-Rouen", distance_km: 3.74 },
        { id: "c", name: "Elbeuf", distance_km: 15.5 },
      ],
    });

    const result = await findCommunesWithinRadius("a", 20, query);

    expect(result).toEqual([
      { id: "a", name: "Rouen", distanceKm: 0 },
      { id: "b", name: "Sotteville-lès-Rouen", distanceKm: 4 },
      { id: "c", name: "Elbeuf", distanceKm: 16 },
    ]);
    expect(query).toHaveBeenCalledWith(expect.any(String), ["a", 20]);
  });
});
