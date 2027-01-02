import { beforeEach, describe, expect, it, vi } from "vitest";

import { createProfileAccount } from "./profile.repository.js";

const mocks = vi.hoisted(() => ({
  query: vi.fn<(sql: string, values?: unknown[]) => Promise<{ rows: unknown[] }>>(),
  release: vi.fn<() => void>(),
}));

vi.mock("../db/pool.js", () => ({
  pool: { connect: () => Promise.resolve({ query: mocks.query, release: mocks.release }) },
}));

const input = {
  email: "karim@exemple.fr",
  passwordHash: "hash",
  role: "joueur" as const,
  firstName: "Karim",
  lastName: "Benali",
  dateOfBirth: "2000-05-14",
  gender: "feminin" as const,
  slug: "karim-4f2a9c",
  acceptances: [
    { document: "cgu" as const, version: "0.1" },
    { document: "privacy" as const, version: "0.1" },
  ],
};

function answer(sql: string): Promise<{ rows: unknown[] }> {
  if (sql.includes("INTO users")) {
    return Promise.resolve({
      rows: [{ id: "u1", email: input.email, role: "joueur", created_at: new Date() }],
    });
  }
  if (sql.includes("INTO profiles")) {
    return Promise.resolve({
      rows: [{ id: "p1", slug: input.slug, first_name: "Karim", status: "actif" }],
    });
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

describe("createProfileAccount", () => {
  it("crée le compte, le profil et les acceptations dans une même transaction", async () => {
    mocks.query.mockImplementation(answer);

    const result = await createProfileAccount(input);

    const sql = statements();
    expect(sql[0]).toBe("BEGIN");
    expect(sql[1]).toContain("INSERT INTO users");
    expect(sql[2]).toContain("INSERT INTO profiles");
    expect(sql[3]).toContain("INSERT INTO legal_acceptances");
    expect(sql[4]).toBe("COMMIT");
    expect(result.profile).toEqual({
      id: "p1",
      slug: "karim-4f2a9c",
      firstName: "Karim",
      status: "actif",
    });
    expect(mocks.release).toHaveBeenCalledTimes(1);
  });

  it("enregistre un document et une version par acceptation", async () => {
    mocks.query.mockImplementation(answer);

    await createProfileAccount(input);

    const acceptances = mocks.query.mock.calls.find(([sql]) => sql.includes("legal_acceptances"));
    expect(acceptances?.[1]).toEqual(["u1", ["cgu", "privacy"], ["0.1", "0.1"]]);
  });

  it("annule tout et libère la connexion si une étape échoue", async () => {
    mocks.query.mockImplementation((sql) =>
      sql.includes("INTO legal_acceptances") ? Promise.reject(new Error("panne")) : answer(sql),
    );

    await expect(createProfileAccount(input)).rejects.toThrow("panne");

    expect(statements()).toContain("ROLLBACK");
    expect(statements()).not.toContain("COMMIT");
    expect(mocks.release).toHaveBeenCalledTimes(1);
  });
});
