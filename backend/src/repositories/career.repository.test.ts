import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  createCareerEntry,
  deleteCareerEntry,
  listCareerEntries,
  updateCareerEntry,
} from "./career.repository.js";

const mocks = vi.hoisted(() => ({
  query: vi.fn<(sql: string, values?: unknown[]) => Promise<{ rows: unknown[] }>>(),
  release: vi.fn<() => void>(),
}));

vi.mock("../db/pool.js", () => ({
  pool: {
    query: mocks.query,
    connect: () => Promise.resolve({ query: mocks.query, release: mocks.release }),
  },
}));

const INPUT = { clubName: "AS Elbeuf", startYear: 2023, endYear: null };
const ROW = { id: "e1", club_name: "AS Elbeuf", start_year: 2023, end_year: null };

const normalize = (sql: string): string => sql.replace(/\s+/g, " ").trim();

function statements(): string[] {
  return mocks.query.mock.calls.map(([sql]) => normalize(sql));
}

/** Simule la transaction d'ajout : profil présent ou non, nombre d'entrées déjà saisies. */
function transaction(options: { profile: boolean; count?: number }): void {
  mocks.query.mockImplementation((sql) => {
    if (sql.includes("FOR UPDATE")) {
      return Promise.resolve({ rows: options.profile ? [{ id: "p1" }] : [] });
    }
    if (sql.includes("count(*)")) {
      return Promise.resolve({ rows: [{ total: options.count ?? 0 }] });
    }
    if (sql.includes("INSERT")) {
      return Promise.resolve({ rows: [ROW] });
    }
    return Promise.resolve({ rows: [] });
  });
}

beforeEach(() => {
  mocks.query.mockReset();
  mocks.release.mockReset();
});

describe("listCareerEntries", () => {
  it("convertit les lignes en entrées, du club actuel au plus ancien", async () => {
    mocks.query.mockResolvedValue({ rows: [ROW] });

    await expect(listCareerEntries("u1")).resolves.toEqual([
      { id: "e1", clubName: "AS Elbeuf", startYear: 2023, endYear: null },
    ]);
    const [sql, values] = mocks.query.mock.calls[0] ?? [];
    expect(normalize(sql ?? "")).toContain(
      "ORDER BY e.end_year DESC NULLS FIRST, e.start_year DESC",
    );
    expect(values).toEqual(["u1"]);
  });

  it("renvoie une liste vide pour un profil sans entrée", async () => {
    mocks.query.mockResolvedValue({
      rows: [{ id: null, club_name: null, start_year: null, end_year: null }],
    });

    await expect(listCareerEntries("u1")).resolves.toEqual([]);
  });

  it("renvoie null sans profil", async () => {
    mocks.query.mockResolvedValue({ rows: [] });

    await expect(listCareerEntries("u1")).resolves.toBeNull();
  });
});

describe("createCareerEntry", () => {
  it("verrouille le profil, compte, insère puis valide", async () => {
    transaction({ profile: true, count: 3 });

    const result = await createCareerEntry("u1", INPUT, 20);

    expect(result).toEqual({ id: "e1", clubName: "AS Elbeuf", startYear: 2023, endYear: null });
    expect(statements().map((sql) => sql.split(" ")[0])).toEqual([
      "BEGIN",
      "SELECT",
      "SELECT",
      "INSERT",
      "COMMIT",
    ]);
    const insert = mocks.query.mock.calls.find(([sql]) => sql.includes("INSERT"));
    expect(insert?.[1]).toEqual(["p1", "AS Elbeuf", 2023, null]);
    expect(mocks.release).toHaveBeenCalledTimes(1);
  });

  it("refuse au plafond, sans insérer", async () => {
    transaction({ profile: true, count: 20 });

    await expect(createCareerEntry("u1", INPUT, 20)).resolves.toBe("limit_reached");
    expect(statements().some((sql) => sql.startsWith("INSERT"))).toBe(false);
    expect(statements()).toContain("ROLLBACK");
    expect(mocks.release).toHaveBeenCalledTimes(1);
  });

  it("annule sans profil", async () => {
    transaction({ profile: false });

    await expect(createCareerEntry("u1", INPUT, 20)).resolves.toBe("not_found");
    expect(statements()).toContain("ROLLBACK");
  });

  it("annule et libère la connexion si l'insertion échoue", async () => {
    mocks.query.mockImplementation((sql) => {
      if (sql.includes("INSERT")) {
        return Promise.reject(new Error("échec"));
      }
      return Promise.resolve({
        rows: sql.includes("FOR UPDATE") ? [{ id: "p1" }] : [{ total: 0 }],
      });
    });

    await expect(createCareerEntry("u1", INPUT, 20)).rejects.toThrow("échec");
    expect(statements()).toContain("ROLLBACK");
    expect(mocks.release).toHaveBeenCalledTimes(1);
  });
});

describe("updateCareerEntry", () => {
  it("ne modifie que l'entrée d'un profil appartenant au compte", async () => {
    mocks.query.mockResolvedValue({ rows: [ROW] });

    const result = await updateCareerEntry("u1", "e1", { ...INPUT, endYear: 2026 });

    expect(result).toEqual({ id: "e1", clubName: "AS Elbeuf", startYear: 2023, endYear: null });
    const [sql, values] = mocks.query.mock.calls[0] ?? [];
    expect(normalize(sql ?? "")).toContain("e.profile_id = p.id AND p.user_id = $2");
    expect(values).toEqual(["e1", "u1", "AS Elbeuf", 2023, 2026]);
  });

  it("renvoie null quand l'entrée n'est pas au compte", async () => {
    mocks.query.mockResolvedValue({ rows: [] });

    await expect(updateCareerEntry("u1", "e1", INPUT)).resolves.toBeNull();
  });
});

describe("deleteCareerEntry", () => {
  it("ne supprime que l'entrée d'un profil appartenant au compte", async () => {
    mocks.query.mockResolvedValue({ rows: [{ id: "e1" }] });

    await expect(deleteCareerEntry("u1", "e1")).resolves.toBe(true);
    const [sql, values] = mocks.query.mock.calls[0] ?? [];
    expect(normalize(sql ?? "")).toContain("e.profile_id = p.id AND p.user_id = $2");
    expect(values).toEqual(["e1", "u1"]);
  });

  it("renvoie false quand l'entrée n'est pas au compte", async () => {
    mocks.query.mockResolvedValue({ rows: [] });

    await expect(deleteCareerEntry("u1", "e1")).resolves.toBe(false);
  });
});
