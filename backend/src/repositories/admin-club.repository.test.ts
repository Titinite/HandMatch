import { beforeEach, describe, expect, it, vi } from "vitest";

import { applyDecision } from "./admin-club.repository.js";

const mocks = vi.hoisted(() => ({
  query:
    vi.fn<(sql: string, values?: unknown[]) => Promise<{ rows: unknown[]; rowCount: number }>>(),
  release: vi.fn<() => void>(),
}));

vi.mock("../db/pool.js", () => ({
  pool: { connect: () => Promise.resolve({ query: mocks.query, release: mocks.release }) },
}));

const input = {
  clubId: "c1",
  adminId: "a1",
  decision: "verifie" as const,
  note: null,
  expectedStatus: "en_attente" as const,
};

function statements(): string[] {
  return mocks.query.mock.calls.map(([sql]) => sql.replace(/\s+/g, " ").trim());
}

function answerWith(updatedRows: number): void {
  mocks.query.mockImplementation((sql) =>
    Promise.resolve({ rows: [], rowCount: sql.includes("UPDATE clubs") ? updatedRows : 0 }),
  );
}

beforeEach(() => {
  mocks.query.mockReset();
  mocks.release.mockReset();
});

describe("applyDecision", () => {
  it("met à jour le club et le journal dans une même transaction", async () => {
    answerWith(1);

    await expect(applyDecision(input)).resolves.toBe(true);

    const all = statements();
    expect(all[0]).toBe("BEGIN");
    expect(all.some((sql) => sql.startsWith("UPDATE clubs"))).toBe(true);
    expect(all.some((sql) => sql.includes("INSERT INTO club_verification_events"))).toBe(true);
    expect(all.at(-1)).toBe("COMMIT");
    expect(mocks.release).toHaveBeenCalledOnce();
  });

  it("conditionne la mise à jour au statut lu", async () => {
    answerWith(1);

    await applyDecision(input);

    const update = statements().find((sql) => sql.startsWith("UPDATE clubs"));
    expect(update).toContain("verification_status = $5");
  });

  it("n'écrit rien dans le journal si le statut a changé entre-temps", async () => {
    answerWith(0);

    await expect(applyDecision(input)).resolves.toBe(false);

    const all = statements();
    expect(all).toContain("ROLLBACK");
    expect(all).not.toContain("COMMIT");
    expect(all.some((sql) => sql.includes("club_verification_events"))).toBe(false);
  });

  it("annule tout si l'écriture du journal échoue", async () => {
    mocks.query.mockImplementation((sql) =>
      sql.includes("INSERT INTO club_verification_events")
        ? Promise.reject(new Error("échec"))
        : Promise.resolve({ rows: [], rowCount: 1 }),
    );

    await expect(applyDecision(input)).rejects.toThrow("échec");

    const all = statements();
    expect(all).toContain("ROLLBACK");
    expect(all).not.toContain("COMMIT");
    expect(mocks.release).toHaveBeenCalledOnce();
  });
});
