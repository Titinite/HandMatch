import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createApp } from "../app.js";
import { getAge } from "../domain/age.js";
import type { Role } from "../domain/roles.js";
import { findCommuneById } from "../repositories/commune.repository.js";
import type { OwnProfile } from "../repositories/own-profile.repository.js";
import { applyProfilePatch, findOwnProfile } from "../repositories/own-profile.repository.js";
import { signSession } from "../services/token.service.js";

vi.mock("../repositories/own-profile.repository.js", () => ({
  findOwnProfile: vi.fn(),
  applyProfilePatch: vi.fn(),
}));
vi.mock("../repositories/commune.repository.js", () => ({
  findCommuneById: vi.fn(),
  searchCommunesByName: vi.fn(),
  searchCommunesByPostalCode: vi.fn(),
}));

const COMMUNE_ID = "7f3f6a52-8d7b-4b34-9a3e-3b1d8f6f2a10";

const PROFILE: OwnProfile = {
  otherFunctionLabel: null,
  functions: [],
  ageCategories: [],
  availabilitySlots: [],
  qualifications: [],
  id: "p1",
  slug: "karim-4f2a9c",
  firstName: "Karim",
  lastName: "Benali",
  gender: "masculin",
  dateOfBirth: "1990-05-14",
  phone: "+33612345678",
  communeId: COMMUNE_ID,
  city: "Bordeaux",
  mobilityKm: 20,
  about: null,
  isAvailable: false,
  status: "actif",
  role: "joueur",
  positions: ["gardien"],
  soughtLevels: ["regionale_1"],
};

async function cookie(role: Role = "joueur"): Promise<string> {
  return `handmatch_session=${await signSession({ userId: "u1", role })}`;
}

async function patch(body: Record<string, unknown>, role: Role = "joueur") {
  return request(createApp())
    .patch("/api/v1/profiles/me")
    .set("Cookie", await cookie(role))
    .send(body);
}

beforeEach(() => {
  vi.mocked(findOwnProfile).mockReset().mockResolvedValue(PROFILE);
  vi.mocked(applyProfilePatch).mockReset().mockResolvedValue("updated");
  vi.mocked(findCommuneById).mockReset().mockResolvedValue({ id: COMMUNE_ID, name: "Bordeaux" });
});

describe("GET /api/v1/profiles/me", () => {
  it("renvoie le profil avec l'âge calculé", async () => {
    const response = await request(createApp())
      .get("/api/v1/profiles/me")
      .set("Cookie", await cookie());

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      profile: {
        firstName: "Karim",
        lastName: "Benali",
        age: getAge("1990-05-14"),
        role: "joueur",
        city: "Bordeaux",
        positions: ["gardien"],
        soughtLevels: ["regionale_1"],
      },
    });
    expect(findOwnProfile).toHaveBeenCalledWith("u1");
  });

  it("ne renvoie ni la date de naissance ni l'identifiant du compte", async () => {
    const response = await request(createApp())
      .get("/api/v1/profiles/me")
      .set("Cookie", await cookie());
    const body = JSON.stringify(response.body);

    expect(body).not.toContain("1990-05-14");
    expect(body).not.toMatch(/dateOfBirth|userId|password|hash/i);
  });

  it("renvoie 401 sans session", async () => {
    const response = await request(createApp()).get("/api/v1/profiles/me");

    expect(response.status).toBe(401);
  });

  it.each(["club", "parent", "admin"] as const)("renvoie 403 pour le rôle %s", async (role) => {
    const response = await request(createApp())
      .get("/api/v1/profiles/me")
      .set("Cookie", await cookie(role));

    expect(response.status).toBe(403);
    expect(findOwnProfile).not.toHaveBeenCalled();
  });

  it("renvoie 404 si le compte n'a pas de profil", async () => {
    vi.mocked(findOwnProfile).mockResolvedValue(null);

    const response = await request(createApp())
      .get("/api/v1/profiles/me")
      .set("Cookie", await cookie());

    expect(response.status).toBe(404);
    expect((response.body as { code: string }).code).toBe("PROFILE_NOT_FOUND");
  });
});

