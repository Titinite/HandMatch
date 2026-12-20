import { beforeEach, describe, expect, it, vi } from "vitest";

import { findClubBySlug } from "./public-club.repository.js";

const mocks = vi.hoisted(() => ({
  query: vi.fn<(sql: string, values?: unknown[]) => Promise<{ rows: unknown[] }>>(),
}));

vi.mock("../db/pool.js", () => ({ pool: { query: mocks.query } }));

beforeEach(() => {
  mocks.query.mockReset();
});

describe("findClubBySlug", () => {
  it("convertit la ligne en club avec ses équipes", async () => {
    mocks.query
      .mockResolvedValueOnce({
        rows: [
          {
            id: "c1",
            slug: "as-exemple",
            name: "AS Exemple",
            city: "Bordeaux",
            founded_on: "1987-09-01",
            ffhb_number: "9990001",
            insee_code: "33063",
            verification_status: "verifie",
          },
        ],
      })
      .mockResolvedValueOnce({
        rows: [{ id: "t1", name: "U18 mixte", level: "u18", gender: "mixte" }],
      });

    await expect(findClubBySlug("as-exemple")).resolves.toEqual({
      slug: "as-exemple",
      name: "AS Exemple",
      city: "Bordeaux",
      foundedOn: "1987-09-01",
      ffhbNumber: "9990001",
      inseeCode: "33063",
      verificationStatus: "verifie",
      teams: [{ id: "t1", name: "U18 mixte", level: "u18", gender: "mixte" }],
    });
    expect(mocks.query.mock.calls[0]?.[1]).toEqual(["as-exemple"]);
    expect(mocks.query.mock.calls[1]?.[1]).toEqual(["c1"]);
  });

  it("exclut les clubs supprimés dans la requête", async () => {
    mocks.query.mockResolvedValue({ rows: [] });

    await findClubBySlug("as-exemple");

    expect(mocks.query.mock.calls[0]?.[0]).toContain("c.deleted_at IS NULL");
  });

  it("renvoie null sans club, sans lire les équipes", async () => {
    mocks.query.mockResolvedValue({ rows: [] });

    await expect(findClubBySlug("inconnu")).resolves.toBeNull();
    expect(mocks.query).toHaveBeenCalledTimes(1);
  });
});
