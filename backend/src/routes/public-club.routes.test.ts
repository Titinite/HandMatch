import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createApp } from "../app.js";
import type { VerificationStatus } from "../domain/club-status.js";
import type { PublicClubRecord } from "../repositories/public-club.repository.js";
import { findClubBySlug } from "../repositories/public-club.repository.js";

vi.mock("../repositories/public-club.repository.js", () => ({ findClubBySlug: vi.fn() }));

function record(overrides: Partial<PublicClubRecord> = {}): PublicClubRecord {
  return {
    slug: "as-handball-exemple",
    name: "AS Handball Exemple",
    city: "Bordeaux",
    foundedOn: "1987-09-01",
    ffhbNumber: "9990001",
    inseeCode: "33063",
    verificationStatus: "verifie",
    teams: [
      { id: "t1", name: "Régionale 1 masculine", level: "regionale_1", gender: "masculin" },
      { id: "t2", name: "Régionale 1 féminine", level: "regionale_1", gender: "feminin" },
      { id: "t3", name: "U18 mixte", level: "u18", gender: "mixte" },
    ],
    ...overrides,
  };
}

async function getClub(slug = "as-handball-exemple") {
  return request(createApp()).get(`/api/v1/clubs/${slug}`);
}

beforeEach(() => {
  vi.mocked(findClubBySlug).mockReset().mockResolvedValue(record());
});

afterEach(() => {
  vi.useRealTimers();
});

describe("GET /api/v1/clubs/:slug", () => {
  it("renvoie la fiche d'un club vérifié, sans session", async () => {
    const response = await getClub();

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      club: {
        slug: "as-handball-exemple",
        name: "AS Handball Exemple",
        city: "Bordeaux",
        region: "Nouvelle-Aquitaine",
        foundedOn: "1987-09-01",
        ffhbNumber: "9990001",
        logoUrl: null,
        teams: [
          { name: "Régionale 1 masculine", level: "regionale_1", gender: "masculin" },
          { name: "Régionale 1 féminine", level: "regionale_1", gender: "feminin" },
          { name: "U18 mixte", level: "u18", gender: "mixte" },
        ],
      },
    });
    expect(findClubBySlug).toHaveBeenCalledWith("as-handball-exemple");
  });

  it("calcule les statistiques, offres et membres à zéro", async () => {
    const response = await getClub();

    expect(response.body).toMatchObject({
      club: { stats: { teamCount: 3, levelCount: 2, activeOffers: 0, members: 0 } },
    });
  });

  it("ne renvoie aucune donnée interne", async () => {
    const body = JSON.stringify((await getClub()).body);

    expect(body).not.toMatch(/"id"|userId|contactEmail|verification|password|logo_path|insee/i);
  });

  it.each(["en_attente", "refuse", "suspendu"] as VerificationStatus[])(
    "renvoie 404 pour un club %s, comme pour un club inconnu",
    async (verificationStatus) => {
      vi.mocked(findClubBySlug).mockResolvedValue(record({ verificationStatus }));
      const hidden = await getClub();

      vi.mocked(findClubBySlug).mockResolvedValue(null);
      const unknown = await getClub("autre-club");

      expect(hidden.status).toBe(404);
      expect(hidden.body).toEqual(unknown.body);
      expect((hidden.body as { code: string }).code).toBe("CLUB_NOT_FOUND");
    },
  );

  it("renvoie 404 pour un slug inconnu", async () => {
    vi.mocked(findClubBySlug).mockResolvedValue(null);

    const response = await getClub("n-existe-pas");

    expect(response.status).toBe(404);
  });

  it("refuse un slug démesuré", async () => {
    const response = await getClub("a".repeat(121));

    expect(response.status).toBe(400);
    expect(findClubBySlug).not.toHaveBeenCalled();
  });

  it.each([
    ["2026-12-20", 0],
    ["2025-12-21", 0],
    ["2025-12-20", 1],
    ["1987-09-01", 39],
  ])("calcule les années d'existence d'un club créé le %s : %i", async (foundedOn, years) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-20T12:00:00Z"));
    vi.mocked(findClubBySlug).mockResolvedValue(record({ foundedOn }));

    const response = await getClub();

    expect(response.body).toMatchObject({ club: { stats: { yearsOfExistence: years } } });
  });

  it("renvoie des années d'existence nulles sans date de création", async () => {
    vi.mocked(findClubBySlug).mockResolvedValue(record({ foundedOn: null }));

    const response = await getClub();

    expect(response.body).toMatchObject({
      club: { foundedOn: null, stats: { yearsOfExistence: null } },
    });
  });

  it("renvoie une région nulle pour un club sans commune", async () => {
    vi.mocked(findClubBySlug).mockResolvedValue(record({ inseeCode: null }));

    const response = await getClub();

    expect(response.body).toMatchObject({ club: { region: null } });
  });

  it("laisse /clubs/me à la route du club connecté", async () => {
    const response = await request(createApp()).get("/api/v1/clubs/me");

    expect(response.status).toBe(401);
    expect(findClubBySlug).not.toHaveBeenCalled();
  });
});
