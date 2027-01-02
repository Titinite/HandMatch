import { beforeEach, describe, expect, it, vi } from "vitest";

import { applyProfilePatch, findOwnProfile } from "./own-profile.repository.js";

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

const normalize = (sql: string): string => sql.replace(/\s+/g, " ").trim();

function statements(): string[] {
  return mocks.query.mock.calls.map(([sql]) => normalize(sql));
}

function callMatching(fragment: string) {
  return mocks.query.mock.calls.find(([sql]) => sql.includes(fragment));
}

/** Simule la lecture verrouillée du profil (`false` : aucun profil pour ce compte). */
function profileExists(exists: boolean): void {
  mocks.query.mockImplementation((sql) =>
    Promise.resolve({ rows: exists && sql.includes("FOR UPDATE") ? [{ id: "p1" }] : [] }),
  );
}

beforeEach(() => {
  mocks.query.mockReset();
  mocks.release.mockReset();
});

describe("findOwnProfile", () => {
  it("convertit la ligne en profil", async () => {
    mocks.query.mockResolvedValue({
      rows: [
        {
          id: "p1",
          slug: "karim-4f2a9c",
          first_name: "Karim",
          last_name: "Benali",
          date_of_birth: "1990-05-14",
          phone: "+33612345678",
          commune_id: "m1",
          city: "Bordeaux",
          mobility_km: 20,
          about: null,
          is_available: true,
          status: "actif",
          role: "joueur",
          positions: ["gardien"],
          sought_levels: ["u18"],
          other_function_label: null,
          functions: [],
          age_categories: [],
          availability_slots: [],
          qualifications: [],
          gender: "feminin",
        },
      ],
    });

    await expect(findOwnProfile("u1")).resolves.toEqual({
      id: "p1",
      slug: "karim-4f2a9c",
      firstName: "Karim",
      lastName: "Benali",
      dateOfBirth: "1990-05-14",
      phone: "+33612345678",
      communeId: "m1",
      city: "Bordeaux",
      mobilityKm: 20,
      about: null,
      isAvailable: true,
      status: "actif",
      role: "joueur",
      positions: ["gardien"],
      soughtLevels: ["u18"],
      otherFunctionLabel: null,
      functions: [],
      ageCategories: [],
      availabilitySlots: [],
      qualifications: [],
      gender: "feminin",
    });
    expect(mocks.query).toHaveBeenCalledWith(expect.stringContaining("WHERE p.user_id = $1"), [
      "u1",
    ]);
  });

  it("renvoie null sans profil", async () => {
    mocks.query.mockResolvedValue({ rows: [] });

    await expect(findOwnProfile("u1")).resolves.toBeNull();
  });
});

