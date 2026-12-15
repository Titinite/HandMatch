import { beforeEach, describe, expect, it, vi } from "vitest";

import type { VerificationStatus } from "../domain/club-status.js";
import { applyClubPatch } from "./own-club.repository.js";

const mocks = vi.hoisted(() => ({
  query:
    vi.fn<(sql: string, values?: unknown[]) => Promise<{ rows: unknown[]; rowCount: number }>>(),
  release: vi.fn<() => void>(),
}));

vi.mock("../db/pool.js", () => ({
  pool: { connect: () => Promise.resolve({ query: mocks.query, release: mocks.release }) },
}));

const normalize = (sql: string): string => sql.replace(/\s+/g, " ").trim();

/** Simule la lecture verrouillée du club (`null` : aucun club pour ce compte). */
function clubIs(status: VerificationStatus | null): void {
  mocks.query.mockImplementation((sql) =>
    Promise.resolve({
      rows:
        status !== null && sql.includes("FOR UPDATE")
          ? [{ id: "c1", ffhb_number: "1234567", verification_status: status }]
          : [],
      rowCount: 1,
    }),
  );
}

function statements(): string[] {
  return mocks.query.mock.calls.map(([sql]) => normalize(sql));
}

function callMatching(fragment: string) {
  return mocks.query.mock.calls.find(([sql]) => sql.includes(fragment));
}

beforeEach(() => {
  mocks.query.mockReset();
  mocks.release.mockReset();
});

describe("applyClubPatch", () => {
  it("verrouille la ligne du club du compte avant de la modifier", async () => {
    clubIs("verifie");

    await applyClubPatch("u1", { city: "Mérignac" });

    expect(statements()[0]).toBe("BEGIN");
    expect(statements()[1]).toContain("WHERE user_id = $1");
    expect(statements()[1]).toContain("FOR UPDATE");
  });

  it("ne modifie que les champs fournis", async () => {
    clubIs("verifie");

    await expect(applyClubPatch("u1", { city: "Mérignac" })).resolves.toEqual({ kind: "updated" });

    const update = callMatching("UPDATE clubs");
    expect(normalize(update?.[0] ?? "")).toBe("UPDATE clubs SET city = $1 WHERE id = $2");
    expect(update?.[1]).toEqual(["Mérignac", "c1"]);
    expect(callMatching("INSERT INTO club_verification_events")).toBeUndefined();
    expect(statements().at(-1)).toBe("COMMIT");
  });

  it("permet d'effacer la date de création", async () => {
    clubIs("verifie");

    await applyClubPatch("u1", { foundedOn: null });

    expect(callMatching("UPDATE clubs")?.[1]).toEqual([null, "c1"]);
  });

  it("rouvre la vérification d'un club vérifié qui change de numéro FFHB", async () => {
    clubIs("verifie");

    await applyClubPatch("u1", { ffhbNumber: "7654321" });

    const update = callMatching("UPDATE clubs");
    const sql = normalize(update?.[0] ?? "");
    expect(sql).toContain("verification_status = $2");
    expect(sql).toContain("verification_reviewed_by = NULL");
    expect(sql).toContain("verification_note = NULL");
    expect(sql).toContain("verification_requested_at = now()");
    expect(update?.[1]).toEqual(["7654321", "en_attente", "c1"]);

    const event = callMatching("INSERT INTO club_verification_events");
    expect(event?.[0]).toContain("'modification_ffhb'");
    expect(event?.[1]).toEqual(["c1", "u1", "verifie", "Numéro FFHB modifié : 1234567 → 7654321"]);
    expect(statements().at(-1)).toBe("COMMIT");
  });

  it("permet à un club refusé de corriger son numéro", async () => {
    clubIs("refuse");

    await applyClubPatch("u1", { ffhbNumber: "7654321" });

    expect(callMatching("UPDATE clubs")?.[1]).toEqual(["7654321", "en_attente", "c1"]);
    expect(callMatching("INSERT INTO club_verification_events")?.[1]).toContain("refuse");
  });

  it("ne relance pas la demande d'un club déjà en attente, mais garde une trace", async () => {
    clubIs("en_attente");

    await applyClubPatch("u1", { ffhbNumber: "7654321" });

    expect(normalize(callMatching("UPDATE clubs")?.[0] ?? "")).not.toContain(
      "verification_requested_at",
    );
    expect(callMatching("INSERT INTO club_verification_events")).toBeDefined();
  });

  it("ne change pas le statut quand le numéro FFHB est inchangé", async () => {
    clubIs("verifie");

    await applyClubPatch("u1", { name: "Nouveau nom", ffhbNumber: "1234567" });

    expect(normalize(callMatching("UPDATE clubs")?.[0] ?? "")).not.toContain("verification_status");
    expect(callMatching("INSERT INTO club_verification_events")).toBeUndefined();
  });

  it("refuse la modification d'un club suspendu sans rien écrire", async () => {
    clubIs("suspendu");

    await expect(applyClubPatch("u1", { name: "Nouveau nom" })).resolves.toEqual({
      kind: "suspended",
    });

    expect(callMatching("UPDATE clubs")).toBeUndefined();
    expect(statements()).toContain("ROLLBACK");
    expect(statements()).not.toContain("COMMIT");
  });

  it("signale l'absence de club", async () => {
    clubIs(null);

    await expect(applyClubPatch("u1", { name: "Nouveau nom" })).resolves.toEqual({
      kind: "not_found",
    });

    expect(callMatching("UPDATE clubs")).toBeUndefined();
  });

  it("annule tout et libère la connexion si l'écriture échoue", async () => {
    mocks.query.mockImplementation((sql) =>
      sql.includes("UPDATE clubs")
        ? Promise.reject(new Error("doublon"))
        : Promise.resolve({
            rows: sql.includes("FOR UPDATE")
              ? [{ id: "c1", ffhb_number: "1234567", verification_status: "verifie" }]
              : [],
            rowCount: 1,
          }),
    );

    await expect(applyClubPatch("u1", { ffhbNumber: "7654321" })).rejects.toThrow("doublon");

    expect(statements()).toContain("ROLLBACK");
    expect(statements()).not.toContain("COMMIT");
    expect(callMatching("INSERT INTO club_verification_events")).toBeUndefined();
    expect(mocks.release).toHaveBeenCalledOnce();
  });
});
