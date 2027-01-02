import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createApp } from "../app.js";
import type { VerificationStatus } from "../domain/club-status.js";
import type { Role } from "../domain/roles.js";
import { findClubAccessByUserId } from "../repositories/own-club.repository.js";
import type { ProfileListItem } from "../repositories/profile-list.repository.js";
import { findPublicProfiles } from "../repositories/profile-list.repository.js";
import { signSession } from "../services/token.service.js";

vi.mock("../repositories/profile-list.repository.js", () => ({ findPublicProfiles: vi.fn() }));
vi.mock("../repositories/own-club.repository.js", () => ({ findClubAccessByUserId: vi.fn() }));

const ITEM: ProfileListItem = {
  slug: "karim-000001",
  firstName: "Karim",
  dateOfBirth: "1998-03-12",
  city: "Bordeaux",
  distanceKm: 11.6,
  isAvailable: true,
  role: "joueur",
  positions: ["pivot", "gardien"],
  soughtLevels: ["regionale_2", "nationale_3"],
};

async function get(search = "", role: Role | null = "club") {
  const req = request(createApp()).get(`/api/v1/profiles${search}`);
  if (role !== null) {
    void req.set("Cookie", `handmatch_session=${await signSession({ userId: "u1", role })}`);
  }
  return req;
}

function clubStatus(verificationStatus: VerificationStatus): void {
  vi.mocked(findClubAccessByUserId).mockResolvedValue({ id: "c1", verificationStatus });
}

beforeEach(() => {
  // « Aujourd'hui » : 31/12/2026.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-31T12:00:00Z"));
  vi.mocked(findPublicProfiles)
    .mockReset()
    .mockResolvedValue({ items: [ITEM], total: 1 });
  vi.mocked(findClubAccessByUserId).mockReset();
  clubStatus("verifie");
});

afterEach(() => {
  vi.useRealTimers();
});

describe("GET /api/v1/profiles : accès", () => {
  it("exige une session", async () => {
    const response = await get("", null);

    expect(response.status).toBe(401);
    expect(findPublicProfiles).not.toHaveBeenCalled();
  });

  it("autorise un club vérifié", async () => {
    const response = await get();

    expect(response.status).toBe(200);
    expect(findPublicProfiles).toHaveBeenCalledWith(
      expect.objectContaining({ viewerUserId: "u1" }),
    );
  });

  it.each(["en_attente", "refuse", "suspendu"] as VerificationStatus[])(
    "refuse un club %s, sans lire les profils",
    async (status) => {
      clubStatus(status);

      const response = await get();

      expect(response.status).toBe(403);
      expect((response.body as { code: string }).code).toBe("CLUB_NOT_VERIFIED");
      expect(findPublicProfiles).not.toHaveBeenCalled();
    },
  );

  it("autorise un administrateur, sans chercher de club", async () => {
    const response = await get("", "admin");

    expect(response.status).toBe(200);
    expect(findClubAccessByUserId).not.toHaveBeenCalled();
  });

  it.each(["joueur", "entraineur", "benevole", "parent"] as Role[])(
    "refuse au rôle %s, sans lire les profils",
    async (role) => {
      const response = await get("", role);

      expect(response.status).toBe(403);
      expect((response.body as { code: string }).code).toBe("FORBIDDEN");
      expect(findPublicProfiles).not.toHaveBeenCalled();
    },
  );

  it("n'est pas capturée par la route /profiles/me", async () => {
    const response = await get("", "club");
    expect(response.status).toBe(200);

    const me = await request(createApp())
      .get("/api/v1/profiles/me")
      .set("Cookie", `handmatch_session=${await signSession({ userId: "u1", role: "club" })}`);
    expect(me.status).toBe(403);
  });
});

describe("GET /api/v1/profiles : contenu", () => {
  it("renvoie les cartes et la pagination", async () => {
    const response = await get();

    expect(response.body).toEqual({
      profiles: [
        {
          slug: "karim-000001",
          firstName: "Karim",
          role: "joueur",
          age: 28,
          positions: ["gardien", "pivot"],
          city: "Bordeaux",
          distanceKm: 12,
          soughtLevels: ["nationale_3", "regionale_2"],
          isAvailable: true,
          photoUrl: null,
        },
      ],
      pagination: { page: 1, pageSize: 12, total: 1, totalPages: 1 },
    });
  });

  it("n'expose aucune donnée interdite", async () => {
    const body = JSON.stringify((await get()).body);

    expect(body).not.toMatch(
      /lastName|last_name|email|phone|userId|dateOfBirth|date_of_birth|latitude|longitude|"id"|gender/i,
    );
    expect(body).not.toContain("1998");
  });

  it("garde la distance à null quand elle est inconnue", async () => {
    vi.mocked(findPublicProfiles).mockResolvedValue({
      items: [{ ...ITEM, distanceKm: null, city: null }],
      total: 1,
    });

    const response = await get("", "admin");

    expect(response.body).toMatchObject({ profiles: [{ distanceKm: null, city: null }] });
  });

  it("renvoie une liste vide sans résultat", async () => {
    vi.mocked(findPublicProfiles).mockResolvedValue({ items: [], total: 0 });

    const response = await get();

    expect(response.body).toEqual({
      profiles: [],
      pagination: { page: 1, pageSize: 12, total: 0, totalPages: 0 },
    });
  });
});

describe("GET /api/v1/profiles : filtres et pagination", () => {
  it("transmet les valeurs par défaut", async () => {
    await get();

    expect(findPublicProfiles).toHaveBeenCalledWith({
      role: null,
      onlyAvailable: false,
      viewerUserId: "u1",
      today: "2026-12-31",
      limit: 12,
      offset: 0,
    });
  });

  it("transmet le type de profil, la disponibilité et la page", async () => {
    await get("?role=entraineur&available=true&page=3&pageSize=10");

    expect(findPublicProfiles).toHaveBeenCalledWith(
      expect.objectContaining({ role: "entraineur", onlyAvailable: true, limit: 10, offset: 20 }),
    );
  });

  it.each([
    "?pageSize=51",
    "?pageSize=0",
    "?page=0",
    "?page=1001",
    "?page=abc",
    "?role=club",
    "?role=admin",
    "?available=false",
    "?available=1",
  ])("refuse %s avec un 400", async (search) => {
    const response = await get(search);

    expect(response.status).toBe(400);
    expect((response.body as { code: string }).code).toBe("VALIDATION_ERROR");
    expect(findPublicProfiles).not.toHaveBeenCalled();
  });

  it("accepte la taille de page maximale", async () => {
    const response = await get("?pageSize=50");

    expect(response.status).toBe(200);
  });

  it("calcule le nombre de pages", async () => {
    vi.mocked(findPublicProfiles).mockResolvedValue({ items: [ITEM], total: 25 });

    const response = await get("?pageSize=10");

    expect(response.body).toMatchObject({ pagination: { total: 25, totalPages: 3 } });
  });
});