describe("PATCH /api/v1/profiles/me", () => {
  it("modifie le profil de la session et renvoie le profil à jour", async () => {
    const response = await patch({ firstName: "Karima", mobilityKm: 50, isAvailable: true });

    expect(response.status).toBe(200);
    expect(applyProfilePatch).toHaveBeenCalledWith("u1", {
      firstName: "Karima",
      mobilityKm: 50,
      isAvailable: true,
    });
  });

  it("modifie toujours le profil de la session, même si le corps vise un autre compte", async () => {
    await patch({ firstName: "Karima", userId: "autre", id: "p-autre", profileId: "p-autre" });

    expect(applyProfilePatch).toHaveBeenCalledTimes(1);
    expect(applyProfilePatch).toHaveBeenCalledWith("u1", { firstName: "Karima" });
  });

  it("ignore date de naissance, âge, statut, slug et rôle envoyés par le client", async () => {
    await patch({
      firstName: "Karima",
      dateOfBirth: "2010-01-01",
      age: 12,
      status: "desactive",
      slug: "pirate",
      role: "admin",
    });

    expect(applyProfilePatch).toHaveBeenCalledWith("u1", { firstName: "Karima" });
  });

  it("refuse un corps qui ne contient que des champs non modifiables", async () => {
    const response = await patch({ dateOfBirth: "2010-01-01", age: 12, status: "desactive" });

    expect(response.status).toBe(400);
    expect(applyProfilePatch).not.toHaveBeenCalled();
  });

  it("refuse un corps vide", async () => {
    const response = await patch({});

    expect(response.status).toBe(400);
    expect(applyProfilePatch).not.toHaveBeenCalled();
  });

  it.each([
    ["06 12 34 56 78", "+33612345678"],
    ["+33 7 12 34 56 78", "+33712345678"],
    ["", null],
    [null, null],
  ])("enregistre le téléphone « %s » sous la forme %s", async (phone, expected) => {
    const response = await patch({ phone });

    expect(response.status).toBe(200);
    expect(applyProfilePatch).toHaveBeenCalledWith("u1", { phone: expected });
  });

  it.each([
    ["un fixe", { phone: "01 23 45 67 89" }, "phone"],
    ["un numéro incomplet", { phone: "06 12 34" }, "phone"],
    ["une mobilité négative", { mobilityKm: -1 }, "mobilityKm"],
    ["une mobilité trop grande", { mobilityKm: 201 }, "mobilityKm"],
    ["une mobilité décimale", { mobilityKm: 12.5 }, "mobilityKm"],
    ["une mobilité en texte", { mobilityKm: "20" }, "mobilityKm"],
    ["une présentation trop longue", { about: "a".repeat(2001) }, "about"],
    ["un poste inconnu", { positions: ["libero"] }, "positions"],
    ["un poste en double", { positions: ["pivot", "pivot"] }, "positions"],
    ["un niveau inconnu", { soughtLevels: ["ligue_des_champions"] }, "soughtLevels"],
    ["un niveau en double", { soughtLevels: ["u18", "u18"] }, "soughtLevels"],
    ["une disponibilité en texte", { isAvailable: "true" }, "isAvailable"],
    ["un prénom vide", { firstName: "  " }, "firstName"],
    ["un nom avec un chiffre", { lastName: "B3nali" }, "lastName"],
    ["une commune qui n'est pas un identifiant", { communeId: "bordeaux" }, "communeId"],
  ])("refuse %s", async (_label, body, field) => {
    const response = await patch(body);

    expect(response.status).toBe(400);
    // Pour une liste, Zod indique l'élément fautif (« positions.0 ») : on compare le champ racine.
    const reported = (response.body as { details: { field: string }[] }).details[0]?.field;
    expect(reported?.split(".")[0]).toBe(field);
    expect(applyProfilePatch).not.toHaveBeenCalled();
  });

  it("accepte 0 et 200 km de mobilité", async () => {
    expect((await patch({ mobilityKm: 0 })).status).toBe(200);
    expect((await patch({ mobilityKm: 200 })).status).toBe(200);
  });

  it("accepte 2000 caractères de présentation et enregistre une chaîne vide comme absente", async () => {
    expect((await patch({ about: "a".repeat(2000) })).status).toBe(200);

    await patch({ about: "   " });

    expect(applyProfilePatch).toHaveBeenLastCalledWith("u1", { about: null });
  });

  it("refuse une commune absente du référentiel, sans rien modifier", async () => {
    vi.mocked(findCommuneById).mockResolvedValue(null);

    const response = await patch({ communeId: COMMUNE_ID });

    expect(response.status).toBe(400);
    expect((response.body as { details: { field: string }[] }).details[0]?.field).toBe("communeId");
    expect(applyProfilePatch).not.toHaveBeenCalled();
  });

  it("enregistre les postes et les niveaux d'un joueur", async () => {
    const response = await patch({
      positions: ["pivot", "gardien"],
      soughtLevels: ["regionale_1", "u18"],
    });

    expect(response.status).toBe(200);
    expect(applyProfilePatch).toHaveBeenCalledWith("u1", {
      positions: ["pivot", "gardien"],
      soughtLevels: ["regionale_1", "u18"],
    });
  });

  it.each(["entraineur", "benevole"] as const)(
    "refuse les postes de joueur pour un %s",
    async (role) => {
      vi.mocked(findOwnProfile).mockResolvedValue({ ...PROFILE, role });

      const response = await patch({ positions: ["gardien"] }, role);

      expect(response.status).toBe(400);
      expect((response.body as { details: { field: string }[] }).details[0]?.field).toBe(
        "positions",
      );
      expect(applyProfilePatch).not.toHaveBeenCalled();
    },
  );

  it("laisse un entraîneur modifier le reste de son profil, et vider ses postes", async () => {
    vi.mocked(findOwnProfile).mockResolvedValue({ ...PROFILE, role: "entraineur", positions: [] });

    const response = await patch(
      { positions: [], soughtLevels: ["u15"], about: "Coach U15" },
      "entraineur",
    );

    expect(response.status).toBe(200);
    expect(applyProfilePatch).toHaveBeenCalledWith("u1", {
      positions: [],
      soughtLevels: ["u15"],
      about: "Coach U15",
    });
  });

  it.each(["club", "parent", "admin"] as const)("renvoie 403 pour le rôle %s", async (role) => {
    const response = await patch({ firstName: "Karima" }, role);

    expect(response.status).toBe(403);
    expect(applyProfilePatch).not.toHaveBeenCalled();
  });

  it("renvoie 401 sans session", async () => {
    const response = await request(createApp())
      .patch("/api/v1/profiles/me")
      .send({ firstName: "Karima" });

    expect(response.status).toBe(401);
  });

  it("renvoie 404 si le profil a disparu pendant la modification", async () => {
    vi.mocked(applyProfilePatch).mockResolvedValue("not_found");

    const response = await patch({ firstName: "Karima" });

    expect(response.status).toBe(404);
    expect((response.body as { code: string }).code).toBe("PROFILE_NOT_FOUND");
  });
});

