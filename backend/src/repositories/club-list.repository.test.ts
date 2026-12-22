import { beforeEach, describe, expect, it, vi } from "vitest";

import { findPublicClubs } from "./club-list.repository.js";

const mocks = vi.hoisted(() => ({
  query: vi.fn<(sql: string, values?: unknown[]) => Promise<{ rows: unknown[] }>>(),
}));

vi.mock("../db/pool.js", () => ({ pool: { query: mocks.query } }));

beforeEach(() => {
  mocks.query.mockReset();
});

function answer(total: number, rows: unknown[]) {
  mocks.query.mockResolvedValueOnce({ rows: [{ total }] }).mockResolvedValueOnce({ rows });
}

describe("findPublicClubs", () => {
  it("ne filtre que sur le statut et la suppression sans saisie", async () => {
    answer(0, []);

    await findPublicClubs({ name: null, city: null, limit: 12, offset: 0 });

    const [countSql, countValues] = mocks.query.mock.calls[0] ?? [];
    const [listSql, listValues] = mocks.query.mock.calls[1] ?? [];
    expect(countSql).toContain("c.verification_status = 'verifie'");
    expect(countSql).toContain("c.deleted_at IS NULL");
    expect(countSql).not.toContain("LIKE");
    expect(countValues).toEqual([]);
    expect(listSql).toContain("LIMIT $1 OFFSET $2");
    expect(listValues).toEqual([12, 0]);
  });

  it("cherche le nom par inclusion et la ville par préfixe, avec des paramètres", async () => {
    answer(0, []);

    await findPublicClubs({ name: "etoile", city: "bord", limit: 10, offset: 20 });

    const [countSql, countValues] = mocks.query.mock.calls[0] ?? [];
    const [listSql, listValues] = mocks.query.mock.calls[1] ?? [];
    expect(countValues).toEqual(["%etoile%", "bord%"]);
    expect(countSql).toContain("unaccent(c.name)");
    expect(countSql).toContain("unaccent(c.city)");
    expect(countSql).toContain("LIKE $1");
    expect(countSql).toContain("LIKE $2");
    expect(listSql).toContain("LIMIT $3 OFFSET $4");
    expect(listValues).toEqual(["%etoile%", "bord%", 10, 20]);
    expect(String(listSql)).not.toContain("etoile");
  });

  it("convertit les lignes et renvoie le total", async () => {
    answer(14, [
      { slug: "as-exemple", name: "AS Exemple", city: "Bordeaux", levels: ["u18", "loisir"] },
    ]);

    await expect(
      findPublicClubs({ name: null, city: null, limit: 12, offset: 0 }),
    ).resolves.toEqual({
      total: 14,
      items: [
        { slug: "as-exemple", name: "AS Exemple", city: "Bordeaux", levels: ["u18", "loisir"] },
      ],
    });
  });
});
