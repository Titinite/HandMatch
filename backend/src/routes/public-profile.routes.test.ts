import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createApp } from "../app.js";
import type { VerificationStatus } from "../domain/club-status.js";
import type { Role } from "../domain/roles.js";
import { listCareerEntries } from "../repositories/career.repository.js";
import { findClubAccessByUserId } from "../repositories/own-club.repository.js";
import type { PublicProfileRecord } from "../repositories/public-profile.repository.js";
import { findPublicProfileBySlug } from "../repositories/public-profile.repository.js";
import { signSession } from "../services/token.service.js";

vi.mock("../repositories/public-profile.repository.js", () => ({
  findPublicProfileBySlug: vi.fn(),
}));
vi.mock("../repositories/career.repository.js", () => ({ listCareerEntries: vi.fn() }));
vi.mock("../repositories/own-club.repository.js", () => ({ findClubAccessByUserId: vi.fn() }));

const RECORD: PublicProfileRecord = {
  otherFunctionLabel: null,
  functions: [],
  ageCategories: [],
  availabilitySlots: [],
  qualifications: [],
  userId: "u2",
  slug: "karim-000001",
  firstName: "Karim",
  dateOfBirth: "1998-03-12",
  phone: "+33639980001",
  gender: "masculin",
  city: "Bordeaux",
  distanceKm: 11.6,
  mobilityKm: 25,
  about: "Gardien depuis douze ans.",
  isAvailable: true,
  status: "actif",
  role: "joueur",
  positions: ["gardien"],
  soughtLevels: ["regionale_1"],
};

async function get(slug = "karim-000001", role: Role | null = "club") {
  const req = request(createApp()).get(`/api/v1/profiles/${slug}`);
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
  vi.mocked(findPublicProfileBySlug).mockReset().mockResolvedValue(RECORD);
  vi.mocked(listCareerEntries)
    .mockReset()
    .mockResolvedValue([
      { id: "e1", clubName: "AS Mérignac Sud", startYear: 2016, endYear: null },
      { id: "e2", clubName: "Talence HB", startYear: 2012, endYear: 2016 },
    ]);
  vi.mocked(findClubAccessByUserId).mockReset();
  clubStatus("verifie");
});

afterEach(() => {
  vi.useRealTimers();
});

describe("GET /api/v1/profiles/:slug : accès", () => {
  it("exige une session", async () => {
    const response = await get("karim-000001", null);

    expect(response.status).toBe(401);
    expect(findPublicProfileBySlug).not.toHaveBeenCalled();
  });

  it("autorise un club vérifié", async () => {
    const response = await get();

    expect(response.status).toBe(200);
    expect(findPublicProfileBySlug).toHaveBeenCalledWith("karim-000001", "u1");
  });

  it.each(["en_attente", "refuse", "suspendu"] as VerificationStatus[])(
    "refuse un club %s, sans lire le profil",
    async (status) => {
      clubStatus(status);

      const response = await get();

      expect(response.status).toBe(403);
      expect((response.body as { code: string }).code).toBe("CLUB_NOT_VERIFIED");
      expect(findPublicProfileBySlug).not.toHaveBeenCalled();
    },
  );

  it("autorise un administrateur, sans distance", async () => {
    vi.mocked(findPublicProfileBySlug).mockResolvedValue({ ...RECORD, distanceKm: null });

    const response = await get("karim-000001", "admin");

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ profile: { distanceKm: null } });
    expect(findClubAccessByUserId).not.toHaveBeenCalled();
  });

  it("refuse un parent, sans lire le profil", async () => {
    const response = await get("karim-000001", "parent");

    expect(response.status).toBe(403);
    expect(findPublicProfileBySlug).not.toHaveBeenCalled();
  });

  it("autorise le propriétaire à voir son propre profil", async () => {
    vi.mocked(findPublicProfileBySlug).mockResolvedValue({
      ...RECORD,
      userId: "u1",
      distanceKm: null,
    });

    const response = await get("karim-000001", "joueur");

    expect(response.status).toBe(200);
  });

  it.each(["joueur", "entraineur", "benevole"] as Role[])(
    "refuse au rôle %s le profil d'un autre",
    async (role) => {
      const response = await get("karim-000001", role);

      expect(response.status).toBe(403);
      expect((response.body as { code: string }).code).toBe("FORBIDDEN");
    },
  );

  it("renvoie le même 403 pour un profil inexistant que pour celui d'un autre", async () => {
    const other = await get("karim-000001", "joueur");
    vi.mocked(findPublicProfileBySlug).mockResolvedValue(null);

    const unknown = await get("inconnu-000000", "joueur");

    expect(unknown.status).toBe(403);
    expect(unknown.body).toEqual(other.body);
  });
});