describe("applyProfilePatch", () => {
  it("met à jour les colonnes fournies, dans une transaction qui verrouille le profil", async () => {
    profileExists(true);

    const outcome = await applyProfilePatch("u1", { firstName: "Karima", mobilityKm: 50 });

    expect(outcome).toBe("updated");
    const sql = statements();
    expect(sql[0]).toBe("BEGIN");
    expect(sql[1]).toBe("SELECT id FROM profiles WHERE user_id = $1 FOR UPDATE");
    expect(sql[2]).toBe("UPDATE profiles SET first_name = $1, mobility_km = $2 WHERE id = $3");
    expect(sql[3]).toBe("COMMIT");
    expect(callMatching("UPDATE profiles")?.[1]).toEqual(["Karima", 50, "p1"]);
    expect(mocks.release).toHaveBeenCalledTimes(1);
  });

  it("n'écrit que les colonnes d'une liste fermée", async () => {
    profileExists(true);

    await applyProfilePatch("u1", {
      firstName: "Karima",
      ...({ date_of_birth: "2010-01-01", status: "desactive" } as object),
    });

    const update = normalize(callMatching("UPDATE profiles")?.[0] ?? "");
    expect(update).toBe("UPDATE profiles SET first_name = $1 WHERE id = $2");
  });

  it("efface le téléphone avec null", async () => {
    profileExists(true);

    await applyProfilePatch("u1", { phone: null });

    expect(callMatching("UPDATE profiles")?.[1]).toEqual([null, "p1"]);
  });

  it("remplace les postes et les niveaux", async () => {
    profileExists(true);

    await applyProfilePatch("u1", { positions: ["pivot", "gardien"], soughtLevels: ["u18"] });

    const sql = statements();
    expect(sql).not.toContain(expect.stringContaining("UPDATE profiles"));
    expect(sql).toContain("DELETE FROM profile_positions WHERE profile_id = $1");
    expect(callMatching("INSERT INTO profile_positions")?.[1]).toEqual([
      "p1",
      ["pivot", "gardien"],
    ]);
    expect(sql).toContain("DELETE FROM profile_sought_levels WHERE profile_id = $1");
    expect(callMatching("INSERT INTO profile_sought_levels")?.[1]).toEqual(["p1", ["u18"]]);
  });

  it("vide les postes avec une liste vide, sans insertion", async () => {
    profileExists(true);

    await applyProfilePatch("u1", { positions: [] });

    expect(statements()).toContain("DELETE FROM profile_positions WHERE profile_id = $1");
    expect(callMatching("INSERT INTO profile_positions")).toBeUndefined();
  });

  it("ne touche pas aux listes absentes de la modification", async () => {
    profileExists(true);

    await applyProfilePatch("u1", { firstName: "Karima" });

    expect(callMatching("profile_positions")).toBeUndefined();
    expect(callMatching("profile_sought_levels")).toBeUndefined();
  });

  it("renvoie not_found et annule si le compte n'a pas de profil", async () => {
    profileExists(false);

    const outcome = await applyProfilePatch("u1", { firstName: "Karima" });

    expect(outcome).toBe("not_found");
    expect(statements()).toContain("ROLLBACK");
    expect(callMatching("UPDATE profiles")).toBeUndefined();
    expect(mocks.release).toHaveBeenCalledTimes(1);
  });

  it("annule tout et libère la connexion si une étape échoue", async () => {
    mocks.query.mockImplementation((sql) =>
      sql.includes("INSERT INTO profile_positions")
        ? Promise.reject(new Error("panne"))
        : Promise.resolve({ rows: sql.includes("FOR UPDATE") ? [{ id: "p1" }] : [] }),
    );

    await expect(applyProfilePatch("u1", { positions: ["pivot"] })).rejects.toThrow("panne");

    expect(statements()).toContain("ROLLBACK");
    expect(statements()).not.toContain("COMMIT");
    expect(mocks.release).toHaveBeenCalledTimes(1);
  });
});

describe("applyProfilePatch : champs entraîneurs et bénévoles", () => {
  it("remplace les listes et les qualifications fournies, et met à jour le libellé", async () => {
    profileExists(true);

    await applyProfilePatch("u1", {
      otherFunctionLabel: null,
      functions: ["arbitre"],
      ageCategories: ["u13"],
      availabilitySlots: ["mercredi"],
      qualifications: [
        { title: "Juge-arbitre", year: 2020 },
        { title: "Brevet fédéral", year: null },
      ],
    });

    const sql = statements();
    expect(sql).toContain("DELETE FROM profile_functions WHERE profile_id = $1");
    expect(sql).toContain("DELETE FROM profile_age_categories WHERE profile_id = $1");
    expect(sql).toContain("DELETE FROM profile_availability_slots WHERE profile_id = $1");
    expect(sql).toContain("DELETE FROM profile_qualifications WHERE profile_id = $1");
    expect(callMatching("other_function_label = $1")?.[1]).toEqual([null, "p1"]);
    expect(callMatching("INSERT INTO profile_qualifications")?.[1]).toEqual([
      "p1",
      ["Juge-arbitre", "Brevet fédéral"],
      [2020, null],
    ]);
    expect(sql.at(-1)).toBe("COMMIT");
  });

  it("vide une liste sans rien insérer", async () => {
    profileExists(true);

    await applyProfilePatch("u1", { qualifications: [], functions: [] });

    expect(callMatching("INSERT INTO profile_qualifications")).toBeUndefined();
    expect(callMatching("INSERT INTO profile_functions")).toBeUndefined();
    expect(statements()).toContain("DELETE FROM profile_qualifications WHERE profile_id = $1");
  });
});
