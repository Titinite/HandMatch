import { beforeEach, describe, expect, it, vi } from "vitest";

import { findPublicProfileBySlug } from "./public-profile.repository.js";

const mocks = vi.hoisted(() => ({
  query: vi.fn<(sql: string, values?: unknown[]) => Promise<{ rows: unknown[] }>>(),
}));

vi.mock("../db/pool.js", () => ({ pool: { query: mocks.query } }));

const ROW = {
  user_id: "u2",
  slug: "karim-000001",
  first_name: "Karim",
  date_of_birth: "1998-03-12",
  phone: "+33639980001",
  city: "Bordeaux",
  distance_km: 11.6,
  mobility_km: 25,
  about: null,
  is_available: true,
  status: "actif",
  role: "joueur",
  positions: ["gardien"],
  sought_levels: ["regionale_1"],
  other_function_label: null,
  functions: [],
  age_categories: [],
  availability_slots: [],
  qualifications: [],
  gender: "masculin",
};

beforeEach(() => {
  mocks.query.mockReset();
});

describe("findPublicProfileBySlug", () => {
  it("convertit la ligne en profil", async () => {
    mocks.query.mockResolvedValue({ rows: [ROW] });

    await expect(findPublicProfileBySlug("karim-000001", "u1")).resolves.toEqual({
      userId: "u2",
      slug: "karim-000001",
      firstName: "Karim",
      dateOfBirth: "1998-03-12",
      phone: "+33639980001",
      city: "Bordeaux",
      distanceKm: 11.6,
      mobilityKm: 25,
      about: null,
      isAvailable: true,
      status: "actif",
      role: "joueur",
      positions: ["gardien"],
      soughtLevels: ["regionale_1"],
      otherFunctionLabel: null,
      functions: [],
      ageCategories: [],
      availabilitySlots: [],
      qualifications: [],
      gender: "masculin",
    });
  });

  it("passe le slug et le compte qui consulte en paramètres", async () => {
    mocks.query.mockResolvedValue({ rows: [] });

    await findPublicProfileBySlug("karim-000001", "u1");

    const [sql, values] = mocks.query.mock.calls[0] ?? [];
    expect(values).toEqual(["karim-000001", "u1"]);
    expect(sql).toContain("p.slug = $1");
    expect(sql).toContain("cl.user_id = $2");
  });

  it("ne lit ni le nom de famille, ni l'email, ni les coordonnées", async () => {
    mocks.query.mockResolvedValue({ rows: [] });

    await findPublicProfileBySlug("karim-000001", "u1");

    const sql = mocks.query.mock.calls[0]?.[0] ?? "";
    const selected = sql.slice(0, sql.indexOf("FROM profiles"));
    expect(selected).not.toMatch(/last_name|email|password/);
    // Les coordonnées ne servent qu'au calcul de la distance, jamais en sortie.
    expect(selected.match(/\.latitude|\.longitude/g)?.length).toBe(4);
    expect(selected).toContain("haversine_km(");
  });

  it("renvoie null pour un slug inconnu", async () => {
    mocks.query.mockResolvedValue({ rows: [] });

    await expect(findPublicProfileBySlug("inconnu", "u1")).resolves.toBeNull();
  });
});