describe("GET /api/v1/profiles/:slug : profils non consultables", () => {
  it.each(["desactive", "suppression_demandee", "en_attente_consentement"] as const)(
    "renvoie 404 pour un profil %s",
    async (status) => {
      vi.mocked(findPublicProfileBySlug).mockResolvedValue({ ...RECORD, status });

      const response = await get();

      expect(response.status).toBe(404);
      expect((response.body as { code: string }).code).toBe("PROFILE_NOT_FOUND");
    },
  );

  it("renvoie le même 404 pour un profil inconnu", async () => {
    vi.mocked(findPublicProfileBySlug).mockResolvedValue({ ...RECORD, status: "desactive" });
    const inactive = await get();
    vi.mocked(findPublicProfileBySlug).mockResolvedValue(null);

    const unknown = await get("inconnu-000000");

    expect(unknown.status).toBe(404);
    expect(unknown.body).toEqual(inactive.body);
  });

  it("renvoie 404 pour un mineur, même la veille de ses 18 ans", async () => {
    vi.mocked(findPublicProfileBySlug).mockResolvedValue({ ...RECORD, dateOfBirth: "2009-01-01" });

    const response = await get();

    expect(response.status).toBe(404);
  });

  it("expose un profil le jour de ses 18 ans", async () => {
    vi.mocked(findPublicProfileBySlug).mockResolvedValue({ ...RECORD, dateOfBirth: "2008-12-31" });

    const response = await get();

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ profile: { age: 18 } });
  });

  it("refuse un slug démesuré", async () => {
    const response = await get("a".repeat(121));

    expect(response.status).toBe(400);
    expect(findPublicProfileBySlug).not.toHaveBeenCalled();
  });
});

describe("GET /api/v1/profiles/:slug : contenu", () => {
  it("renvoie le contenu de la fiche", async () => {
    const response = await get();

    expect(response.body).toEqual({
      profile: {
        slug: "karim-000001",
        firstName: "Karim",
        role: "joueur",
        age: 28,
        gender: "masculin",
        dateOfBirth: "1998-03-12",
        city: "Bordeaux",
        distanceKm: 12,
        mobilityKm: 25,
        positions: ["gardien"],
        soughtLevels: ["regionale_1"],
        isAvailable: true,
        about: "Gardien depuis douze ans.",
        otherFunctionLabel: null,
        functions: [],
        ageCategories: [],
        availabilitySlots: [],
        qualifications: [],
        photoUrl: null,
        phoneMasked: "06 •• •• •• 01",
        career: [
          { clubName: "AS Mérignac Sud", startYear: 2016, endYear: null },
          { clubName: "Talence HB", startYear: 2012, endYear: 2016 },
        ],
      },
    });
    expect(listCareerEntries).toHaveBeenCalledWith("u2");
  });

  it("n'expose aucune donnée interdite", async () => {
    const body = JSON.stringify((await get()).body);

    expect(body).not.toMatch(/lastName|last_name|email|userId|"id"|latitude|longitude/i);
    expect(body).not.toContain("0639980001");
    expect(body).not.toContain("639980001");
  });

  it("renvoie un téléphone absent ou illisible sans le montrer", async () => {
    vi.mocked(findPublicProfileBySlug).mockResolvedValue({ ...RECORD, phone: null });
    expect(
      ((await get()).body as { profile: { phoneMasked: unknown } }).profile.phoneMasked,
    ).toBeNull();

    vi.mocked(findPublicProfileBySlug).mockResolvedValue({ ...RECORD, phone: "0639980001" });
    const response = await get();

    expect((response.body as { profile: { phoneMasked: unknown } }).profile.phoneMasked).toBeNull();
    expect(JSON.stringify(response.body)).not.toContain("39980001");
  });

  it("renvoie une carrière vide sans entrée", async () => {
    vi.mocked(listCareerEntries).mockResolvedValue([]);

    const response = await get();

    expect(response.body).toMatchObject({ profile: { career: [] } });
  });

  it("laisse /profiles/me à la route du propriétaire", async () => {
    const response = await get("me", "club");

    expect(response.status).toBe(403);
    expect(findPublicProfileBySlug).not.toHaveBeenCalled();
  });
});

describe("GET /api/v1/profiles/:slug : genre", () => {
  it.each(["club", "admin"] as const)("expose le genre à un %s", async (role) => {
    vi.mocked(findPublicProfileBySlug).mockResolvedValue({ ...RECORD, gender: "feminin" });

    const response = await get("karim-000001", role);

    expect(response.body).toMatchObject({ profile: { gender: "feminin" } });
  });

  it("l'expose au propriétaire, pour l'aperçu de sa fiche", async () => {
    vi.mocked(findPublicProfileBySlug).mockResolvedValue({
      ...RECORD,
      userId: "u1",
      gender: "non_precise",
    });

    const response = await get("karim-000001", "joueur");

    expect(response.body).toMatchObject({ profile: { gender: "non_precise" } });
  });
});

describe("GET /api/v1/profiles/:slug : champs d'encadrement", () => {
  it("renvoie les fonctions, catégories, créneaux et qualifications d'un entraîneur", async () => {
    vi.mocked(findPublicProfileBySlug).mockResolvedValue({
      ...RECORD,
      role: "entraineur",
      positions: [],
      otherFunctionLabel: "Délégué de match",
      functions: ["entraineur_principal", "autre"],
      ageCategories: ["u13", "u15"],
      availabilitySlots: ["mercredi"],
      qualifications: [
        { title: "Diplôme d'entraîneur", year: 2019 },
        { title: "Brevet", year: null },
      ],
    });

    const response = await get();

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      profile: {
        otherFunctionLabel: "Délégué de match",
        functions: ["entraineur_principal", "autre"],
        ageCategories: ["u13", "u15"],
        availabilitySlots: ["mercredi"],
        qualifications: [
          { title: "Diplôme d'entraîneur", year: 2019 },
          { title: "Brevet", year: null },
        ],
      },
    });
  });
});