describe("genre du profil", () => {
  it("est renvoyé au propriétaire", async () => {
    const response = await request(createApp())
      .get("/api/v1/profiles/me")
      .set("Cookie", await cookie());

    expect(response.body).toMatchObject({ profile: { gender: "masculin" } });
  });

  it("se modifie avec une valeur de la liste", async () => {
    const response = await patch({ gender: "feminin" });

    expect(response.status).toBe(200);
    expect(applyProfilePatch).toHaveBeenCalledWith("u1", { gender: "feminin" });
  });

  it.each(["mixte", "autre", 1, null])("refuse le genre %j", async (gender) => {
    const response = await patch({ gender });

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({ details: [{ field: "gender" }] });
    expect(applyProfilePatch).not.toHaveBeenCalled();
  });
});

describe("champs des entraîneurs et des bénévoles", () => {
  const COACH: OwnProfile = { ...PROFILE, role: "entraineur", positions: [] };

  function detailFields(body: unknown): string[] {
    return (body as { details: { field: string }[] }).details.map((detail) => detail.field);
  }

  it("renvoie les champs et la complétion du profil", async () => {
    const response = await request(createApp())
      .get("/api/v1/profiles/me")
      .set("Cookie", await cookie());

    expect(response.body).toMatchObject({
      profile: {
        functions: [],
        otherFunctionLabel: null,
        ageCategories: [],
        availabilitySlots: [],
        qualifications: [],
        completion: { percent: 80, missing: ["about"] },
      },
    });
  });

  it("enregistre les champs d'un entraîneur", async () => {
    vi.mocked(findOwnProfile).mockResolvedValue(COACH);
    const body = {
      functions: ["entraineur_principal", "arbitre"],
      ageCategories: ["u13", "u15"],
      availabilitySlots: ["mercredi", "weekend"],
      qualifications: [
        { title: "  Diplôme d'entraîneur  ", year: 2019 },
        { title: "Juge-arbitre" },
      ],
    };

    const response = await patch(body, "entraineur");

    expect(response.status).toBe(200);
    expect(applyProfilePatch).toHaveBeenCalledWith("u1", {
      ...body,
      qualifications: [
        { title: "Diplôme d'entraîneur", year: 2019 },
        { title: "Juge-arbitre", year: null },
      ],
    });
  });

  it("enregistre les champs d'un bénévole", async () => {
    vi.mocked(findOwnProfile).mockResolvedValue({ ...COACH, role: "benevole" });

    const response = await patch({ functions: ["table_de_marque"] }, "benevole");

    expect(response.status).toBe(200);
    expect(applyProfilePatch).toHaveBeenCalledWith("u1", { functions: ["table_de_marque"] });
  });

  it.each([
    ["functions", ["arbitre"]],
    ["ageCategories", ["u13"]],
    ["availabilitySlots", ["weekend"]],
    ["qualifications", [{ title: "Brevet", year: 2020 }]],
    ["otherFunctionLabel", "Délégué"],
  ])("refuse %s pour un joueur", async (field, value) => {
    const response = await patch({ [field]: value });

    expect(response.status).toBe(400);
    expect(detailFields(response.body)).toEqual([field]);
    expect(applyProfilePatch).not.toHaveBeenCalled();
  });

  it("laisse un joueur vider ces champs", async () => {
    const response = await patch({
      functions: [],
      ageCategories: [],
      availabilitySlots: [],
      qualifications: [],
      otherFunctionLabel: null,
    });

    expect(response.status).toBe(200);
  });

  it.each([
    ["une fonction inconnue", { functions: ["libero"] }, "functions"],
    ["une fonction en double", { functions: ["arbitre", "arbitre"] }, "functions"],
    ["une catégorie inconnue", { ageCategories: ["u30"] }, "ageCategories"],
    ["un créneau inconnu", { availabilitySlots: ["lundi"] }, "availabilitySlots"],
    ["un intitulé vide", { qualifications: [{ title: "  " }] }, "qualifications"],
    [
      "un intitulé de 101 caractères",
      { qualifications: [{ title: "x".repeat(101) }] },
      "qualifications",
    ],
    [
      "une année avant 1950",
      { qualifications: [{ title: "Brevet", year: 1949 }] },
      "qualifications",
    ],
    ["une année future", { qualifications: [{ title: "Brevet", year: 2999 }] }, "qualifications"],
    [
      "une année décimale",
      { qualifications: [{ title: "Brevet", year: 2020.5 }] },
      "qualifications",
    ],
    [
      "plus de 10 qualifications",
      { qualifications: Array.from({ length: 11 }, (_, i) => ({ title: `Brevet ${String(i)}` })) },
      "qualifications",
    ],
    [
      "un libellé de 61 caractères",
      { functions: ["autre"], otherFunctionLabel: "x".repeat(61) },
      "otherFunctionLabel",
    ],
  ])("refuse %s", async (_label, body, field) => {
    vi.mocked(findOwnProfile).mockResolvedValue(COACH);

    const response = await patch(body, "entraineur");

    expect(response.status).toBe(400);
    expect(detailFields(response.body)[0]).toMatch(new RegExp(`^${field}`));
    expect(applyProfilePatch).not.toHaveBeenCalled();
  });

  it("exige un libellé avec la fonction « autre »", async () => {
    vi.mocked(findOwnProfile).mockResolvedValue(COACH);

    const missing = await patch({ functions: ["autre"] }, "entraineur");
    const blank = await patch({ functions: ["autre"], otherFunctionLabel: "   " }, "entraineur");

    expect(missing.status).toBe(400);
    expect(detailFields(missing.body)).toEqual(["otherFunctionLabel"]);
    expect(blank.status).toBe(400);
    expect(applyProfilePatch).not.toHaveBeenCalled();
  });

  it("accepte « autre » avec un libellé", async () => {
    vi.mocked(findOwnProfile).mockResolvedValue(COACH);

    const response = await patch(
      { functions: ["autre"], otherFunctionLabel: "Délégué de match" },
      "entraineur",
    );

    expect(response.status).toBe(200);
    expect(applyProfilePatch).toHaveBeenCalledWith("u1", {
      functions: ["autre"],
      otherFunctionLabel: "Délégué de match",
    });
  });

  it("refuse un libellé sans la fonction « autre »", async () => {
    vi.mocked(findOwnProfile).mockResolvedValue(COACH);

    const response = await patch(
      { functions: ["arbitre"], otherFunctionLabel: "Délégué de match" },
      "entraineur",
    );

    expect(response.status).toBe(400);
    expect(detailFields(response.body)).toEqual(["otherFunctionLabel"]);
  });

  it("efface le libellé quand « autre » est retiré", async () => {
    vi.mocked(findOwnProfile).mockResolvedValue({
      ...COACH,
      functions: ["autre"],
      otherFunctionLabel: "Délégué de match",
    });

    const response = await patch({ functions: ["arbitre"] }, "entraineur");

    expect(response.status).toBe(200);
    expect(applyProfilePatch).toHaveBeenCalledWith("u1", {
      functions: ["arbitre"],
      otherFunctionLabel: null,
    });
  });

  it("garde le libellé quand « autre » reste coché", async () => {
    vi.mocked(findOwnProfile).mockResolvedValue({
      ...COACH,
      functions: ["autre"],
      otherFunctionLabel: "Délégué de match",
    });

    const response = await patch({ ageCategories: ["u11"] }, "entraineur");

    expect(response.status).toBe(200);
    expect(applyProfilePatch).toHaveBeenCalledWith("u1", { ageCategories: ["u11"] });
  });

  it("calcule la complétion d'un entraîneur sur ses propres champs", async () => {
    vi.mocked(findOwnProfile).mockResolvedValue({
      ...COACH,
      about: "Coach",
      functions: ["arbitre"],
      ageCategories: ["u13"],
      availabilitySlots: ["weekend"],
      qualifications: [{ title: "Brevet", year: 2020 }],
    });

    const response = await request(createApp())
      .get("/api/v1/profiles/me")
      .set("Cookie", await cookie("entraineur"));

    expect(response.body).toMatchObject({ profile: { completion: { percent: 100, missing: [] } } });
  });
});
