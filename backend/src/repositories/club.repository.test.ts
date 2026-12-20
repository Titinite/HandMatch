import { beforeEach, describe, expect, it, vi } from "vitest";

import { createClubWithOwner } from "./club.repository.js";

const mocks = vi.hoisted(() => ({
  query: vi.fn<(sql: string, values?: unknown[]) => Promise<{ rows: unknown[] }>>(),
  release: vi.fn<() => void>(),
}));

vi.mock("../db/pool.js", () => ({
  pool: { connect: () => Promise.resolve({ query: mocks.query, release: mocks.release }) },
}));

const input = {
  email: "club@exemple.fr",
  passwordHash: "hash",
  name: "AS Exemple",
  city: "Bordeaux",
  communeId: "m1",
  ffhbNumber: "1234567",
  slug: "as-exemple",
  teams: [{ name: "U18", level: "u18" as const, gender: "mixte" as const }],
};

function answer(sql: string): Promise<{ rows: unknown[] }> {
  if (sql.includes("INTO users")) {
    return Promise.resolve({
      rows: [{ id: "u1", email: input.email, role: "club", created_at: new Date() }],
    });
  }
  if (sql.includes("INTO clubs")) {
    return Promise.resolve({
      rows: [{ id: "c1", name: input.name, city: input.city, verification_status: "en_attente" }],
    });
  }
  if (sql.includes("INTO club_teams")) {
    return Promise.resolve({ rows: [{ id: "t1", name: "U18", level: "u18" }] });
  }
  return Promise.resolve({ rows: [] });
}

function statements(): string[] {
  return mocks.query.mock.calls.map(([sql]) => sql.replace(/\s+/g, " ").trim());
}

beforeEach(() => {
  mocks.query.mockReset();
  mocks.release.mockReset();
});

describe("createClubWithOwner", () => {
  it("valide la transaction quand toutes les étapes réussissent", async () => {
    mocks.query.mockImplementation(answer);

    const result = await createClubWithOwner(input);

    const all = statements();
    expect(all[0]).toBe("BEGIN");
    expect(all.at(-1)).toBe("COMMIT");
    expect(all).not.toContain("ROLLBACK");
    expect(mocks.release).toHaveBeenCalledOnce();
    expect(result.user.role).toBe("club");
    expect(result.club).toMatchObject({ id: "c1", verificationStatus: "en_attente" });
    expect(result.club.teams).toHaveLength(1);
  });

  it("annule tout si une étape échoue : aucun compte sans club", async () => {
    mocks.query.mockImplementation((sql) =>
      sql.includes("INTO clubs") ? Promise.reject(new Error("échec")) : answer(sql),
    );

    await expect(createClubWithOwner(input)).rejects.toThrow("échec");

    const all = statements();
    expect(all).toContain("ROLLBACK");
    expect(all).not.toContain("COMMIT");
    expect(mocks.release).toHaveBeenCalledOnce();
  });
});
